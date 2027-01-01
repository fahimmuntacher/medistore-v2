import { cn } from "@medistore/ui/lib/utils";
import type { DosageForm } from "@medistore/validators";
import Image from "next/image";
import { DosageArt } from "./dosage-art";

export function ProductImage({
  url,
  alt,
  form,
  className,
  sizes = "(min-width: 1024px) 25vw, 50vw",
  preload = false,
}: {
  url: string | null | undefined;
  alt: string;
  /** Picks the drawing shown when there is no photo. */
  form?: DosageForm;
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
        <div className="flex size-full items-center justify-center">
          <DosageArt form={form} className="h-[72%] w-auto" />
        </div>
      )}
    </div>
  );
}
