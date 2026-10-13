"use client";

import { Button } from "@medistore/ui/components/button";
import { Spinner } from "@medistore/ui/components/spinner";
import { cn } from "@medistore/ui/lib/utils";
import { IMAGE_CONTENT_TYPES, MAX_IMAGE_BYTES } from "@medistore/validators";
import { ArrowLeft, ArrowRight, ImagePlus, X } from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";

export interface UploadedImage {
  key: string;
  url: string;
  alt?: string;
}

const MAX_IMAGES = 8;
type ContentType = (typeof IMAGE_CONTENT_TYPES)[number];

/** Uploads straight to object storage with presigned URLs; the first image is the cover. */
export function ImageUploader({
  value,
  onChange,
}: {
  value: UploadedImage[];
  onChange: (images: UploadedImage[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);

  async function upload(file: File): Promise<UploadedImage | null> {
    if (!IMAGE_CONTENT_TYPES.includes(file.type as ContentType)) {
      toast.error(`${file.name}: use a JPEG, PNG, WebP or AVIF image`);
      return null;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(`${file.name}: images must be 5 MB or smaller`);
      return null;
    }
    const { data, error } = await api.POST("/api/v1/seller/products/images", {
      body: { contentType: file.type as ContentType, size: file.size },
    });
    if (!data) {
      toast.error(apiErrorMessage(error, `${file.name}: upload failed`));
      return null;
    }
    const res = await fetch(data.uploadUrl, { method: "PUT", headers: data.headers, body: file });
    if (!res.ok) {
      toast.error(`${file.name}: upload failed (${res.status})`);
      return null;
    }
    return { key: data.key, url: data.publicUrl };
  }

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_IMAGES - value.length;
    const picked = [...files].slice(0, room);
    if (files.length > room) toast.warning(`Only ${MAX_IMAGES} images per product`);
    setUploading((n) => n + picked.length);
    const results = await Promise.all(
      picked.map(async (file) => {
        try {
          return await upload(file);
        } finally {
          setUploading((n) => n - 1);
        }
      }),
    );
    onChange([...value, ...results.filter((r): r is UploadedImage => r !== null)]);
    if (inputRef.current) inputRef.current.value = "";
  }

  function move(index: number, delta: -1 | 1) {
    const next = [...value];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(index + delta, 0, item);
    onChange(next);
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
        {value.map((image, index) => (
          <div
            key={image.key}
            className={cn(
              "group relative aspect-square overflow-hidden rounded-md border bg-muted",
              index === 0 && "ring-2 ring-primary",
            )}
          >
            <Image
              src={image.url}
              alt={image.alt ?? ""}
              fill
              sizes="150px"
              className="object-contain p-1"
            />
            {index === 0 ? (
              <span className="absolute bottom-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[10px] text-primary-foreground">
                Cover
              </span>
            ) : null}
            <div className="absolute inset-x-1 top-1 flex justify-between opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
              <div className="flex gap-1">
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="size-6"
                  disabled={index === 0}
                  onClick={() => move(index, -1)}
                  aria-label="Move left"
                >
                  <ArrowLeft className="size-3" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="secondary"
                  className="size-6"
                  disabled={index === value.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label="Move right"
                >
                  <ArrowRight className="size-3" />
                </Button>
              </div>
              <Button
                type="button"
                size="icon"
                variant="destructive"
                className="size-6"
                onClick={() => onChange(value.filter((_, i) => i !== index))}
                aria-label="Remove image"
              >
                <X className="size-3" />
              </Button>
            </div>
          </div>
        ))}
        {value.length + uploading < MAX_IMAGES ? (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="flex aspect-square flex-col items-center justify-center gap-1 rounded-md border border-dashed text-muted-foreground text-xs transition-colors hover:border-primary hover:text-primary"
          >
            {uploading > 0 ? <Spinner /> : <ImagePlus className="size-5" aria-hidden />}
            {uploading > 0 ? "Uploading…" : "Add images"}
          </button>
        ) : null}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_CONTENT_TYPES.join(",")}
        multiple
        hidden
        onChange={(e) => void onFiles(e.target.files)}
      />
      <p className="text-muted-foreground text-xs">
        Up to {MAX_IMAGES} images, 5 MB each. The first image is the cover; use the arrows to
        reorder.
      </p>
    </div>
  );
}
