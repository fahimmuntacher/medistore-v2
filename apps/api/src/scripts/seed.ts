import { existsSync } from "node:fs";
import path from "node:path";
import {
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketCorsCommand,
  PutBucketPolicyCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { createAuth } from "@medistore/auth";
import {
  createPrismaClient,
  type FulfillmentStatus,
  type OrderStatus,
  type PrismaClient,
  type Role,
} from "@medistore/db";
import {
  DEFAULT_SITE_SETTINGS,
  effectivePriceMinor,
  priceLines,
  slugify,
} from "@medistore/validators";
import { newOrderNumber } from "../orders/order-number";
import { categories, describe, products, sellers } from "./seed-data";

// Idempotent dev seed: buckets, users (admin, sellers, a customer), categories,
// ~100 products, site settings and menus, and a month of demo orders and reviews.
// Run with `pnpm db:seed` after `pnpm db:migrate`.

const rootEnv = path.resolve(__dirname, "../../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const SELLER_PASSWORD = "Seller12345!";
const CUSTOMER_PASSWORD = "Customer12345!";
const PHARMACIST_PASSWORD = "Pharmacist12345!";

async function main() {
  const prisma = createPrismaClient(env("DATABASE_URL"));
  try {
    await setupBuckets();
    const auth = createAuth({
      prisma,
      baseURL: env("WEB_URL", "http://localhost:3100"),
      secret: env("BETTER_AUTH_SECRET"),
      trustedOrigins: [],
      production: false,
      sendEmail: async () => {},
    });
    const ensureUser = async (name: string, email: string, password: string, role: Role) => {
      const existing = await prisma.user.findUnique({ where: { email } });
      if (!existing) await auth.api.signUpEmail({ body: { name, email, password } });
      return prisma.user.update({ where: { email }, data: { role, emailVerified: true } });
    };

    await ensureUser(
      "MediStore Admin",
      env("SEED_ADMIN_EMAIL", "admin@medistore.local"),
      env("SEED_ADMIN_PASSWORD"),
      "admin",
    );
    const customer = await ensureUser(
      "Demo Customer",
      "customer@medistore.local",
      CUSTOMER_PASSWORD,
      "customer",
    );
    await ensureUser(
      "Demo Pharmacist",
      "pharmacist@medistore.local",
      PHARMACIST_PASSWORD,
      "pharmacist",
    );

    const sellerIds: string[] = [];
    for (const seller of sellers) {
      const user = await ensureUser(seller.name, seller.email, SELLER_PASSWORD, "seller");
      await prisma.sellerProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          shopName: seller.shopName,
          licenseNo: seller.licenseNo,
          status: "approved",
          reviewedAt: new Date(),
        },
        update: {},
      });
      sellerIds.push(user.id);
    }

    const categoryIds = await seedCategories(prisma);
    const created = await seedProducts(prisma, sellerIds, categoryIds);
    await seedSite(prisma);
    const orders = await seedOrders(prisma, customer.id);

    console.log(`Seeded ${categories.length} categories and ${created} new products.`);
    if (orders) console.log(`Seeded ${orders} demo orders for the demo customer.`);
    console.log(
      `Admin:    ${env("SEED_ADMIN_EMAIL", "admin@medistore.local")} / (SEED_ADMIN_PASSWORD)`,
    );
    console.log(`Sellers:  ${sellers.map((s) => s.email).join(", ")} / ${SELLER_PASSWORD}`);
    console.log(`Customer: customer@medistore.local / ${CUSTOMER_PASSWORD}`);
    console.log(`Pharmacist: pharmacist@medistore.local / ${PHARMACIST_PASSWORD}`);
  } finally {
    await prisma.$disconnect();
  }
}

async function seedCategories(prisma: PrismaClient) {
  const ids = new Map<string, string>();
  // Parents are listed before their children in the seed data.
  for (const category of categories) {
    const parentId = category.parent ? ids.get(category.parent) : undefined;
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      create: { name: category.name, slug: category.slug, icon: category.icon, parentId },
      update: { name: category.name, icon: category.icon, parentId },
    });
    ids.set(category.slug, row.id);
  }
  return ids;
}

