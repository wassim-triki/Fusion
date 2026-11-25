import { CompanyPage } from "@/features/company/company-page";

export default async function CompanyRoute({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  return <CompanyPage tenantId={tenantId} />;
}
