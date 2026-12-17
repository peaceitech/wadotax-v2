import { FolderPage } from "@/features/documents/folder-page";

export default async function Page({ params }) {
  const { engagementId } = await params;
  return <FolderPage engagementId={engagementId} />;
}
