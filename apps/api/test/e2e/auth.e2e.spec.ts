import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createTestApp,
  createUser,
  ORIGIN,
  PASSWORD,
  type TestContext,
  uniqueEmail,
} from "./helpers";

describe("auth", () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(async () => {
    await ctx?.app.close();
  });

  it("requires email verification before sign-in", async () => {
    const email = uniqueEmail("verify");
    await ctx
      .http()
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "New Customer", email, password: PASSWORD })
      .expect(200);

    const blocked = await ctx
      .http()
      .post("/api/auth/sign-in/email")
      .set("Origin", ORIGIN)
      .send({ email, password: PASSWORD });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe("EMAIL_NOT_VERIFIED");

    const message = ctx.mail.findLast((m) => m.to === email);
    expect(message?.subject).toMatch(/verify/i);
    // Links point at the web origin (same-origin rewrite); call the API directly here.
    const link = new URL(message?.text.match(/https?:\/\/\S+verify-email\S+/)?.[0] ?? "");
    expect(link.origin).toBe(ORIGIN);
    await ctx.http().get(`${link.pathname}${link.search}`).expect(302);

    const signedIn = await ctx
      .http()
      .post("/api/auth/sign-in/email")
      .set("Origin", ORIGIN)
      .send({ email, password: PASSWORD })
      .expect(200);
    expect(signedIn.body.user).toMatchObject({ email, emailVerified: true, role: "customer" });
  });

  it("ignores a role sent at sign-up", async () => {
    const email = uniqueEmail("escalate");
    await ctx
      .http()
      .post("/api/auth/sign-up/email")
      .set("Origin", ORIGIN)
      .send({ name: "Sneaky", email, password: PASSWORD, role: "admin" });
    const user = await ctx.prisma.user.findUnique({ where: { email } });
    expect(user?.role ?? "customer").toBe("customer");
  });

  it("rejects cookie-carrying requests from untrusted origins (CSRF)", async () => {
    const { cookie } = await createUser(ctx, "customer");
    await ctx
      .http()
      .post("/api/auth/sign-out")
      .set("Cookie", cookie)
      .set("Origin", "https://evil.example")
      .send({})
      .expect(403);
  });

  it("refuses redirects to untrusted origins", async () => {
    const { user } = await createUser(ctx, "customer");
    await ctx
      .http()
      .post("/api/auth/sign-in/email")
      .set("Origin", ORIGIN)
      .send({ email: user.email, password: PASSWORD, callbackURL: "https://evil.example/steal" })
      .expect(403);
  });

  it("protects routes by default", async () => {
    await ctx.http().get("/api/v1/sellers/me").expect(401);
    await ctx.http().get("/api/health").expect(200);
  });
});
