"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { canManageWorkforceAccess, useAuth } from "@repo/auth";
import { InviteBoard, InviteBoardSkeleton, InviteSend, InvitesSent, useInvite } from "@repo/auth/invite";
import { Button, Skeleton } from "@repo/ds";
import { PageContainer, PageHeader } from "@repo/ds/shell";

const FRAME = "mx-auto w-full max-w-[56rem] rounded-surface bg-card p-surface";

/** The page before it's read (B-606). */
export function InviteSkeleton() {
  return (
    <PageContainer width="wide" className="pb-12">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Skeleton className="h-9 w-64" />
        <div className="flex gap-2"><Skeleton className="h-10 w-20 rounded-control" /><Skeleton className="h-11 w-52 rounded-control" /></div>
      </div>
      <div className={FRAME}><InviteBoardSkeleton /></div>
    </PageContainer>
  );
}

/** Invite your people, any day after the setup (D-134): the setup's own invite (B-780) on a page of its own. Sending lands on People, filtered to Invited. */
export default function InvitePeople() {
  const t = useTranslations("people.invite");
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const canInvite = canManageWorkforceAccess(user);
  const invite = useInvite();

  // Someone who can't invite never sees the page; People hides the way in.
  useEffect(() => {
    if (!isLoading && !canInvite) router.replace("/people");
  }, [isLoading, canInvite, router]);
  if (isLoading || !canInvite) return null;

  return (
    <PageContainer width="wide" className="pb-12">
      <PageHeader
        title={t("title")}
        actions={
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost"><Link href="/people">{t("cancel")}</Link></Button>
            <InviteSend invite={invite} />
          </div>
        }
      />
      <div className={FRAME}><InviteBoard invite={invite} /></div>
      <InvitesSent moment={invite.moment} without={invite.groups.noEmail}
        onSetup={() => window.location.assign("/")}
        onSeeInvited={() => router.push(invite.moment?.plannedFor ? "/people" : "/people?layout=cards&fusion=invited")} />
    </PageContainer>
  );
}
