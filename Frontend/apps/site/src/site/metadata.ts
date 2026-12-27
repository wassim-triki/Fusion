import type { Metadata } from "next";
import { LANGS, contentFor, pathFor, type Lang, type Page } from "@/content";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3008";

export function pageMetadata(lang: Lang, page: Page = ""): Metadata {
  const c = contentFor(lang);
  const title = page ? `${c[page].title} · Fusion HR` : c.meta.title;
  return {
    metadataBase: new URL(SITE_URL),
    title,
    description: c.meta.description,
    alternates: {
      canonical: pathFor(lang, page),
      languages: Object.fromEntries(LANGS.map((l) => [l, pathFor(l, page)])),
    },
    openGraph: {
      title,
      description: c.meta.description,
      locale: lang,
      type: "website",
      siteName: "Fusion HR",
      images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: "Fusion HR" }],
    },
  };
}
