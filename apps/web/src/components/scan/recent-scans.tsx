import { Badge } from "@medistore/ui/components/badge";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatDateTime } from "@/lib/format";
import type { ScanSummary } from "@/lib/types";

function outcome(scan: ScanSummary): string {
  if (scan.orderNumber) return `Sent with order ${scan.orderNumber}`;
  if (scan.status === "processing") return "Reading now";
  if (scan.status === "failed") return "Couldn't be read";
  return scan.lineCount === 1 ? "1 medicine found" : `${scan.lineCount} medicines found`;
}

export function RecentScans({ scans }: { scans: ScanSummary[] }) {
  if (scans.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="font-semibold text-lg">Recent scans</h2>
      <ul className="divide-y rounded-lg border bg-card">
        {scans.map((scan) => (
          <li key={scan.id}>
            <Link
              href={`/account/prescriptions/scan/${scan.id}`}
              className="flex items-center gap-3 p-4 transition-colors hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{scan.fileName}</span>
                <span className="block text-muted-foreground text-sm">{outcome(scan)}</span>
              </span>
              {scan.status === "failed" ? <Badge variant="secondary">Failed</Badge> : null}
              <span className="text-muted-foreground text-sm max-sm:hidden">
                {formatDateTime(scan.createdAt)}
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
