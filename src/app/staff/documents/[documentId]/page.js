import { ReviewPage } from "@/features/documents/review-page";

export default async function Page({ params }) {
  const { documentId } = await params;
  return <ReviewPage documentId={documentId} />;
}
