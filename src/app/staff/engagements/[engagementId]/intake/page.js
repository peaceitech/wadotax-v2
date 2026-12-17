import { IntakePage } from "@/features/intake/intake-page";

export default async function Page({ params }) {
  const { engagementId } = await params;
  return <IntakePage engagementId={engagementId} />;
}
