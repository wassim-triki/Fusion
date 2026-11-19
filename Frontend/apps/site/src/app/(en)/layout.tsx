import { Html } from "@/site/html";

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <Html lang="en">{children}</Html>;
}
