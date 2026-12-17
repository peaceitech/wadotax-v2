import { SignaturePage } from "@/features/signatures/signature-page";

export default async function Page({ params }) {
  const { engagementId } = await params;
  return <SignaturePage key={engagementId} engagementId={engagementId} />;
}
