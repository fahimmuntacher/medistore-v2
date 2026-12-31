import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { StorageService } from "../../src/storage/storage.service";
import { createTestApp, createUser, type TestContext } from "./helpers";

const ADDRESS = {
  label: "Home",
  recipient: "Karim Ahmed",
  phone: "+880 1811-000000",
  line1: "House 3, Road 1",
  area: "Gulshan",
  city: "Dhaka",
  postalCode: "1212",
};

describe("prescriptions", () => {
  let ctx: TestContext;
  let storage: StorageService;
  let pharmacist: string;
  let admin: string;
  let seller: { cookie: string; id: string };
  let categoryId: string;
  /** What the (mocked) private bucket holds, by key. */
  let bucket: Map<string, { size: number; contentType: string }>;

  async function product(overrides: Record<string, unknown> = {}) {
    const slug = `rx-${randomUUID()}`;
    return ctx.prisma.product.create({
      data: {
        slug,
        name: `Product ${slug.slice(3, 9)}`,
        genericName: "Generic",
        dosageForm: "tablet",
        manufacturer: "Test Pharma",
        description: "A product used by the prescription tests.",
        priceMinor: 20000,
        stock: 10,
        sellerId: seller.id,
        categoryId,
        ...overrides,
      },
    });
  }

  /** A customer with an order for one Rx product (and, optionally, one OTC product). */
  async function rxOrder({ withOtc = false } = {}) {
    const { cookie, user } = await createUser(ctx, "customer");
    const address = await ctx
      .http()
      .post("/api/v1/addresses")
      .set("Cookie", cookie)
      .send(ADDRESS)
      .expect(201);
    const rx = await product({ requiresPrescription: true });
    await ctx
      .http()
      .post("/api/v1/cart/items")
      .set("Cookie", cookie)
      .send({ productId: rx.id, quantity: 2 })
      .expect(200);
    if (withOtc) {
      const otc = await product();
      await ctx
        .http()
        .post("/api/v1/cart/items")
        .set("Cookie", cookie)
        .send({ productId: otc.id, quantity: 1 })
        .expect(200);
    }
    const order = await ctx
      .http()
      .post("/api/v1/orders")
      .set("Cookie", cookie)
      .send({ addressId: address.body.id })
      .expect(201);
    return { cookie, user, order: order.body, rxName: rx.name };
  }

  /** Presigns, "uploads" into the mocked bucket and submits. */
  async function upload(cookie: string, number: string, status = 200) {
    const contentType = "image/jpeg";
    const presign = await ctx
      .http()
      .post(`/api/v1/orders/${number}/prescription/upload-url`)
      .set("Cookie", cookie)
      .send({ contentType, size: 1234 })
      .expect(201);
    bucket.set(presign.body.key, { size: 1234, contentType });
    return ctx
      .http()
      .post(`/api/v1/orders/${number}/prescription`)
      .set("Cookie", cookie)
      .send({ key: presign.body.key, fileName: "prescription.jpg" })
      .expect(status);
  }

  function review(cookie: string, id: string, body: Record<string, unknown>) {
    return ctx.http().post(`/api/v1/prescriptions/${id}/review`).set("Cookie", cookie).send(body);
  }

  beforeAll(async () => {
    ctx = await createTestApp();
    storage = ctx.app.get(StorageService);
    pharmacist = (await createUser(ctx, "pharmacist")).cookie;
    admin = (await createUser(ctx, "admin")).cookie;
    const s = await createUser(ctx, "seller");
    seller = { cookie: s.cookie, id: s.user.id };
    const category = await ctx.prisma.category.create({
      data: { name: "Prescription tests", slug: `rx-tests-${randomUUID()}` },
    });
    categoryId = category.id;
  });

  beforeEach(() => {
    bucket = new Map();
    vi.spyOn(storage, "privateObjectInfo").mockImplementation(
      async (key) => bucket.get(key) ?? null,
    );
  });

  afterAll(async () => {
    await ctx?.prisma.product.updateMany({ where: { categoryId }, data: { isActive: false } });
    await ctx?.app.close();
  });

  it("holds an order with Rx items until a prescription is approved", async () => {
    const { cookie, order } = await rxOrder({ withOtc: true });
    expect(order).toMatchObject({
      status: "awaiting_rx",
      needsPrescription: true,
      prescription: null,
      canUploadPrescription: true,
    });

    // Sellers don't see it yet, and can't start on it.
    const queue = await ctx.http().get("/api/v1/seller/orders").set("Cookie", seller.cookie);
    expect(queue.body.items.map((o: { number: string }) => o.number)).not.toContain(order.number);
    await ctx
      .http()
      .patch(`/api/v1/seller/order-items/${order.items[0].id}`)
      .set("Cookie", seller.cookie)
      .send({ status: "processing" })
      .expect(400);

    // The customer can still cancel while it waits.
    expect(order.canCancel).toBe(true);
    const submitted = await upload(cookie, order.number);
    expect(submitted.body).toMatchObject({
      status: "awaiting_rx",
      prescription: { status: "pending", fileName: "prescription.jpg", contentType: "image/jpeg" },
      canUploadPrescription: false,
    });
  });

  it("places orders without Rx items straight away", async () => {
    const { cookie } = await createUser(ctx, "customer");
    const address = await ctx
      .http()
      .post("/api/v1/addresses")
      .set("Cookie", cookie)
      .send(ADDRESS)
      .expect(201);
    const otc = await product();
    await ctx
      .http()
      .post("/api/v1/cart/items")
      .set("Cookie", cookie)
      .send({ productId: otc.id, quantity: 1 })
      .expect(200);
    const res = await ctx
      .http()
      .post("/api/v1/orders")
      .set("Cookie", cookie)
      .send({ addressId: address.body.id })
      .expect(201);
    expect(res.body).toMatchObject({
      status: "placed",
      needsPrescription: false,
      prescription: null,
      canUploadPrescription: false,
    });
    await ctx
      .http()
      .post(`/api/v1/orders/${res.body.number}/prescription/upload-url`)
      .set("Cookie", cookie)
      .send({ contentType: "image/png", size: 100 })
      .expect(400);
  });

  it("only accepts this order's own, uploaded files", async () => {
    const { cookie, order } = await rxOrder();
    const other = await rxOrder();

    const presign = await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription/upload-url`)
      .set("Cookie", cookie)
      .send({ contentType: "application/pdf", size: 2048 })
      .expect(201);
    expect(presign.body.key).toMatch(new RegExp(`^prescriptions/${order.id}/[0-9a-f-]+\\.pdf$`));
    expect(presign.body.uploadUrl).toContain("test-private");
    expect(presign.body.headers).toEqual({ "Content-Type": "application/pdf" });

    // Not uploaded yet.
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription`)
      .set("Cookie", cookie)
      .send({ key: presign.body.key, fileName: "rx.pdf" })
      .expect(400);

    // Another order's file.
    const foreignKey = `prescriptions/${other.order.id}/${randomUUID()}.jpg`;
    bucket.set(foreignKey, { size: 10, contentType: "image/jpeg" });
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription`)
      .set("Cookie", cookie)
      .send({ key: foreignKey, fileName: "rx.jpg" })
      .expect(400);

    // A file of the wrong type, or too big, that got there anyway.
    bucket.set(presign.body.key, { size: 2048, contentType: "text/html" });
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription`)
      .set("Cookie", cookie)
      .send({ key: presign.body.key, fileName: "rx.pdf" })
      .expect(400);
    bucket.set(presign.body.key, { size: 11 * 1024 * 1024, contentType: "application/pdf" });
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription`)
      .set("Cookie", cookie)
      .send({ key: presign.body.key, fileName: "rx.pdf" })
      .expect(400);

    // Bad upload requests.
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription/upload-url`)
      .set("Cookie", cookie)
      .send({ contentType: "image/gif", size: 100 })
      .expect(400);
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription/upload-url`)
      .set("Cookie", cookie)
      .send({ contentType: "image/png", size: 11 * 1024 * 1024 })
      .expect(400);

    // Someone else's order is invisible.
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription/upload-url`)
      .set("Cookie", other.cookie)
      .send({ contentType: "image/png", size: 100 })
      .expect(404);

    // One review at a time.
    await upload(cookie, order.number);
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/prescription/upload-url`)
      .set("Cookie", cookie)
      .send({ contentType: "image/png", size: 100 })
      .expect(409);
  });

  it("lets pharmacists reject with a reason, then approve a new upload", async () => {
    const { cookie, user, order, rxName } = await rxOrder();
    await upload(cookie, order.number);

    // Only pharmacists and admins see the queue.
    await ctx.http().get("/api/v1/prescriptions").set("Cookie", cookie).expect(403);
    await ctx.http().get("/api/v1/prescriptions").set("Cookie", seller.cookie).expect(403);
    await ctx.http().get("/api/v1/prescriptions").expect(401);

    const queue = await ctx
      .http()
      .get("/api/v1/prescriptions")
      .query({ limit: 100 })
      .set("Cookie", pharmacist)
      .expect(200);
    const first = queue.body.items.find(
      (item: { order: { number: string } }) => item.order.number === order.number,
    );
    expect(first).toMatchObject({
      status: "pending",
      reviewer: null,
      order: {
        status: "awaiting_rx",
        customer: { id: user.id },
        rxItems: [{ productName: rxName, quantity: 2 }],
      },
    });

    // The file opens through a short-lived signed link.
    const file = await ctx
      .http()
      .get(`/api/v1/prescriptions/${first.id}/file`)
      .set("Cookie", pharmacist)
      .expect(302);
    expect(file.headers.location).toContain(`/test-private/prescriptions/${order.id}/`);
    expect(file.headers.location).toContain("X-Amz-Signature=");
    const own = await ctx
      .http()
      .get(`/api/v1/orders/${order.number}/prescription/file`)
      .set("Cookie", cookie)
      .expect(302);
    expect(own.headers.location).toContain(`/prescriptions/${order.id}/`);
    await ctx
      .http()
      .get(`/api/v1/prescriptions/${first.id}/file`)
      .set("Cookie", cookie)
      .expect(403);

    // A rejection needs a reason the customer can act on.
    await review(pharmacist, first.id, { decision: "reject" }).expect(400);
    ctx.mail.length = 0;
    const rejected = await review(pharmacist, first.id, {
      decision: "reject",
      note: "The prescription is older than six months.",
    }).expect(200);
    expect(rejected.body).toMatchObject({
      status: "rejected",
      reviewNote: "The prescription is older than six months.",
      reviewer: { name: "Test pharmacist" },
      order: { status: "awaiting_rx" },
    });
    expect(ctx.mail).toEqual([
      expect.objectContaining({
        to: user.email,
        subject: `New prescription needed for order ${order.number}`,
        text: expect.stringContaining("older than six months"),
      }),
    ]);
    await review(pharmacist, first.id, { decision: "approve" }).expect(409);

    const afterReject = await ctx
      .http()
      .get(`/api/v1/orders/${order.number}`)
      .set("Cookie", cookie)
      .expect(200);
    expect(afterReject.body).toMatchObject({
      status: "awaiting_rx",
      prescription: {
        status: "rejected",
        reviewNote: "The prescription is older than six months.",
      },
      canUploadPrescription: true,
    });

    // A new upload goes to the front; the old one can't be reviewed any more.
    const second = await upload(cookie, order.number);
    const secondId = second.body.prescription.id as string;
    expect(secondId).not.toBe(first.id);

    ctx.mail.length = 0;
    const approved = await review(admin, secondId, { decision: "approve" }).expect(200);
    expect(approved.body).toMatchObject({ status: "approved", order: { status: "rx_approved" } });
    expect(ctx.mail[0]?.subject).toBe(`Prescription approved for order ${order.number}`);
    await review(pharmacist, secondId, { decision: "reject", note: "Changed my mind" }).expect(409);

    // Now the sellers can work on it.
    const sellerQueue = await ctx
      .http()
      .get("/api/v1/seller/orders")
      .query({ q: order.number })
      .set("Cookie", seller.cookie)
      .expect(200);
    expect(sellerQueue.body.items).toHaveLength(1);
    await ctx
      .http()
      .patch(`/api/v1/seller/order-items/${order.items[0].id}`)
      .set("Cookie", seller.cookie)
      .send({ status: "processing" })
      .expect(200);

    const done = await ctx
      .http()
      .get(`/api/v1/orders/${order.number}`)
      .set("Cookie", cookie)
      .expect(200);
    expect(done.body).toMatchObject({
      status: "processing",
      prescription: { status: "approved" },
      canUploadPrescription: false,
    });

    const history = await ctx
      .http()
      .get("/api/v1/prescriptions")
      .query({ status: "approved", limit: 100 })
      .set("Cookie", pharmacist)
      .expect(200);
    expect(history.body.items.map((item: { id: string }) => item.id)).toContain(secondId);
  });

  it("won't review a prescription for a cancelled order", async () => {
    const { cookie, order } = await rxOrder();
    const submitted = await upload(cookie, order.number);
    await ctx
      .http()
      .post(`/api/v1/orders/${order.number}/cancel`)
      .set("Cookie", cookie)
      .send({})
      .expect(200);
    await review(pharmacist, submitted.body.prescription.id, { decision: "approve" }).expect(409);
    await review(pharmacist, randomUUID(), { decision: "approve" }).expect(404);
  });
});
