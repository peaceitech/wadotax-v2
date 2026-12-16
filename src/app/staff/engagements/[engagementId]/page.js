import { EngagementPage } from "@/features/engagements/engagement-page";

export default async function Page({ params }) {
  const { engagementId } = await params;
  return <EngagementPage engagementId={engagementId} />;
}
