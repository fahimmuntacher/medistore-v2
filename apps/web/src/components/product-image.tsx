import { cn } from "@medistore/ui/lib/utils";
import { Pill } from "lucide-react";
import Image from "next/image";

export function ProductImage({
  url,
  alt,
  className,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  preload = false,
}: {
  url: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  preload?: boolean;
}) {
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-md bg-muted", className)}>
      {url ? (
        <Image
          src={url}
          alt={alt}
          fill
          sizes={sizes}
          preload={preload}
          className="object-contain p-2"
        />
      ) : (
        <div className="flex size-full items-center justify-center text-muted-foreground/50">
          <Pill className="size-1/3" aria-hidden />
        </div>
      )}
    </div>
  );
}
