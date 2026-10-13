import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../../src/app.module";
import { MailService } from "../../src/mail/mail.service";
import { PrismaService } from "../../src/prisma/prisma.service";
import { appOptions, configureApp } from "../../src/setup";

export const ORIGIN = "http://localhost:3100";
export const PASSWORD = "Password123!";

export interface SentMail {
  to: string;
  subject: string;
  text: string;
}

export interface TestContext {
  app: INestApplication;
  http: () => ReturnType<typeof request>;
  prisma: PrismaService;
  mail: SentMail[];
}

/** The real AppModule on the Testcontainers database, with mail captured in memory. */
export async function createTestApp(): Promise<TestContext> {
  const mail: SentMail[] = [];
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(MailService)
    .useValue({ send: async (message: SentMail) => void mail.push(message) })
    .compile();
  const app = configureApp(moduleRef.createNestApplication({ ...appOptions, logger: false }));
  await app.init();

  return {
    app,
    http: () => request(app.getHttpServer()),
    prisma: app.get(PrismaService),
    mail,
  };
}

let counter = 0;
export function uniqueEmail(prefix: string) {
  counter += 1;
  return `${prefix}-${Date.now()}-${counter}@test.local`;
}

/** Signs up through Better Auth, then marks the user verified with the given role. */
export async function createUser(
  ctx: TestContext,
  role: "customer" | "seller" | "pharmacist" | "admin",
  email = uniqueEmail(role),
) {
  await ctx
    .http()
    .post("/api/auth/sign-up/email")
    .set("Origin", ORIGIN)
    .send({ name: `Test ${role}`, email, password: PASSWORD })
    .expect(200);
  const user = await ctx.prisma.user.update({
    where: { email },
    data: { emailVerified: true, role },
  });
  if (role === "seller") {
    await ctx.prisma.sellerProfile.create({
      data: {
        userId: user.id,
        shopName: `${user.name}'s shop`,
        licenseNo: "DL-TEST",
        status: "approved",
      },
    });
  }
  return { user, cookie: await signIn(ctx, email) };
}

export async function signIn(ctx: TestContext, email: string, password = PASSWORD) {
  const res = await ctx
    .http()
    .post("/api/auth/sign-in/email")
    .set("Origin", ORIGIN)
    .send({ email, password })
    .expect(200);
  const setCookie = res.headers["set-cookie"] as unknown as string[];
  return setCookie.map((c) => c.split(";")[0]).join("; ");
}
