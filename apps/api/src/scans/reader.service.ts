import { dosageFormSchema } from "@medistore/validators";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { z } from "zod";
import type { Env } from "../config/env";

// The contract with apps/ai (medistore_ai/schemas.py). Parsed rather than trusted:
// model output decides what a customer is offered.
const readingSchema = z.object({
  reader: z.string().max(100),
  lines: z
    .array(
      z.object({
        rawText: z.string().min(1).max(300),
        name: z.string().min(1).max(160),
        strength: z.string().max(60).nullable(),
        dosageForm: dosageFormSchema.nullable(),
        directions: z.string().max(200).nullable(),
        confidence: z.number().min(0).max(1),
      }),
    )
    .min(1)
    .max(40),
});
export type Reading = z.infer<typeof readingSchema>;

const TIMEOUT_MS = 60_000;

/** The reader looked at the file and couldn't use it. The message is for the customer. */
export class UnreadablePrescriptionError extends Error {}

/** Client for the prescription reader. */
@Injectable()
export class ReaderService {
  private readonly url: string;
  private readonly token: string;

  constructor(config: ConfigService<Env, true>) {
    this.url = new URL("/v1/readings", config.get("AI_SERVICE_URL", { infer: true })).href;
    this.token = config.get("AI_SERVICE_TOKEN", { infer: true });
  }

  async read(content: Uint8Array, contentType: string): Promise<Reading> {
    const response = await fetch(this.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.token}`, "Content-Type": contentType },
      body: new Uint8Array(content),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 422) {
      const body = z.object({ detail: z.string().max(300) }).safeParse(await response.json());
      throw new UnreadablePrescriptionError(
        body.data?.detail ?? "We couldn't read this prescription. Try a clearer photo.",
      );
    }
    if (!response.ok) throw new Error(`The reader answered ${response.status}`);
    return readingSchema.parse(await response.json());
  }
}
