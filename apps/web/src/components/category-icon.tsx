import {
  AirVent,
  Baby,
  Bone,
  Droplet,
  Flame,
  HeartPulse,
  type LucideIcon,
  Pill,
  ShieldPlus,
  Soup,
  Sparkles,
  Stethoscope,
  Thermometer,
  Wind,
} from "lucide-react";

// Categories store a lucide icon name; map the ones we use to components
// (importing all of lucide would bloat the bundle).
const ICONS: Record<string, LucideIcon> = {
  "air-vent": AirVent,
  baby: Baby,
  bone: Bone,
  droplet: Droplet,
  flame: Flame,
  "heart-pulse": HeartPulse,
  pill: Pill,
  "shield-plus": ShieldPlus,
  soup: Soup,
  sparkles: Sparkles,
  stethoscope: Stethoscope,
  thermometer: Thermometer,
  wind: Wind,
};

export const CATEGORY_ICON_NAMES = Object.keys(ICONS);

export function CategoryIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Pill;
  return <Icon className={className} aria-hidden />;
}
