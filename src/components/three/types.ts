import type { StayProperty, View3DMode } from "@/types/stay";

export type StudioEntry = View3DMode | "pool" | "suite-walk";

export interface Stay3DStudioProps {
  stay: StayProperty;
  initialMode?: StudioEntry;
  /** Compact height for inline dossier embed, or full viewport modal */
  variant?: "inline" | "modal";
  onClose?: () => void;
  className?: string;
  paused?: boolean;
}
