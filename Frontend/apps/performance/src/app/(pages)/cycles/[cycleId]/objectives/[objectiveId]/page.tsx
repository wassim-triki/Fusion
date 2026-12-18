import { RecordLanding } from "@/features/performance/components/objective-record/record-landing";

export default async function ObjectiveLanding({ params }: { params: Promise<{ cycleId: string; objectiveId: string }> }) {
  return <RecordLanding reference={await params} />;
}
