import type { PrismaClient } from "@medistore/db";
import { PASSWORD_MAX, PASSWORD_MIN } from "@medistore/validators";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins/admin";
import { ac, roles } from "./roles.js";

export * from "./roles.js";

export interface AuthEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export interface CreateAuthOptions {
  prisma: PrismaClient;
  /** The public web origin. Auth is served same-origin at `<baseURL>/api/auth` via the web rewrite. */
  baseURL: string;
  secret: string;
  trustedOrigins: string[];
  production: boolean;
  google?: { clientId: string; clientSecret: string } | undefined;
  sendEmail: (email: AuthEmail) => Promise<void>;
}

export function createAuth(options: CreateAuthOptions) {
  const { sendEmail } = options;

  return betterAuth({
    appName: "MediStore",
    baseURL: options.baseURL,
    basePath: "/api/auth",
    secret: options.secret,
    trustedOrigins: options.trustedOrigins,
    database: prismaAdapter(options.prisma, { provider: "postgresql" }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: 60 * 60,
      sendResetPassword: async ({ user, url }) => {
        await sendEmail(
          actionEmail(user.email, {
            subject: "Reset your MediStore password",
            intro: "We got a request to reset your password. The link is valid for one hour.",
            action: "Reset password",
            url,
            outro: "If you didn't ask for this, you can ignore this email.",
          }),
        );
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: 60 * 60 * 24,
      sendVerificationEmail: async ({ user, url }) => {
        await sendEmail(
          actionEmail(user.email, {
            subject: "Verify your MediStore email",
            intro: `Hi ${user.name}, confirm your email address to finish creating your account.`,
            action: "Verify email",
            url,
            outro: "The link is valid for 24 hours.",
          }),
        );
      },
    },
    socialProviders: options.google ? { google: options.google } : {},
    account: { accountLinking: { enabled: true, trustedProviders: ["google"] } },
    advanced: {
      cookiePrefix: "medistore",
      useSecureCookies: options.production,
      // Better Auth turns origin/CSRF checks off under test runners by default;
      // keep them on everywhere so the e2e tests exercise production behavior.
      disableOriginCheck: false,
    },
    plugins: [admin({ ac, roles, defaultRole: "customer", adminRoles: ["admin"] })],
  });
}

export type Auth = ReturnType<typeof createAuth>;
export type AuthSession = Auth["$Infer"]["Session"];

function actionEmail(
  to: string,
  m: { subject: string; intro: string; action: string; url: string; outro: string },
): AuthEmail {
  const html = `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#111;max-width:480px;margin:0 auto;padding:24px">
<h1 style="font-size:20px">${escapeHtml(m.subject)}</h1>
<p>${escapeHtml(m.intro)}</p>
<p><a href="${escapeHtml(m.url)}" style="display:inline-block;background:#0d9488;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${escapeHtml(m.action)}</a></p>
<p style="color:#555;font-size:13px">${escapeHtml(m.outro)}</p>
<p style="color:#555;font-size:13px;word-break:break-all">${escapeHtml(m.url)}</p>
</body></html>`;
  const text = `${m.intro}\n\n${m.action}: ${m.url}\n\n${m.outro}`;
  return { to, subject: m.subject, html, text };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
