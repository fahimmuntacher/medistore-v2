import { ExternalLink } from "lucide-react";

/** The prescription itself, for checking lines against it. `href` redirects to a signed link. */
export function PrescriptionFile({ href, contentType }: { href: string; contentType: string }) {
  return (
    <figure className="overflow-hidden rounded-lg border bg-muted">
      {contentType === "application/pdf" ? (
        <iframe src={href} title="Prescription" className="h-[32rem] w-full" />
      ) : (
        // biome-ignore lint/performance/noImgElement: a private, short-lived link can't go through the image optimizer
        <img src={href} alt="Your prescription" className="max-h-[70vh] w-full object-contain" />
      )}
      <figcaption className="border-t bg-card p-3 text-sm">
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-primary hover:underline"
        >
          Open full size <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </figcaption>
    </figure>
  );
}
