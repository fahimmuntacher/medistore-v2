import { createAuth } from "@medistore/auth";
import { ConfigService } from "@nestjs/config";
import { AuthModule } from "@thallesp/nestjs-better-auth";
import { Env } from "../config/env";
import { MailService } from "../mail/mail.service";
import { PrismaService } from "../prisma/prisma.service";

/** Better Auth mounted at /api/auth, with a global guard (routes need a session unless marked otherwise). */
export const BetterAuthModule = AuthModule.forRootAsync({
  inject: [ConfigService, PrismaService, MailService],
  useFactory: (config: ConfigService<Env, true>, prisma: PrismaService, mail: MailService) => {
    const webUrl = config.get("WEB_URL", { infer: true });
    const googleId = config.get("GOOGLE_CLIENT_ID", { infer: true });
    const googleSecret = config.get("GOOGLE_CLIENT_SECRET", { infer: true });
    return {
      auth: createAuth({
        prisma,
        baseURL: webUrl,
        secret: config.get("BETTER_AUTH_SECRET", { infer: true }),
        trustedOrigins: [webUrl],
        production: config.get("NODE_ENV", { infer: true }) === "production",
        google:
          googleId && googleSecret ? { clientId: googleId, clientSecret: googleSecret } : undefined,
        sendEmail: (email) => mail.send(email),
      }),
      // Same-origin through the web rewrite, so the API never needs CORS.
      disableTrustedOriginsCors: true,
    };
  },
});
