import { Legal } from "@/site/legal";
import { pageMetadata } from "@/site/metadata";

export const metadata = pageMetadata("en", "terms");

export default function Terms() {
  return <Legal lang="en" page="terms" />;
}
