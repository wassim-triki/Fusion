import type { Metadata } from "next";
import { FusionLockup } from "@repo/ds/brand";
import { fontVariables } from "@/site/fonts";
import "./site.css";

export const metadata: Metadata = { title: "Page not found · Fusion HR" };

/** Any address the site doesn't have, in the three languages since the visitor's isn't known. */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={fontVariables}>
      <body>
        <main className="lost">
          <FusionLockup tone="ink" className="logo" />
          <h1>This page doesn&rsquo;t exist.</h1>
          <a className="btn" href="/">
            Go to Fusion&rsquo;s home
          </a>
          <p>
            <a href="/fr" lang="fr">
              Cette page n&rsquo;existe pas. Aller à l&rsquo;accueil
            </a>
            <a href="/ar" lang="ar" dir="rtl">
              هذه الصفحة غير موجودة. الانتقال إلى الصفحة الرئيسية
            </a>
          </p>
        </main>
      </body>
    </html>
  );
}
