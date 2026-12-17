import { PreparationPage } from "@/features/preparation/preparation-page";

export default async function Page({ params }) {
  const { engagementId } = await params;
  return <PreparationPage engagementId={engagementId} />;
}
