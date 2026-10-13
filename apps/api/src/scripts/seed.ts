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
import { createPrismaClient, type PrismaClient, type Role } from "@medistore/db";
import { slugify } from "@medistore/validators";
import { categories, describe, products, sellers } from "./seed-data";

// Idempotent dev seed: buckets, users (admin, sellers, a customer), categories and
// ~100 products. Run with `pnpm db:seed` after `pnpm db:migrate`.

const rootEnv = path.resolve(__dirname, "../../../../.env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

function env(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

const SELLER_PASSWORD = "Seller12345!";
const CUSTOMER_PASSWORD = "Customer12345!";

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
    await ensureUser("Demo Customer", "customer@medistore.local", CUSTOMER_PASSWORD, "customer");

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

    console.log(`Seeded ${categories.length} categories and ${created} new products.`);
    console.log(
      `Admin:    ${env("SEED_ADMIN_EMAIL", "admin@medistore.local")} / (SEED_ADMIN_PASSWORD)`,
    );
    console.log(`Sellers:  ${sellers.map((s) => s.email).join(", ")} / ${SELLER_PASSWORD}`);
    console.log(`Customer: customer@medistore.local / ${CUSTOMER_PASSWORD}`);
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
      await s3.send(
        new PutBucketCorsCommand({
          Bucket: publicBucket,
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
