import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@medistore/ui/components/card";
import type { Metadata } from "next";
import Link from "next/link";
import { RegisterForm } from "@/components/auth/register-form";

export const metadata: Metadata = { title: "Create an account" };

export default function RegisterPage() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Create your account</CardTitle>
        <CardDescription>
          Pharmacies can apply to sell from their account page after signing up.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <RegisterForm googleEnabled={Boolean(process.env.GOOGLE_CLIENT_ID)} />
      </CardContent>
      <CardFooter className="justify-center text-muted-foreground text-sm">
        Already have an account?&nbsp;
        <Link
          href="/login"
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </CardFooter>
    </Card>
  );
}
