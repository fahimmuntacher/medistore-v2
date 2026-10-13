"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { DASHBOARD_HOME, isRole } from "@medistore/auth/roles";
import { Alert, AlertDescription } from "@medistore/ui/components/alert";
import { Button } from "@medistore/ui/components/button";
import { FieldGroup, FieldSeparator } from "@medistore/ui/components/field";
import { Spinner } from "@medistore/ui/components/spinner";
import { type SignInInput, signInInput } from "@medistore/validators";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/form-fields";
import { authClient, safeNext } from "@/lib/auth-client";
import { GoogleButton } from "./google-button";

export function LoginForm({ next, googleEnabled }: { next?: string; googleEnabled: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<SignInInput>({
    resolver: zodResolver(signInInput),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: SignInInput) {
    setError(null);
    const { data, error } = await authClient.signIn.email(values);
    if (error) {
      setError(
        error.code === "EMAIL_NOT_VERIFIED"
          ? "Please verify your email first. We've sent you a new verification link."
          : (error.message ?? "Sign-in failed"),
      );
      return;
    }
    const role = isRole(data.user.role) ? data.user.role : "customer";
    router.push(safeNext(next, role === "customer" ? "/" : DASHBOARD_HOME[role]));
    router.refresh();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <TextField
          control={form.control}
          name="email"
          label="Email"
          type="email"
          autoComplete="email"
        />
        <TextField
          control={form.control}
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
        />
        <div className="-mt-3 text-right text-sm">
          <Link href="/forgot-password" className="text-muted-foreground hover:text-foreground">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null} Sign in
        </Button>
        {googleEnabled ? (
          <>
            <FieldSeparator>or</FieldSeparator>
            <GoogleButton callbackURL={safeNext(next, "/")} />
          </>
        ) : null}
      </FieldGroup>
    </form>
  );
}
