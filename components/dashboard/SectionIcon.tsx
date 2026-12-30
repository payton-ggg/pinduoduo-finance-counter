"use client";

import {
  Footprints,
  Wind,
  Shirt,
  Layers,
  Columns2,
  Watch,
  CircleHelp,
} from "lucide-react";
import type { ProductSectionKey } from "@/lib/sections";

const ICON_MAP: Record<ProductSectionKey, typeof Shirt> = {
  shoes: Footprints,
  outerwear: Wind,
  tshirts: Shirt,
  sweaters: Layers,
  pants: Columns2,
  accessories: Watch,
};

export function SectionIcon({
  section,
  className = "size-3.5",
  style,
}: {
  section: ProductSectionKey | null | undefined;
  className?: string;
  style?: React.CSSProperties;
}) {
  const Icon = section && ICON_MAP[section] ? ICON_MAP[section] : CircleHelp;
  return <Icon className={className} style={style} />;
}
