import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, createUser, type TestContext } from "./helpers";

const ADDRESS = {
  label: "Home",
  recipient: "Rahim Uddin",
  phone: "+880 1711-000000",
  line1: "House 12, Road 5",
  area: "Dhanmondi",
  city: "Dhaka",
  postalCode: "1205",
};

describe("commerce", () => {
  let ctx: TestContext;
  let admin: string;
  let sellerA: { cookie: string; id: string };
  let sellerB: { cookie: string; id: string };
  let categoryId: string;

  async function product(sellerId: string, overrides: Record<string, unknown> = {}) {
    const slug = `p-${randomUUID()}`;
    return ctx.prisma.product.create({
      data: {
        slug,
        name: `Product ${slug.slice(2, 8)}`,
        genericName: "Generic",
        dosageForm: "tablet",
        manufacturer: "Test Pharma",
        description: "A product used by the commerce tests.",
        priceMinor: 10000,
        stock: 10,
        sellerId,
        categoryId,
        ...overrides,
      },
    });
  }

  /** A verified customer with a default address. */
  async function customer() {
    const { cookie, user } = await createUser(ctx, "customer");
    const res = await ctx
      .http()
      .post("/api/v1/addresses")
      .set("Cookie", cookie)
      .send(ADDRESS)
      .expect(201);
    return { cookie, id: user.id, addressId: res.body.id as string };
  }

  function addToCart(cookie: string, productId: string, quantity: number) {
    return ctx
      .http()
      .post("/api/v1/cart/items")
      .set("Cookie", cookie)
      .send({ productId, quantity });
  }

  function placeOrder(cookie: string, addressId: string) {
    return ctx.http().post("/api/v1/orders").set("Cookie", cookie).send({ addressId });
  }

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = (await createUser(ctx, "admin")).cookie;
    const a = await createUser(ctx, "seller");
    const b = await createUser(ctx, "seller");
    sellerA = { cookie: a.cookie, id: a.user.id };
    sellerB = { cookie: b.cookie, id: b.user.id };
    const category = await ctx.prisma.category.create({
      data: { name: "Commerce tests", slug: `commerce-${randomUUID()}` },
    });
    categoryId = category.id;
    // Known shipping rule: ৳60 flat, free from ৳1,000.
    await ctx
      .http()
      .put("/api/v1/admin/settings")
      .set("Cookie", admin)
      .send({
        siteName: "MediStore",
        tagline: null,
        supportEmail: null,
        supportPhone: null,
        address: null,
        shipping: { flatMinor: 6000, freeOverMinor: 100000 },
      })
      .expect(200);
  });
  afterAll(async () => {
    // The e2e files share one database; keep these products out of the public
    // catalog so suites that assert on the whole listing aren't order-dependent.
    await ctx?.prisma.product.updateMany({ where: { categoryId }, data: { isActive: false } });
    await ctx?.app.close();
  });

  describe("addresses", () => {
    it("normalises the phone, makes the first address the default and keeps one default", async () => {
      const { cookie, addressId } = await customer();
      const list = await ctx.http().get("/api/v1/addresses").set("Cookie", cookie).expect(200);
      expect(list.body.items).toEqual([
        expect.objectContaining({ id: addressId, isDefault: true, phone: "01711000000" }),
      ]);

      const second = await ctx
        .http()
        .post("/api/v1/addresses")
        .set("Cookie", cookie)
        .send({ ...ADDRESS, label: "Office", isDefault: true })
        .expect(201);
      const after = await ctx.http().get("/api/v1/addresses").set("Cookie", cookie).expect(200);
      expect(after.body.items.filter((a: { isDefault: boolean }) => a.isDefault)).toEqual([
        expect.objectContaining({ id: second.body.id }),
      ]);

      await ctx
        .http()
        .delete(`/api/v1/addresses/${second.body.id}`)
        .set("Cookie", cookie)
        .expect(204);
      const last = await ctx.http().get("/api/v1/addresses").set("Cookie", cookie).expect(200);
      expect(last.body.items).toEqual([
        expect.objectContaining({ id: addressId, isDefault: true }),
      ]);
    });

    it("keeps addresses private to their owner", async () => {
      const owner = await customer();
      const other = await customer();
      await ctx
        .http()
        .put(`/api/v1/addresses/${owner.addressId}`)
        .set("Cookie", other.cookie)
        .send(ADDRESS)
        .expect(404);
      await placeOrder(other.cookie, owner.addressId).expect(404);
    });
  });

  describe("cart", () => {
    it("prices a guest cart and flags lines that can't be ordered", async () => {
      const onSale = await product(sellerA.id, { priceMinor: 20000, salePriceMinor: 15000 });
      const scarce = await product(sellerA.id, { stock: 1 });
      const hidden = await product(sellerA.id, { isActive: false });
      const res = await ctx
        .http()
        .post("/api/v1/cart/preview")
        .send({
          items: [
            { productId: onSale.id, quantity: 2 },
            { productId: scarce.id, quantity: 3 },
            { productId: hidden.id, quantity: 1 },
            { productId: randomUUID(), quantity: 1 },
          ],
        })
        .expect(200);

      expect(res.body.items.map((i: { issue: string | null }) => i.issue)).toEqual([
        null,
        "insufficient_stock",
        "unavailable",
      ]);
      expect(res.body.canCheckout).toBe(false);
      // Only the orderable line is priced: 2 × ৳150 + ৳60 delivery.
      expect(res.body.totals).toEqual({
        subtotalMinor: 40000,
        discountMinor: 10000,
        shippingMinor: 6000,
        totalMinor: 36000,
      });
    });

    it("adds up quantities, enforces stock, and merges a guest cart", async () => {
      const { cookie } = await customer();
      const p = await product(sellerA.id, { stock: 5 });
      const q = await product(sellerB.id, { stock: 3 });

      await addToCart(cookie, p.id, 2).expect(200);
      const added = await addToCart(cookie, p.id, 2).expect(200);
      expect(added.body.items[0]).toMatchObject({ quantity: 4, issue: null });
      const tooMany = await addToCart(cookie, p.id, 2).expect(400);
      expect(tooMany.body.message).toBe("Only 5 left in stock");

      const merged = await ctx
        .http()
        .post("/api/v1/cart/merge")
        .set("Cookie", cookie)
        .send({
          items: [
            { productId: p.id, quantity: 5 },
            { productId: q.id, quantity: 1 },
          ],
        })
        .expect(200);
      // Capped at stock (5); the new line is added.
      expect(
        merged.body.items.map((i: { product: { id: string }; quantity: number }) => [
          i.product.id,
          i.quantity,
        ]),
      ).toEqual([
        [p.id, 5],
        [q.id, 1],
      ]);

      await ctx
        .http()
        .put(`/api/v1/cart/items/${q.id}`)
        .set("Cookie", cookie)
        .send({ quantity: 3 })
        .expect(200);
      const removed = await ctx
        .http()
        .delete(`/api/v1/cart/items/${p.id}`)
        .set("Cookie", cookie)
        .expect(200);
      expect(removed.body.itemCount).toBe(3);
    });

    it("needs a session except for the preview", async () => {
      await ctx.http().get("/api/v1/cart").expect(401);
    });
  });

  describe("checkout", () => {
    it("places a COD order, takes the stock and empties the cart", async () => {
      const buyer = await customer();
      const p = await product(sellerA.id, { priceMinor: 30000, salePriceMinor: 25000, stock: 10 });
      const q = await product(sellerB.id, { priceMinor: 50000, stock: 4 });
      await addToCart(buyer.cookie, p.id, 2).expect(200);
      await addToCart(buyer.cookie, q.id, 1).expect(200);

      const res = await placeOrder(buyer.cookie, buyer.addressId).expect(201);
      expect(res.body).toMatchObject({
        status: "placed",
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        // 2 × ৳300 + ৳500 at list price, ৳100 saved, free delivery over ৳1,000.
        subtotalMinor: 110000,
        discountMinor: 10000,
        shippingMinor: 0,
        totalMinor: 100000,
        shippingAddress: { recipient: "Rahim Uddin", phone: "01711000000", city: "Dhaka" },
        canCancel: true,
      });
      expect(res.body.number).toMatch(/^MS-\d{6}-[0-9A-Z]{5}$/);
      expect(res.body.items).toHaveLength(2);

      const stock = await ctx.prisma.product.findMany({
        where: { id: { in: [p.id, q.id] } },
        select: { id: true, stock: true },
      });
      expect(Object.fromEntries(stock.map((s) => [s.id, s.stock]))).toEqual({
        [p.id]: 8,
        [q.id]: 3,
      });
      const cart = await ctx.http().get("/api/v1/cart").set("Cookie", buyer.cookie).expect(200);
      expect(cart.body.items).toEqual([]);

      await placeOrder(buyer.cookie, buyer.addressId).expect(400);
      const mine = await ctx.http().get("/api/v1/orders").set("Cookie", buyer.cookie).expect(200);
      expect(mine.body.items[0]).toMatchObject({ number: res.body.number, itemCount: 3 });
    });

    it("never oversells the last unit to concurrent buyers", async () => {
      const last = await product(sellerA.id, { stock: 1 });
      const buyers = await Promise.all(Array.from({ length: 5 }, () => customer()));
      for (const buyer of buyers) await addToCart(buyer.cookie, last.id, 1).expect(200);

      const results = await Promise.all(
        buyers.map((buyer) => placeOrder(buyer.cookie, buyer.addressId)),
      );
      const statuses = results.map((r) => r.status).sort();
      expect(statuses).toEqual([201, 409, 409, 409, 409]);

      const after = await ctx.prisma.product.findUniqueOrThrow({ where: { id: last.id } });
      expect(after.stock).toBe(0);
      expect(await ctx.prisma.orderItem.count({ where: { productId: last.id } })).toBe(1);
    });

    it("lets a customer cancel before anyone starts on it, and restocks", async () => {
      const buyer = await customer();
      const p = await product(sellerA.id, { stock: 3 });
      await addToCart(buyer.cookie, p.id, 3).expect(200);
      const order = await placeOrder(buyer.cookie, buyer.addressId).expect(201);

      const cancelled = await ctx
        .http()
        .post(`/api/v1/orders/${order.body.number}/cancel`)
        .set("Cookie", buyer.cookie)
        .send({ reason: "Ordered by mistake" })
        .expect(200);
      expect(cancelled.body).toMatchObject({
        status: "cancelled",
        cancelReason: "Ordered by mistake",
        canCancel: false,
      });
      expect((await ctx.prisma.product.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(3);
    });
  });

  describe("fulfillment", () => {
    it("sellers only see and move their own items; the order rolls up", async () => {
      const buyer = await customer();
      const a = await product(sellerA.id, { priceMinor: 20000 });
      const b = await product(sellerB.id, { priceMinor: 30000 });
      await addToCart(buyer.cookie, a.id, 1).expect(200);
      await addToCart(buyer.cookie, b.id, 1).expect(200);
      const order = await placeOrder(buyer.cookie, buyer.addressId).expect(201);
      const itemOf = (productId: string) =>
        order.body.items.find((i: { productId: string }) => i.productId === productId).id;
      const itemA = itemOf(a.id);
      const itemB = itemOf(b.id);

      const listA = await ctx
        .http()
        .get(`/api/v1/seller/orders?q=${order.body.number}`)
        .set("Cookie", sellerA.cookie)
        .expect(200);
      expect(listA.body.items).toHaveLength(1);
      expect(listA.body.items[0].items.map((i: { id: string }) => i.id)).toEqual([itemA]);
      expect(listA.body.items[0].sellerTotalMinor).toBe(20000);

      // Seller A can't touch seller B's item, and can't skip a step.
      await ctx
        .http()
        .patch(`/api/v1/seller/order-items/${itemB}`)
        .set("Cookie", sellerA.cookie)
        .send({ status: "processing" })
        .expect(404);
      await ctx
        .http()
        .patch(`/api/v1/seller/order-items/${itemA}`)
        .set("Cookie", sellerA.cookie)
        .send({ status: "shipped" })
        .expect(400);

      const move = (cookie: string, id: string, status: string) =>
        ctx
          .http()
          .patch(`/api/v1/seller/order-items/${id}`)
          .set("Cookie", cookie)
          .send({ status })
          .expect(200);
      const statusOf = async () =>
        (await ctx.prisma.order.findUniqueOrThrow({ where: { id: order.body.id } })).status;

      await move(sellerA.cookie, itemA, "processing");
      expect(await statusOf()).toBe("processing");

      // The customer can no longer cancel once a seller has started.
      await ctx
        .http()
        .post(`/api/v1/orders/${order.body.number}/cancel`)
        .set("Cookie", buyer.cookie)
        .send({})
        .expect(400);

      await move(sellerA.cookie, itemA, "shipped");
      await move(sellerA.cookie, itemA, "delivered");
      expect(await statusOf()).toBe("processing");

      // Seller B is out of stock: cancelling re-prices the order and restocks.
      await move(sellerB.cookie, itemB, "cancelled");
      const done = await ctx
        .http()
        .get(`/api/v1/orders/${order.body.number}`)
        .set("Cookie", buyer.cookie)
        .expect(200);
      expect(done.body).toMatchObject({
        status: "delivered",
        paymentStatus: "paid",
        subtotalMinor: 20000,
        discountMinor: 0,
        shippingMinor: 6000,
        totalMinor: 26000,
      });
      expect((await ctx.prisma.product.findUniqueOrThrow({ where: { id: b.id } })).stock).toBe(10);

      // Reviews: delivered items only, once each.
      const delivered = done.body.items.find((i: { id: string }) => i.id === itemA);
      const cancelledItem = done.body.items.find((i: { id: string }) => i.id === itemB);
      expect(delivered.canReview).toBe(true);
      expect(cancelledItem.canReview).toBe(false);
      await ctx
        .http()
        .post("/api/v1/reviews")
        .set("Cookie", buyer.cookie)
        .send({ orderItemId: itemB, rating: 1 })
        .expect(400);
      const review = await ctx
        .http()
        .post("/api/v1/reviews")
        .set("Cookie", buyer.cookie)
        .send({ orderItemId: itemA, rating: 4, comment: "Arrived quickly." })
        .expect(201);
      expect(review.body).toMatchObject({ rating: 4, authorName: "Test C." });
      await ctx
        .http()
        .post("/api/v1/reviews")
        .set("Cookie", buyer.cookie)
        .send({ orderItemId: itemA, rating: 5 })
        .expect(409);
      // Someone else can't review the buyer's item.
      const stranger = await customer();
      await ctx
        .http()
        .post("/api/v1/reviews")
        .set("Cookie", stranger.cookie)
        .send({ orderItemId: itemA, rating: 5 })
        .expect(404);

      const reviews = await ctx.http().get(`/api/v1/products/${a.slug}/reviews`).expect(200);
      expect(reviews.body.summary).toEqual({
        average: 4,
        count: 1,
        distribution: [0, 0, 0, 1, 0],
      });
      const detail = await ctx.http().get(`/api/v1/products/${a.slug}`).expect(200);
      expect(detail.body.rating).toEqual({ average: 4, count: 1 });
    });

    it("admins see every order and can cancel one that hasn't shipped", async () => {
      const buyer = await customer();
      const p = await product(sellerA.id, { stock: 2 });
      await addToCart(buyer.cookie, p.id, 2).expect(200);
      const order = await placeOrder(buyer.cookie, buyer.addressId).expect(201);
      const itemId = order.body.items[0].id;

      await ctx.http().get("/api/v1/admin/orders").set("Cookie", buyer.cookie).expect(403);
      const found = await ctx
        .http()
        .get(`/api/v1/admin/orders?q=${encodeURIComponent(order.body.customer.email)}`)
        .set("Cookie", admin)
        .expect(200);
      expect(found.body.items.map((o: { number: string }) => o.number)).toContain(
        order.body.number,
      );

      await ctx
        .http()
        .patch(`/api/v1/admin/order-items/${itemId}`)
        .set("Cookie", admin)
        .send({ status: "processing" })
        .expect(200);
      const cancelled = await ctx
        .http()
        .post(`/api/v1/admin/orders/${order.body.number}/cancel`)
        .set("Cookie", admin)
        .send({ reason: "Address unreachable" })
        .expect(200);
      expect(cancelled.body).toMatchObject({ status: "cancelled", canCancel: false });
      expect((await ctx.prisma.product.findUniqueOrThrow({ where: { id: p.id } })).stock).toBe(2);
      await ctx
        .http()
        .patch(`/api/v1/seller/order-items/${itemId}`)
        .set("Cookie", sellerA.cookie)
        .send({ status: "shipped" })
        .expect(400);
    });
  });

  describe("site", () => {
    it("serves settings and menus publicly; only admins edit them", async () => {
      const settings = await ctx.http().get("/api/v1/settings").expect(200);
      expect(settings.body.shipping).toEqual({ flatMinor: 6000, freeOverMinor: 100000 });

      await ctx
        .http()
        .post("/api/v1/admin/menus")
        .set("Cookie", sellerA.cookie)
        .send({ name: "Help", position: "footer" })
        .expect(403);
      const menu = await ctx
        .http()
        .post("/api/v1/admin/menus")
        .set("Cookie", admin)
        .send({ name: "Help", position: "footer" })
        .expect(201);
      await ctx
        .http()
        .post(`/api/v1/admin/menus/${menu.body.id}/items`)
        .set("Cookie", admin)
        .send({ label: "Evil", url: "javascript:alert(1)" })
        .expect(400);
      await ctx
        .http()
        .post(`/api/v1/admin/menus/${menu.body.id}/items`)
        .set("Cookie", admin)
        .send({ label: "Sell with us", url: "/account", allowedRoles: ["customer"] })
        .expect(201);

      const menus = await ctx.http().get("/api/v1/menus").expect(200);
      expect(menus.body.items).toContainEqual(
        expect.objectContaining({
          name: "Help",
          items: [expect.objectContaining({ url: "/account", allowedRoles: ["customer"] })],
        }),
      );
    });
  });

  describe("overviews", () => {
    it("reports sales for admins and each seller's own share", async () => {
      const admins = await ctx
        .http()
        .get("/api/v1/admin/overview?days=7")
        .set("Cookie", admin)
        .expect(200);
      expect(admins.body.salesByDay).toHaveLength(7);
      expect(admins.body.totals.orders).toBeGreaterThan(0);
      expect(admins.body.totals.salesMinor).toBe(
        admins.body.salesByDay.reduce(
          (sum: number, d: { salesMinor: number }) => sum + d.salesMinor,
          0,
        ),
      );

      const seller = await ctx
        .http()
        .get("/api/v1/seller/overview")
        .set("Cookie", sellerB.cookie)
        .expect(200);
      expect(seller.body.salesByDay).toHaveLength(30);
      // Seller B's only kept sale is the ৳500 item from the checkout test.
      expect(seller.body.totals).toMatchObject({ salesMinor: 50000, unitsSold: 1, orders: 1 });
      await ctx.http().get("/api/v1/admin/overview?days=5").set("Cookie", admin).expect(400);
    });
  });
});
