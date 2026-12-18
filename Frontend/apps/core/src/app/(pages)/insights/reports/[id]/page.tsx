import { redirect } from "next/navigation";
import { ReportPage } from "@/features/reports/report-page";

export default async function InsightsReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (id === "new") redirect("/insights/reports/headcount");
  return <ReportPage key={id} reportId={id} />;
}
