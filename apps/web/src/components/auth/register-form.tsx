"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, AlertDescription, AlertTitle } from "@medistore/ui/components/alert";
import { Button } from "@medistore/ui/components/button";
import { FieldGroup, FieldSeparator } from "@medistore/ui/components/field";
import { Spinner } from "@medistore/ui/components/spinner";
import { PASSWORD_MIN, type SignUpInput, signUpInput } from "@medistore/validators";
import { MailCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { TextField } from "@/components/form-fields";
import { authClient } from "@/lib/auth-client";
import { GoogleButton } from "./google-button";

export function RegisterForm({ googleEnabled }: { googleEnabled: boolean }) {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<SignUpInput>({
    resolver: zodResolver(signUpInput),
    defaultValues: { name: "", email: "", password: "", confirmPassword: "" },
  });

  async function onSubmit({ name, email, password }: SignUpInput) {
    setError(null);
    const { error } = await authClient.signUp.email({
      name,
      email,
      password,
      callbackURL: "/verify-email",
    });
    if (error) {
      setError(error.message ?? "Could not create your account");
      return;
    }
    setSentTo(email);
  }

  if (sentTo) {
    return (
      <Alert>
        <MailCheck />
        <AlertTitle>Check your inbox</AlertTitle>
        <AlertDescription>
          We sent a verification link to <strong>{sentTo}</strong>. Open it to finish creating your
          account.
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
        <TextField control={form.control} name="name" label="Full name" autoComplete="name" />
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
          autoComplete="new-password"
          description={`At least ${PASSWORD_MIN} characters.`}
        />
        <TextField
          control={form.control}
          name="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
        />
        <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
          {form.formState.isSubmitting ? <Spinner /> : null} Create account
        </Button>
        {googleEnabled ? (
          <>
            <FieldSeparator>or</FieldSeparator>
            <GoogleButton callbackURL="/" />
          </>
        ) : null}
      </FieldGroup>
    </form>
  );
}
