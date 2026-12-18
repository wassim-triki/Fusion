import { InsightsFrame } from "@/features/insights/insights-frame";
import { NewReport, ReportsHome } from "@/features/reports/reports-home";

export default function InsightsReportsPage() {
  return (
    <InsightsFrame tab="reports" controls={<NewReport />}>
      <ReportsHome />
    </InsightsFrame>
  );
}
