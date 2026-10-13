import { Alert, AlertDescription, AlertTitle } from "@medistore/ui/components/alert";
import { Button } from "@medistore/ui/components/button";
import { CircleCheck, CircleX } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Verify email" };

// Better Auth verifies the token, signs the user in, and redirects here
// (with `?error=` when the link was invalid or expired).
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="space-y-4">
      {error ? (
        <Alert variant="destructive">
          <CircleX />
          <AlertTitle>We couldn't verify your email</AlertTitle>
          <AlertDescription>
            The link is invalid or has expired. Sign in to get a new one.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert>
          <CircleCheck />
          <AlertTitle>Email verified</AlertTitle>
          <AlertDescription>Your account is ready. Welcome to MediStore!</AlertDescription>
        </Alert>
      )}
      <Button asChild className="w-full">
        <Link href={error ? "/login" : "/shop"}>{error ? "Go to sign in" : "Start shopping"}</Link>
      </Button>
    </div>
  );
}
