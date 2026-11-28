import { BookOpen, Briefcase, Sparkles, TrendingUp, Users, Video } from "@repo/ds/icons";
import type { TenantModule } from "@/features/tenants/api";

/** Each module's icon, on its tile at opening and in the handover's band. */
export const MODULE_ICONS: Record<TenantModule, typeof Users> = {
  CoreHR: Users,
  Performance: TrendingUp,
  Assistant: Sparkles,
  Learning: BookOpen,
  Recruitment: Briefcase,
  Interview: Video,
};
