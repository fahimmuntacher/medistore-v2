import { Button } from "@medistore/ui/components/button";
import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="font-semibold text-primary text-sm">404</p>
      <h1 className="font-semibold text-3xl">Page not found</h1>
      <p className="text-muted-foreground">
        The page you're looking for doesn't exist or was moved.
      </p>
      <Button asChild>
        <Link href="/shop">Back to the shop</Link>
      </Button>
    </main>
  );
}
