import { redirect } from "next/navigation";
import { feedbackRequestHref } from "@/lib/performance-routes";

/** A request is never a page of its own: older links open it in its panel over Feedback. */
export default async function FeedbackRequestRoute({ params }: { params: Promise<{ requestId: string }> }) {
  const { requestId } = await params;
  redirect(feedbackRequestHref(requestId));
}
