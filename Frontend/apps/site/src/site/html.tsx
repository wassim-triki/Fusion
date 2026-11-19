import { dirOf, type Lang } from "@/content";
import { fontVariables } from "./fonts";
import "../app/site.css";

export function Html({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return (
    <html lang={lang} dir={dirOf(lang)} className={fontVariables}>
      <body>{children}</body>
    </html>
  );
}