async function seedProducts(
  prisma: PrismaClient,
  sellerIds: string[],
  categoryIds: Map<string, string>,
) {
  let created = 0;
  for (const [index, row] of products.entries()) {
    const [name, genericName, strength, dosageForm, manufacturer, categorySlug, , priceTaka, rx] =
      row;
    const slug = slugify([name, strength].filter(Boolean).join(" "));
    const categoryId = categoryIds.get(categorySlug);
    const sellerId = sellerIds[index % sellerIds.length];
    if (!categoryId || !sellerId) throw new Error(`Bad seed row: ${name}`);

    const priceMinor = priceTaka * 100;
    const exists = await prisma.product.findUnique({ where: { slug }, select: { id: true } });
    if (exists) continue;
    await prisma.product.create({
      data: {
        slug,
        name,
        genericName,
        strength,
        dosageForm,
        manufacturer,
        description: describe(row),
        requiresPrescription: rx,
        priceMinor,
        // Every fifth product is on a 10% sale.
        salePriceMinor: index % 5 === 0 ? Math.round(priceMinor * 0.9) : null,
        // A few are out of stock, one is hidden.
        stock: index % 13 === 7 ? 0 : 20 + ((index * 37) % 180),
        isActive: index !== products.length - 2,
        sellerId,
        categoryId,
      },
    });
    created++;
  }
  return created;
}

/** Store settings and the default header/footer menus (only when there are none). */
async function seedSite(prisma: PrismaClient) {
  await prisma.siteSetting.upsert({
    where: { key: "site" },
    create: {
      key: "site",
      value: {
        ...DEFAULT_SITE_SETTINGS,
        supportEmail: "support@medistore.local",
        supportPhone: "09610-000000",
        address: "House 12, Road 5, Dhanmondi, Dhaka 1205",
      },
    },
    update: {},
  });
  if ((await prisma.menu.count()) > 0) return;

  const everyone: Role[] = [];
  const customers: Role[] = ["customer"];
  const menus = [
    {
      name: "Main",
      position: "header" as const,
      items: [
        { label: "Shop", url: "/shop", allowedRoles: everyone },
        { label: "Over-the-counter", url: "/shop?rx=false", allowedRoles: everyone },
        { label: "My orders", url: "/account/orders", allowedRoles: customers },
      ],
    },
    {
      name: "Shop",
      position: "footer" as const,
      items: [
        { label: "All products", url: "/shop", allowedRoles: everyone },
        { label: "Over-the-counter", url: "/shop?rx=false", allowedRoles: everyone },
        { label: "Vitamins & supplements", url: "/shop?category=vitamins", allowedRoles: everyone },
      ],
    },
    {
      name: "Account",
      position: "footer" as const,
      items: [
        { label: "My orders", url: "/account/orders", allowedRoles: everyone },
        { label: "Addresses", url: "/account/addresses", allowedRoles: everyone },
        { label: "Sell on MediStore", url: "/account", allowedRoles: customers },
      ],
    },
  ];
  for (const [index, menu] of menus.entries()) {
    await prisma.menu.create({
      data: {
        name: menu.name,
        position: menu.position,
        sortOrder: index,
        items: { create: menu.items.map((item, sortOrder) => ({ ...item, sortOrder })) },
      },
    });
  }
}

/** Deterministic pseudo-random numbers, so every fresh seed looks the same. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

const REVIEW_COMMENTS = [
  "Genuine product and well packed.",
  "Arrived the next day. Will order again.",
  "Exactly as described.",
  "Good price compared to my local pharmacy.",
  null,
];

/**
 * A month of orders for the demo customer, so the dashboards have something to
 * show. Skipped once the customer has any orders. Stock isn't touched.
 */
