import { notFound } from "next/navigation";
import { PortalPage } from "@/features/customer-access/portal-page";

const sections = ["actions", "documents", "services", "more"];
// These show one record, which the address names. Questions also have a list.
const records = ["intake", "sign", "questions"];

// The record in the address is only a request. The server answers for the
// customer's own records and no others.
export default async function Page({ params, searchParams }) {
  const { section } = await params;
  const { case: caseId } = await searchParams;
  const named = records.includes(section) && typeof caseId === "string";
  if (!named && ![...sections, "questions"].includes(section)) notFound();
  return <PortalPage section={section} caseId={named ? caseId : undefined} />;
}
