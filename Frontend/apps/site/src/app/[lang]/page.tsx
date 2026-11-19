import type { Metadata } from "next";
import { Landing } from "@/site/landing";
import { pageMetadata } from "@/site/metadata";
import type { Other } from "./layout";

export async function generateMetadata({ params }: { params: Promise<{ lang: Other }> }): Promise<Metadata> {
  return pageMetadata((await params).lang);
}

export default async function LocalizedHome({ params }: { params: Promise<{ lang: Other }> }) {
  return <Landing lang={(await params).lang} />;
}
