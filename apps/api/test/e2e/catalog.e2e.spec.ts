import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestApp, createUser, ORIGIN, type TestContext } from "./helpers";

describe("catalog", () => {
  let ctx: TestContext;
  let admin: string;
  let seller: string;
  let sellerId: string;
  let otherSeller: string;
  let customer: string;
  let painId: string;
  let childId: string;

  const product = (overrides: Record<string, unknown> = {}) => ({
    name: "Napa",
    genericName: "Paracetamol",
    strength: "500 mg",
    dosageForm: "tablet",
    manufacturer: "Beximco Pharmaceuticals",
    description: "For fever and mild to moderate pain.",
    priceMinor: 1200,
    stock: 50,
    categoryId: painId,
    ...overrides,
  });

  beforeAll(async () => {
    ctx = await createTestApp();
    admin = (await createUser(ctx, "admin")).cookie;
    const s = await createUser(ctx, "seller");
    seller = s.cookie;
    sellerId = s.user.id;
    otherSeller = (await createUser(ctx, "seller")).cookie;
    customer = (await createUser(ctx, "customer")).cookie;
  });
  afterAll(async () => {
    await ctx?.app.close();
  });

  describe("categories", () => {
    it("only admins can create them", async () => {
      const body = { name: "Pain & Fever" };
      await ctx.http().post("/api/v1/categories").send(body).expect(401);
      await ctx.http().post("/api/v1/categories").set("Cookie", customer).send(body).expect(403);
      const res = await ctx
        .http()
        .post("/api/v1/categories")
        .set("Cookie", admin)
        .send(body)
        .expect(201);
      expect(res.body).toMatchObject({ name: "Pain & Fever", slug: "pain-fever", productCount: 0 });
      painId = res.body.id;
    });

    it("rejects duplicate slugs with 409", async () => {
      await ctx
        .http()
        .post("/api/v1/categories")
        .set("Cookie", admin)
        .send({ name: "Pain and fever", slug: "pain-fever" })
        .expect(409);
    });

    it("validates input", async () => {
      const res = await ctx
        .http()
        .post("/api/v1/categories")
        .set("Cookie", admin)
        .send({ name: "x", slug: "Not A Slug" })
        .expect(400);
      expect(res.body.errors.map((e: { path: string[] }) => e.path[0]).sort()).toEqual([
        "name",
        "slug",
      ]);
    });

    it("refuses to nest a category under its own descendant", async () => {
      const child = await ctx
        .http()
        .post("/api/v1/categories")
        .set("Cookie", admin)
        .send({ name: "Headache", parentId: painId })
        .expect(201);
      childId = child.body.id;
      await ctx
        .http()
        .patch(`/api/v1/categories/${painId}`)
        .set("Cookie", admin)
        .send({ parentId: childId })
        .expect(400);
    });

    it("lists publicly", async () => {
      const res = await ctx.http().get("/api/v1/categories").expect(200);
      expect(res.body.items.map((c: { slug: string }) => c.slug)).toEqual(
        expect.arrayContaining(["pain-fever", "headache"]),
      );
    });
  });

  describe("products", () => {
    let napaId: string;

    it("sellers create products; customers can't", async () => {
      await ctx
        .http()
        .post("/api/v1/seller/products")
        .set("Cookie", customer)
        .send(product())
        .expect(403);
      const res = await ctx
        .http()
        .post("/api/v1/seller/products")
        .set("Cookie", seller)
        .set("Origin", ORIGIN)
        .send(product())
        .expect(201);
      expect(res.body).toMatchObject({
        slug: "napa-500-mg",
        priceMinor: 1200,
        salePriceMinor: null,
        isActive: true,
        category: { slug: "pain-fever" },
        images: [],
      });
      expect(typeof res.body.createdAt).toBe("string");
      napaId = res.body.id;
    });

    it("gives duplicate names a unique slug", async () => {
      const res = await ctx
        .http()
        .post("/api/v1/seller/products")
        .set("Cookie", otherSeller)
        .send(product({ categoryId: childId, salePriceMinor: 1000, requiresPrescription: true }))
        .expect(201);
      expect(res.body.slug).toMatch(/^napa-500-mg-[0-9a-f]{6}$/);
    });

    it("rejects a sale price at or above the price, on create and on update", async () => {
      await ctx
        .http()
        .post("/api/v1/seller/products")
        .set("Cookie", seller)
        .send(product({ salePriceMinor: 1200 }))
        .expect(400);
      await ctx
        .http()
        .patch(`/api/v1/seller/products/${napaId}`)
        .set("Cookie", seller)
        .send({ salePriceMinor: 5000 })
        .expect(400);
    });

    it("only lets the owner edit or delete", async () => {
      await ctx
        .http()
        .patch(`/api/v1/seller/products/${napaId}`)
        .set("Cookie", otherSeller)
        .send({ stock: 0 })
        .expect(404);
      await ctx
        .http()
        .delete(`/api/v1/seller/products/${napaId}`)
        .set("Cookie", otherSeller)
        .expect(404);
    });

    it("only accepts images uploaded by the same seller", async () => {
      const upload = await ctx
        .http()
        .post("/api/v1/seller/products/images")
        .set("Cookie", seller)
        .send({ contentType: "image/webp", size: 1024 })
        .expect(201);
      expect(upload.body.key).toMatch(new RegExp(`^products/${sellerId}/[0-9a-f-]{36}\\.webp$`));
      expect(upload.body.uploadUrl).toContain("X-Amz-Signature");

      await ctx
        .http()
        .patch(`/api/v1/seller/products/${napaId}`)
        .set("Cookie", otherSeller)
        .send({ images: [{ key: upload.body.key }] })
        .expect(404);
      const ok = await ctx
        .http()
        .patch(`/api/v1/seller/products/${napaId}`)
        .set("Cookie", seller)
        .send({ images: [{ key: upload.body.key, alt: "Napa box" }] })
        .expect(200);
      expect(ok.body.images).toEqual([
        expect.objectContaining({
          key: upload.body.key,
          alt: "Napa box",
          url: `http://cdn.test/test-public/${upload.body.key}`,
        }),
      ]);

      await ctx
        .http()
        .post("/api/v1/seller/products/images")
        .set("Cookie", seller)
        .send({ contentType: "application/pdf", size: 1024 })
        .expect(400);
    });

    it("searches, filters and sorts the public catalog", async () => {
      const seed = [
        product({ name: "Seclo", genericName: "Omeprazole", strength: "20 mg", priceMinor: 5000 }),
        product({
          name: "Fexo",
          genericName: "Fexofenadine",
          strength: "120 mg",
          priceMinor: 9000,
          stock: 0,
        }),
        product({ name: "Hidden", genericName: "Hiddenol", priceMinor: 100, isActive: false }),
      ];
      for (const body of seed) {
        await ctx
          .http()
          .post("/api/v1/seller/products")
          .set("Cookie", seller)
          .send(body)
          .expect(201);
      }
      const names = async (query: string) => {
        const res = await ctx.http().get(`/api/v1/products?${query}`).expect(200);
        return res.body.items.map((p: { name: string }) => p.name);
      };

      expect(await names("q=omeprazole")).toEqual(["Seclo"]);
      expect(await names("q=parac")).toEqual(expect.arrayContaining(["Napa"])); // trigram prefix
      expect(await names("q=fexofenadin")).toEqual(["Fexo"]); // typo
      expect(await names("q=hiddenol")).toEqual([]); // inactive
      expect(await names("inStock=true&sort=price_asc")).not.toContain("Fexo");
      expect(await names("sort=price_asc")).toEqual(["Napa", "Napa", "Seclo", "Fexo"]); // sale price 1000 first
      expect(await names("rx=true")).toEqual(["Napa"]);
      expect(await names("category=pain-fever")).toHaveLength(4); // includes the subcategory
      expect(await names("category=headache")).toHaveLength(1);
      expect(await names("minPrice=4000&maxPrice=6000")).toEqual(["Seclo"]);

      const paged = await ctx
        .http()
        .get("/api/v1/products?limit=2&page=2&sort=name_asc")
        .expect(200);
      expect(paged.body).toMatchObject({ page: 2, limit: 2, total: 4, totalPages: 2 });
    });

    it("hides inactive products from the public but not from their seller", async () => {
      const mine = await ctx
        .http()
        .get("/api/v1/seller/products?q=hiddenol")
        .set("Cookie", seller)
        .expect(200);
      expect(mine.body.total).toBe(1);
      await ctx.http().get(`/api/v1/products/${mine.body.items[0].slug}`).expect(404);
      await ctx.http().get("/api/v1/products/napa-500-mg").expect(200);
    });

    it("refuses to delete a category that still has products", async () => {
      await ctx.http().delete(`/api/v1/categories/${painId}`).set("Cookie", admin).expect(409);
    });

    it("deletes a product", async () => {
      await ctx
        .http()
        .delete(`/api/v1/seller/products/${napaId}`)
        .set("Cookie", seller)
        .expect(204);
      await ctx.http().get(`/api/v1/seller/products/${napaId}`).set("Cookie", seller).expect(404);
    });
  });
});
