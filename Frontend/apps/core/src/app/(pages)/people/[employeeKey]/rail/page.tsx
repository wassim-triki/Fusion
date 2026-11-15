"use client";

import { use } from "react";
import PeopleProfileWorkspace from "@/features/people/components/people-profile-workspace";

/** The person page in D-144's other design, to compare with the one built (B-494); removed once one is picked. */
export default function PeopleProfileRailPage({ params }: { params: Promise<{ employeeKey: string }> }) {
  const { employeeKey } = use(params);
  return <PeopleProfileWorkspace employeeKey={employeeKey} design="rail" />;
}
