import type { Metadata } from "next";
import { Legal } from "@/site/legal";
import { pageMetadata } from "@/site/metadata";
import type { Other } from "../layout";

export async function generateMetadata({ params }: { params: Promise<{ lang: Other }> }): Promise<Metadata> {
  return pageMetadata((await params).lang, "privacy");
}

export default async function Privacy({ params }: { params: Promise<{ lang: Other }> }) {
  return <Legal lang={(await params).lang} page="privacy" />;
}
