import { Landing } from "@/site/landing";
import { pageMetadata } from "@/site/metadata";

export const metadata = pageMetadata("en");

export default function Home() {
  return <Landing lang="en" />;
}
