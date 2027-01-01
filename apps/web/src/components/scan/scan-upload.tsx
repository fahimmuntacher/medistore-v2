"use client";

import { Spinner } from "@medistore/ui/components/spinner";
import { cn } from "@medistore/ui/lib/utils";
import { PRESCRIPTION_CONTENT_TYPES, type PrescriptionContentType } from "@medistore/validators";
import { useMutation } from "@tanstack/react-query";
import { ImageUp } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { api, apiErrorMessage } from "@/lib/api";
import { prescriptionFileProblem, putFile } from "@/lib/prescription-file";

// Made-up prescriptions (apps/ai/scripts/make_samples.py draws them).
const SAMPLES = [
  { file: "fever-and-cold.png", label: "Fever and cold" },
  { file: "blood-pressure.png", label: "Blood pressure" },
  { file: "infection.png", label: "Infection" },
];

async function startScan(file: File): Promise<string> {
  const problem = prescriptionFileProblem(file);
  if (problem) throw new Error(problem);
  const presign = await api.POST("/api/v1/prescription-scans/upload-url", {
    body: { contentType: file.type as PrescriptionContentType, size: file.size },
  });
  if (!presign.data) throw new Error(apiErrorMessage(presign.error, "Upload failed"));
  await putFile(presign.data, file);
  const scan = await api.POST("/api/v1/prescription-scans", {
    body: { key: presign.data.key, fileName: file.name },
  });
  if (!scan.data) throw new Error(apiErrorMessage(scan.error, "Upload failed"));
  return scan.data.id;
}

async function sampleFile(name: string): Promise<File> {
  const response = await fetch(`/samples/prescriptions/${name}`);
  if (!response.ok) throw new Error("Could not load the sample");
  return new File([await response.blob()], name, { type: "image/png" });
}

export function ScanUpload() {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const scan = useMutation({
    mutationFn: async (source: File | string) =>
      startScan(typeof source === "string" ? await sampleFile(source) : source),
    onSuccess: (id) => router.push(`/account/prescriptions/scan/${id}`),
    onError: (error) => toast.error(error.message),
  });
  // Stay busy after success too, until the results page replaces this one.
  const busy = scan.isPending || scan.isSuccess;

  return (
    <div className="space-y-8">
      <label
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer.files[0];
          if (file && !busy) scan.mutate(file);
        }}
        className={cn(
          "flex cursor-pointer flex-col items-center gap-3 rounded-lg border-2 border-dashed bg-card px-6 py-14 text-center transition-colors focus-within:border-primary hover:border-primary",
          dragging && "border-primary bg-accent",
          busy && "pointer-events-none opacity-70",
        )}
      >
        <input
          type="file"
          accept={PRESCRIPTION_CONTENT_TYPES.join(",")}
          className="sr-only"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) scan.mutate(file);
          }}
        />
        {busy ? (
          <Spinner className="size-8 text-primary" />
        ) : (
          <ImageUp className="size-8 text-primary" aria-hidden />
        )}
        <span className="font-semibold text-lg">
          {busy ? "Uploading your prescription" : "Choose a photo or drop it here"}
        </span>
        <span className="text-muted-foreground text-sm">
          JPEG, PNG, WebP or PDF, up to 10 MB. Only you and our pharmacists can see it.
        </span>
      </label>

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Or try a made-up sample</h2>
          <p className="text-muted-foreground text-sm">
            This demo reads these three samples. It doesn't read other photos yet.
          </p>
        </div>
        <ul className="grid grid-cols-3 gap-3 sm:gap-4">
          {SAMPLES.map(({ file, label }) => (
            <li key={file}>
              <button
                type="button"
                disabled={busy}
                onClick={() => scan.mutate(file)}
                className="w-full overflow-hidden rounded-lg border bg-card text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-60"
              >
                <Image
                  src={`/samples/prescriptions/${file}`}
                  alt=""
                  width={1000}
                  height={1250}
                  sizes="(min-width: 768px) 16rem, 33vw"
                  className="aspect-4/3 w-full border-b object-cover object-[0_45%]"
                />
                <span className="block p-3 font-medium text-sm">{label}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
