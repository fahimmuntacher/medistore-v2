import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, createUser, type TestContext } from "./helpers";

describe("seller applications", () => {
  let ctx: TestContext;
  let admin: string;

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = (await createUser(ctx, "admin")).cookie;
  });
  afterAll(async () => {
    await ctx?.app.close();
  });

  it("a customer applies, an admin approves, and the customer becomes a seller", async () => {
    const { cookie, user } = await createUser(ctx, "customer");
    const application = {
      shopName: "Corner Pharmacy",
      licenseNo: "DL-DHK-1",
      phone: "+880 1711-000000",
    };

    const applied = await ctx
      .http()
      .post("/api/v1/sellers/apply")
      .set("Cookie", cookie)
      .send(application)
      .expect(201);
    expect(applied.body).toMatchObject({
      status: "pending",
      reviewedAt: null,
      user: { email: user.email },
    });
    await ctx
      .http()
      .post("/api/v1/sellers/apply")
      .set("Cookie", cookie)
      .send(application)
      .expect(409);
    await ctx.http().get("/api/v1/seller/products").set("Cookie", cookie).expect(403);

    await ctx.http().get("/api/v1/admin/sellers").set("Cookie", cookie).expect(403);
    const pending = await ctx
      .http()
      .get("/api/v1/admin/sellers?status=pending")
      .set("Cookie", admin)
      .expect(200);
    expect(pending.body.items.map((s: { id: string }) => s.id)).toContain(applied.body.id);

    const approved = await ctx
      .http()
      .post(`/api/v1/admin/sellers/${applied.body.id}/approve`)
      .set("Cookie", admin)
      .expect(200);
    expect(approved.body.status).toBe("approved");
    expect(typeof approved.body.reviewedAt).toBe("string");

    // The same session now carries the seller role.
    await ctx.http().get("/api/v1/seller/products").set("Cookie", cookie).expect(200);
  });

  it("a rejected applicant can apply again", async () => {
    const { cookie } = await createUser(ctx, "customer");
    const first = await ctx
      .http()
      .post("/api/v1/sellers/apply")
      .set("Cookie", cookie)
      .send({ shopName: "Shop", licenseNo: "BAD" })
      .expect(201);
    await ctx
      .http()
      .post(`/api/v1/admin/sellers/${first.body.id}/reject`)
      .set("Cookie", admin)
      .expect(200);
    const again = await ctx
      .http()
      .post("/api/v1/sellers/apply")
      .set("Cookie", cookie)
      .send({ shopName: "Shop", licenseNo: "DL-OK-2" })
      .expect(201);
    expect(again.body).toMatchObject({
      id: first.body.id,
      status: "pending",
      licenseNo: "DL-OK-2",
    });
  });
});
