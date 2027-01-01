import { randomUUID } from "node:crypto";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import {
  ReaderService,
  type Reading,
  UnreadablePrescriptionError,
} from "../../src/scans/reader.service";
import { StorageService } from "../../src/storage/storage.service";
import { createTestApp, createUser, type TestContext } from "./helpers";

// Made-up names, so products from other test files never match.
const BRAND = "Qorvexil";

const line = (overrides: Partial<Reading["lines"][number]> = {}): Reading["lines"][number] => ({
  rawText: `Tab. ${BRAND} 500 mg, 1 + 0 + 1`,
  name: BRAND,
  strength: "500 mg",
  dosageForm: "tablet",
  directions: "1 + 0 + 1",
  confidence: 0.95,
  ...overrides,
});

describe("prescription scans", () => {
  let ctx: TestContext;
  let storage: StorageService;
  let pharmacist: string;
  let categoryId: string;
  let medicine: { id: string; name: string };
  let other: { id: string };
  let customer: { cookie: string; user: { id: string } };
  let read: MockInstance<ReaderService["read"]>;

  const as = (cookie: string) => ({
    get: (path: string) => ctx.http().get(`/api/v1${path}`).set("Cookie", cookie),
    post: (path: string, body: object) =>
      ctx.http().post(`/api/v1${path}`).set("Cookie", cookie).send(body),
  });

  async function startScan(cookie = customer.cookie) {
    const presign = await as(cookie)
      .post("/prescription-scans/upload-url", { contentType: "image/png", size: 1234 })
      .expect(201);
    const created = await as(cookie)
      .post("/prescription-scans", { key: presign.body.key, fileName: "rx.png" })
      .expect(201);
    expect(created.body).toMatchObject({ status: "processing", lines: [] });
    return created.body.id as string;
  }

  /** Scans and waits for the background reading to finish. */
  async function scan(cookie = customer.cookie) {
    const id = await startScan(cookie);
    return vi.waitFor(async () => {
      const { body } = await as(cookie).get(`/prescription-scans/${id}`).expect(200);
      expect(body.status).not.toBe("processing");
      return body;
    });
  }

  async function order(body: object, productId = medicine.id) {
    const api = as(customer.cookie);
    await api.post("/cart/items", { productId, quantity: 1 }).expect(200);
    const address = await api
      .post("/addresses", {
        recipient: "Karim Ahmed",
        phone: "+880 1811-000000",
        line1: "House 3, Road 1",
        area: "Gulshan",
        city: "Dhaka",
      })
      .expect(201);
    return api.post("/orders", { addressId: address.body.id, ...body });
  }

  async function queued(orderNumber: string) {
    const { body } = await as(pharmacist).get("/prescriptions?limit=100").expect(200);
    return body.items.find((i: { order: { number: string } }) => i.order.number === orderNumber);
  }

  beforeAll(async () => {
    ctx = await createTestApp();
    storage = ctx.app.get(StorageService);
    pharmacist = (await createUser(ctx, "pharmacist")).cookie;
    const seller = await createUser(ctx, "seller");
    const category = await ctx.prisma.category.create({
      data: { name: "Scan tests", slug: `scan-tests-${randomUUID()}` },
    });
    categoryId = category.id;
    const product = (name: string, strength: string) =>
      ctx.prisma.product.create({
        data: {
          slug: `scan-${randomUUID()}`,
          name,
          genericName: `${name} generic`,
          strength,
          dosageForm: "tablet",
          manufacturer: "Test Pharma",
          description: "A product used by the scan tests.",
          requiresPrescription: true,
          priceMinor: 20000,
          stock: 50,
          sellerId: seller.user.id,
          categoryId,
        },
      });
    medicine = await product(BRAND, "500 mg");
    other = await product("Zanthibrol", "10 mg");
  });

  beforeEach(async () => {
    customer = await createUser(ctx, "customer");
    vi.spyOn(storage, "privateObjectInfo").mockResolvedValue({
      size: 1234,
      contentType: "image/png",
    });
    vi.spyOn(storage, "readPrivateObject").mockResolvedValue(new Uint8Array([1]));
    read = vi
      .spyOn(ctx.app.get(ReaderService), "read")
      .mockResolvedValue({ reader: "test", lines: [line()] });
  });

  afterAll(async () => {
    await ctx?.prisma.product.updateMany({ where: { categoryId }, data: { isActive: false } });
    await ctx?.app.close();
  });

  it("matches what the reader saw to the catalog, in order", async () => {
    read.mockResolvedValue({
      reader: "test",
      lines: [line({ name: "Qorvexl" }), line({ strength: "250 mg" }), line({ name: "Wumblat" })],
    });
    const body = await scan();
    expect(body).toMatchObject({ status: "ready", reader: "test", fileName: "rx.png" });
    const [misread, wrongStrength, unknown] = body.lines;
    expect(misread.matches).toMatchObject([
      { product: { id: medicine.id }, strength: "same", suggested: true },
    ]);
    expect(wrongStrength.matches).toMatchObject([{ strength: "different", suggested: false }]);
    expect(unknown.matches).toEqual([]);
  });

  it("explains an unreadable photo, and hides internal errors", async () => {
    read.mockRejectedValueOnce(new UnreadablePrescriptionError("Too blurry"));
    expect(await scan()).toMatchObject({ status: "failed", failureReason: "Too blurry" });

    read.mockRejectedValueOnce(new Error("connect ECONNREFUSED 10.0.0.1"));
    const body = await scan();
    expect(body.status).toBe("failed");
    expect(body.failureReason).not.toContain("ECONNREFUSED");
  });

  it("fails a scan that a restart interrupted", async () => {
    read.mockReturnValue(new Promise(() => {}));
    const id = await startScan();
    await ctx.prisma.prescriptionScan.update({
      where: { id },
      data: { createdAt: new Date(Date.now() - 10 * 60 * 1000) },
    });
    const { body } = await as(customer.cookie).get(`/prescription-scans/${id}`).expect(200);
    expect(body).toMatchObject({ status: "failed" });
  });

  it("keeps scans private to the customer", async () => {
    const { id } = await scan();
    const stranger = (await createUser(ctx, "customer")).cookie;
    await as(stranger).get(`/prescription-scans/${id}`).expect(404);
    await as(stranger).get(`/prescription-scans/${id}/file`).expect(404);
    expect((await as(stranger).get("/prescription-scans").expect(200)).body.items).toEqual([]);
    await ctx.http().get("/api/v1/prescription-scans").expect(401);

    const key = `prescriptions/scans/${customer.user.id}/${randomUUID()}.png`;
    await as(stranger).post("/prescription-scans", { key, fileName: "x.png" }).expect(400);
  });

  it("limits how many prescriptions one customer can scan", async () => {
    await ctx.prisma.prescriptionScan.createMany({
      data: Array.from({ length: 20 }, () => ({
        customerId: customer.user.id,
        key: randomUUID(),
        fileName: "x.png",
        contentType: "image/png",
        size: 1,
        status: "failed" as const,
      })),
    });
    const key = `prescriptions/scans/${customer.user.id}/${randomUUID()}.png`;
    await as(customer.cookie).post("/prescription-scans", { key, fileName: "x.png" }).expect(429);
  });

  it("sends the scan with the order, and records the pharmacist's corrections", async () => {
    read.mockResolvedValue({ reader: "test", lines: [line({ name: "Qorvexl" })] });
    const { id } = await scan();
    const placed = (await (await order({ scanId: id })).body) as { number: string };
    expect(placed).toMatchObject({
      status: "awaiting_rx",
      prescription: { status: "pending", fileName: "rx.png" },
      canUploadPrescription: false,
    });

    const item = await queued(placed.number);
    expect(item.order.rxItems).toMatchObject([{ onPrescription: true }]);
    expect(item.scan).toMatchObject({
      reader: "test",
      lines: [{ name: "Qorvexl", reviewedName: null }],
    });

    const reviewed = await as(pharmacist)
      .post(`/prescriptions/${item.id}/review`, {
        decision: "approve",
        lines: [{ id: item.scan.lines[0].id, name: BRAND, strength: "500 mg" }],
      })
      .expect(200);
    // The reader's own value stays, so its mistakes can be measured later.
    expect(reviewed.body.scan.lines).toMatchObject([
      { name: "Qorvexl", reviewedName: BRAND, reviewedStrength: "500 mg" },
    ]);
    const list = await as(customer.cookie).get("/prescription-scans").expect(200);
    expect(list.body.items).toMatchObject([
      { id, orderNumber: placed.number, prescriptionStatus: "approved", lineCount: 1 },
    ]);
  });

  it("flags an ordered medicine that isn't on the prescription", async () => {
    const { id } = await scan();
    const placed = (await order({ scanId: id }, other.id)).body;
    expect((await queued(placed.number)).order.rxItems).toMatchObject([{ onPrescription: false }]);
  });

  it("uses a scan once, and only the customer's own", async () => {
    const { id } = await scan();
    expect((await order({ scanId: id })).status).toBe(201);
    expect((await order({ scanId: id })).status).toBe(409);

    const stranger = (await createUser(ctx, "customer")).cookie;
    const theirs = await scan(stranger);
    expect((await order({ scanId: theirs.id })).status).toBe(409);
  });

  it("rejects corrections to another prescription's lines", async () => {
    const first = await scan();
    const second = await scan();
    const placed = (await order({ scanId: first.id })).body;
    const item = await queued(placed.number);
    await as(pharmacist)
      .post(`/prescriptions/${item.id}/review`, {
        decision: "approve",
        lines: [{ id: second.lines[0].id, name: "X", strength: null }],
      })
      .expect(400);
    // Nothing was saved: the order still waits.
    expect(await queued(placed.number)).toMatchObject({ status: "pending" });
  });
});