async function seedOrders(prisma: PrismaClient, customerId: string) {
  if ((await prisma.order.count({ where: { customerId } })) > 0) return 0;

  const address = {
    recipient: "Demo Customer",
    phone: "01711000000",
    line1: "House 7, Road 2",
    line2: null,
    area: "Gulshan",
    city: "Dhaka",
    postalCode: "1212",
  };
  if ((await prisma.address.count({ where: { userId: customerId } })) === 0) {
    await prisma.address.create({ data: { ...address, userId: customerId, isDefault: true } });
  }

  const catalog = await prisma.product.findMany({
    where: { isActive: true, stock: { gt: 0 } },
    include: { images: { orderBy: { position: "asc" }, take: 1 } },
    orderBy: { slug: "asc" },
  });
  const next = random(42);
  const count = 36;

  for (let n = 0; n < count; n++) {
    // Spread over the last 30 days, oldest first, at daytime hours in Dhaka.
    const daysAgo = Math.floor(((count - 1 - n) / count) * 30);
    const createdAt = new Date(Date.now() - daysAgo * 86_400_000);
    if (daysAgo > 0) createdAt.setUTCHours(3 + Math.floor(next() * 12), Math.floor(next() * 60));

    const picks = new Map<string, (typeof catalog)[number]>();
    const lineCount = 1 + Math.floor(next() * 3);
    while (picks.size < lineCount) {
      const product = catalog[Math.floor(next() * catalog.length)];
      if (product) picks.set(product.id, product);
    }
    const items = [...picks.values()].map((product) => ({
      productId: product.id,
      sellerId: product.sellerId,
      productName: [product.name, product.strength].filter(Boolean).join(" "),
      productSlug: product.slug,
      imageKey: product.images[0]?.key ?? null,
      requiresPrescription: product.requiresPrescription,
      listPriceMinor: product.priceMinor,
      unitPriceMinor: effectivePriceMinor(product),
      quantity: 1 + Math.floor(next() * 3),
    }));

    // Older orders are done; the last few are still moving. Every ninth was cancelled.
    const [status, itemStatus]: [OrderStatus, FulfillmentStatus] =
      n % 9 === 4
        ? ["cancelled", "cancelled"]
        : daysAgo > 4
          ? ["delivered", "delivered"]
          : daysAgo > 2
            ? ["shipped", "shipped"]
            : daysAgo > 0
              ? ["processing", "processing"]
              : ["placed", "pending"];

    const order = await prisma.order.create({
      data: {
        number: newOrderNumber(createdAt),
        customerId,
        status,
        paymentMethod: "cod",
        paymentStatus: status === "delivered" ? "paid" : "unpaid",
        ...priceLines(items, DEFAULT_SITE_SETTINGS.shipping),
        shippingAddress: address,
        cancelReason: status === "cancelled" ? "Ordered by mistake" : null,
        createdAt,
        items: {
          create: items.map((item) => ({ ...item, fulfillmentStatus: itemStatus, createdAt })),
        },
      },
      include: { items: true },
    });

    if (status !== "delivered") continue;
    for (const item of order.items) {
      if (!item.productId || next() < 0.5) continue;
      const roll = next();
      await prisma.review.create({
        data: {
          orderItemId: item.id,
          productId: item.productId,
          userId: customerId,
          rating: roll < 0.6 ? 5 : roll < 0.85 ? 4 : 3,
          comment: REVIEW_COMMENTS[Math.floor(next() * REVIEW_COMMENTS.length)] ?? null,
          createdAt: new Date(createdAt.getTime() + 3 * 86_400_000),
        },
      });
    }
  }
  return count;
}

/** Dev only: creates the buckets, makes the public one readable, and allows browser uploads. */
async function setupBuckets() {
  const s3 = new S3Client({
    endpoint: env("S3_ENDPOINT"),
    region: env("S3_REGION", "us-east-1"),
    forcePathStyle: true,
    credentials: {
      accessKeyId: env("S3_ACCESS_KEY_ID"),
      secretAccessKey: env("S3_SECRET_ACCESS_KEY"),
    },
  });
  const publicBucket = env("S3_PUBLIC_BUCKET");
  try {
    for (const bucket of [publicBucket, env("S3_PRIVATE_BUCKET")]) {
      try {
        await s3.send(new HeadBucketCommand({ Bucket: bucket }));
      } catch {
        await s3.send(new CreateBucketCommand({ Bucket: bucket }));
        console.log(`Created bucket ${bucket}`);
      }
    }
    await s3.send(
      new PutBucketPolicyCommand({
        Bucket: publicBucket,
        Policy: JSON.stringify({
          Version: "2012-10-17",
          Statement: [
            {
              Effect: "Allow",
              Principal: { AWS: ["*"] },
              Action: ["s3:GetObject"],
              Resource: [`arn:aws:s3:::${publicBucket}/*`],
            },
          ],
        }),
      }),
    );
    try {
      // Both buckets take browser uploads (product images, prescriptions).
      for (const bucket of [publicBucket, env("S3_PRIVATE_BUCKET")]) {
        await s3.send(
          new PutBucketCorsCommand({
            Bucket: bucket,
            CORSConfiguration: {
              CORSRules: [
                {
                  AllowedOrigins: [env("WEB_URL", "http://localhost:3100")],
                  AllowedMethods: ["PUT", "GET"],
                  AllowedHeaders: ["*"],
                  MaxAgeSeconds: 3600,
                },
              ],
            },
          }),
        );
      }
    } catch (error) {
      console.warn(`Could not set bucket CORS (browser uploads may fail): ${String(error)}`);
    }
  } finally {
    s3.destroy();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
