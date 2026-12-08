import { BarChart3, BookOpen, BrainCircuit, Briefcase, Video, type IconComponent } from "../icons";

/** The Fusion sidebar's icon for each module of the shared registry, by module key. */
export const FUSION_MODULE_ICONS: Record<string, IconComponent> = {
  core: BrainCircuit,
  performance: BarChart3,
  learning: BookOpen,
  recruitment: Briefcase,
  interview: Video,
};
