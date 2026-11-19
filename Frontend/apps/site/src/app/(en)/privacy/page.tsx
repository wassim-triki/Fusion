import { Legal } from "@/site/legal";
import { pageMetadata } from "@/site/metadata";

export const metadata = pageMetadata("en", "privacy");

export default function Privacy() {
  return <Legal lang="en" page="privacy" />;
}
