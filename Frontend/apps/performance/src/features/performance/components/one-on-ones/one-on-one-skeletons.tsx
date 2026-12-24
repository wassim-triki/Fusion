import { useTranslations } from "next-intl";
import { Skeleton } from "@repo/ds/components/ui/skeleton";
import { PageContainer, PageHeader } from "@repo/ds/shell";
import { PeopleRowsSkeleton } from "@/shell/workspace-skeletons";

/** The next 1:1 to have (who, when, its goal beside), then the others in columns. */
export function OneOnOnesSkeleton() {
  const t = useTranslations("oneOnOnes.OneOnOnesSkeleton");
  const tw = useTranslations("oneOnOnes.Workspace");
  return (
    <PageContainer width="wide">
      <PageHeader className="mb-4" title={tw("n11s")} />
      <div role="status" aria-label={t("loadingYour11s")} className="mt-6 grid gap-5">
        <div className="grid gap-6 rounded-surface bg-card p-surface lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-8">
          <div className="grid content-start gap-4 lg:py-2">
            <Skeleton className="size-14 rounded-full" />
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-44" />
            <Skeleton className="mt-8 h-11 w-28" />
          </div>
          <Skeleton className="min-h-60 rounded-inset bg-inlay" />
        </div>
        <div className="rounded-surface bg-card p-surface">
          <Skeleton className="mb-4 h-5 w-32" />
          <div className="grid gap-4 lg:grid-cols-3">
            {[0, 1, 2].map((week) => (
              <div key={week} className="grid gap-4 rounded-inset bg-inlay p-5">
                <Skeleton className="h-3.5 w-20 bg-foreground/10" />
                {[0, 1, 2].map((row) => (
                  <div key={row} className="flex items-center gap-3">
                    <Skeleton className="size-8 rounded-full bg-foreground/10" />
                    <Skeleton className="h-4 w-28 bg-foreground/10" />
                    <Skeleton className="ms-auto h-4 w-16 bg-foreground/10" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

/** One 1:1: the two people, the agenda, then the last ones beside the person's goals. */
export function SeriesSkeleton() {
  const t = useTranslations("oneOnOnes.SeriesSkeleton");
  return (
    <PageContainer width="wide">
      <div role="status" aria-label={t("loadingThis11")} className="grid gap-5">
        <div className="flex items-center gap-4 pt-2">
          <div className="flex -space-x-4">
            {[0, 1].map((face) => <Skeleton key={face} className="size-14 rounded-full ring-2 ring-background" />)}
          </div>
          <div className="grid gap-2">
            <Skeleton className="h-7 w-52" />
            <Skeleton className="h-4 w-72" />
          </div>
          <Skeleton className="ms-auto h-9 w-20" />
        </div>
        <div className="grid gap-5 rounded-surface bg-card p-surface">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-5 w-56" />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
            <Skeleton className="h-52 rounded-inset bg-inlay" />
            <Skeleton className="h-52 rounded-inset bg-inlay" />
          </div>
        </div>
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="rounded-surface bg-card p-surface">
            <Skeleton className="mb-2 h-5 w-40" />
            <PeopleRowsSkeleton rows={3} />
          </div>
          <div className="grid gap-6 rounded-surface bg-card p-surface">
            <Skeleton className="h-5 w-40" />
            {[0, 1].map((goal) => (
              <div key={goal} className="grid gap-2.5">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-1.5 rounded-full" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
