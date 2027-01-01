import { cn } from "@medistore/ui/lib/utils";
import type { DosageForm } from "@medistore/validators";

type Kind = "blister" | "capsules" | "bottle" | "tube" | "inhaler" | "vial" | "device" | "carton";

const KIND: Record<DosageForm, Kind> = {
  tablet: "blister",
  capsule: "capsules",
  syrup: "bottle",
  suspension: "bottle",
  solution: "bottle",
  drops: "bottle",
  spray: "bottle",
  cream: "tube",
  ointment: "tube",
  gel: "tube",
  inhaler: "inhaler",
  injection: "vial",
  device: "device",
  powder: "carton",
  sachet: "carton",
  suppository: "carton",
  other: "carton",
};

const TONE: Record<Kind, string> = {
  blister: "text-teal-700 dark:text-teal-300",
  capsules: "text-indigo-700 dark:text-indigo-300",
  bottle: "text-amber-700 dark:text-amber-300",
  tube: "text-rose-700 dark:text-rose-300",
  inhaler: "text-sky-700 dark:text-sky-300",
  vial: "text-violet-700 dark:text-violet-300",
  device: "text-slate-600 dark:text-slate-300",
  carton: "text-emerald-700 dark:text-emerald-300",
};

const COLS = [30, 48, 66];
const ROWS = [24, 42, 60, 78];

/**
 * Stand-in for a product without a photo: a drawing of the form it comes in
 * (a strip, a bottle, a tube), so a listing still says what you would receive.
 */
export function DosageArt({ form, className }: { form?: DosageForm; className?: string }) {
  const kind = form ? KIND[form] : "carton";
  return (
    <svg viewBox="0 0 96 96" fill="none" className={cn(TONE[kind], className)} aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round">
        {SHAPES[kind]}
      </g>
    </svg>
  );
}

const soft = { fill: "currentColor", fillOpacity: 0.12 };
const solid = { fill: "currentColor", fillOpacity: 0.45 };
const paper = { className: "fill-card" };

const SHAPES: Record<Kind, React.ReactNode> = {
  blister: (
    <>
      <rect x="18" y="10" width="60" height="76" rx="5" {...paper} />
      <rect x="18" y="10" width="60" height="76" rx="5" {...soft} />
      {ROWS.flatMap((y) =>
        COLS.map((x) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y - 3} r="6" {...paper} />
            <path d={`M${x - 3} ${y - 3}h6`} />
          </g>
        )),
      )}
    </>
  ),
  capsules: (
    <>
      <rect x="18" y="10" width="60" height="76" rx="5" {...paper} />
      <rect x="18" y="10" width="60" height="76" rx="5" {...soft} />
      {[22, 40, 58, 76].flatMap((y) =>
        [34, 62].map((x) => (
          <g key={`${x}-${y}`}>
            <rect x={x - 10} y={y - 6} width="20" height="10" rx="5" {...paper} />
            <path d={`M${x} ${y - 6}h-5a5 5 0 0 0 0 10h5z`} {...solid} />
          </g>
        )),
      )}
    </>
  ),
  bottle: (
    <>
      <rect x="38" y="8" width="20" height="13" rx="2" {...solid} />
      <path
        d="M41 21h14v6c0 4 11 6 11 15v40a6 6 0 0 1-6 6H36a6 6 0 0 1-6-6V42c0-9 11-11 11-15z"
        {...soft}
      />
      <rect x="30" y="48" width="36" height="26" {...paper} />
      <path d="M36 56h18M36 62h24M36 68h12" />
    </>
  ),
  tube: (
    <>
      <path d="M28 10h40l-5 62H33z" {...paper} />
      <path d="M28 10h40l-5 62H33z" {...soft} />
      <path d="M28 10h40l-.6 7H28.6z" {...solid} />
      <path d="M31.5 52h33" />
      <path d="M40 30h16M42 36h12" />
      <path d="M37 72h22v12a3 3 0 0 1-3 3H40a3 3 0 0 1-3-3z" {...solid} />
    </>
  ),
  inhaler: (
    <>
      <rect x="35" y="8" width="22" height="30" rx="4" {...paper} />
      <path d="M35 18h22" />
      <path d="M31 30h30v36h13a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H41a10 10 0 0 1-10-10z" {...paper} />
      <path d="M31 30h30v36h13a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H41a10 10 0 0 1-10-10z" {...soft} />
      <path d="M70 66v19" />
      <path d="M38 42h16M38 48h10" />
    </>
  ),
  vial: (
    <>
      <rect x="36" y="12" width="24" height="10" rx="2" {...solid} />
      <path
        d="M40 22h16v7c0 3 8 5 8 11v42a4 4 0 0 1-4 4H36a4 4 0 0 1-4-4V40c0-6 8-8 8-11z"
        {...soft}
      />
      <rect x="32" y="48" width="32" height="24" {...paper} />
      <path d="M38 56h20M38 63h12" />
    </>
  ),
  // Masks, monitors and thermometers share this form, so it stays a plain supplies case.
  device: (
    <>
      <path d="M36 28v-7a5 5 0 0 1 5-5h14a5 5 0 0 1 5 5v7" />
      <rect x="14" y="28" width="68" height="50" rx="6" {...paper} />
      <rect x="14" y="28" width="68" height="50" rx="6" {...soft} />
      <path d="M26 28v50M70 28v50" />
      <path d="M44 41h8v8h8v8h-8v8h-8v-8h-8v-8h8z" {...solid} />
    </>
  ),
  carton: (
    <>
      <path d="M16 30 26 18h54v50L70 80H16z" {...paper} />
      <path d="M16 30 26 18h54L70 30zM70 30l10-12v50L70 80z" {...solid} />
      <rect x="16" y="30" width="54" height="50" {...soft} />
      <path d="M16 66h54" />
      <path d="M24 42h26M24 49h16" />
    </>
  ),
};
