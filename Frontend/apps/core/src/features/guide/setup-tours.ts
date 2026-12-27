"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { SETUP_STEP_TOUR, type Tour } from "@repo/auth";
import { INVITE_SPOTS } from "@repo/auth/invite";

/** Where the setup guide's tours point in Core HR; the screens carry these as `data-tour`. */
export const SETUP_SPOTS = {
  brandLogo: "brand.logo",
  brandColor: "brand.color",
  brandSave: "brand.save",
  orgChart: "organization.chart",
  orgViews: "organization.views",
  orgAdd: "organization.add",
  inviteWho: INVITE_SPOTS.who,
  inviteWhen: INVITE_SPOTS.when,
  inviteSend: INVITE_SPOTS.send,
  rolesAdmins: "roles.administrators",
  rolesRole: "roles.role",
  rolesNew: "roles.new",
} as const;

/**
 * The setup guide's tours in Core HR (B-514): each step of the administrator's guide opens its screen with
 * `?tour=<id>` and the tour takes over there. Brand waits on the real thing (a logo, a colour, the save); the others
 * point the way, three stops each.
 */
export function useSetupTours(): Tour[] {
  const t = useTranslations("frame.tours");
  return useMemo(
    () => [
      {
        id: SETUP_STEP_TOUR.company,
        from: t("brand.from"),
        finished: t("brand.finished"),
        path: /^\/core\/settings\/brand\/?$/,
        steps: [
          {
            anchor: SETUP_SPOTS.brandLogo,
            title: t("brand.logoTitle"),
            body: t("brand.logoBody"),
            wait: t("brand.logoWait"),
            did: { title: t("brand.logoDone"), note: t("brand.logoNote") },
          },
          {
            anchor: SETUP_SPOTS.brandColor,
            title: t("brand.colorTitle"),
            body: t("brand.colorBody"),
            wait: t("brand.colorWait"),
            did: { title: t("brand.colorDone"), note: t("brand.colorNote") },
          },
          {
            anchor: SETUP_SPOTS.brandSave,
            title: t("brand.saveTitle"),
            body: t("brand.saveBody"),
            wait: t("brand.saveWait"),
            did: { title: t("brand.saved"), note: t("brand.savedNote") },
          },
        ],
      },
      {
        id: SETUP_STEP_TOUR.organization,
        from: t("organization.from"),
        finished: t("organization.finished"),
        path: /^\/core\/organization\/?$/,
        steps: [
          {
            anchor: SETUP_SPOTS.orgChart,
            title: t("organization.chartTitle"),
            body: t("organization.chartBody"),
          },
          {
            anchor: SETUP_SPOTS.orgViews,
            title: t("organization.viewsTitle"),
            body: t("organization.viewsBody"),
          },
          {
            anchor: SETUP_SPOTS.orgAdd,
            title: t("organization.addTitle"),
            body: t("organization.addBody"),
          },
        ],
      },
      {
        id: SETUP_STEP_TOUR.invite,
        from: t("invite.from"),
        finished: t("invite.finished"),
        path: /^\/core\/people\/invite\/?$/,
        steps: [
          {
            anchor: SETUP_SPOTS.inviteWho,
            title: t("invite.whoTitle"),
            body: t("invite.whoBody"),
          },
          {
            anchor: SETUP_SPOTS.inviteWhen,
            title: t("invite.whenTitle"),
            body: t("invite.whenBody"),
          },
          {
            anchor: SETUP_SPOTS.inviteSend,
            title: t("invite.sendTitle"),
            body: t("invite.sendBody"),
            wait: t("invite.sendWait"),
            did: { title: t("invite.sent"), note: t("invite.sentNote") },
          },
        ],
      },
      {
        id: SETUP_STEP_TOUR.roles,
        from: t("roles.from"),
        finished: t("roles.finished"),
        path: /^\/core\/settings\/roles\/?$/,
        steps: [
          {
            anchor: SETUP_SPOTS.rolesAdmins,
            title: t("roles.adminsTitle"),
            body: t("roles.adminsBody"),
          },
          {
            anchor: SETUP_SPOTS.rolesRole,
            title: t("roles.roleTitle"),
            body: t("roles.roleBody"),
          },
          {
            anchor: SETUP_SPOTS.rolesNew,
            title: t("roles.newTitle"),
            body: t("roles.newBody"),
          },
        ],
      },
    ],
    [t]
  );
}
