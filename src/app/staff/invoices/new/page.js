import { InvoiceEditor } from "@/features/billing/invoice-editor";

// "?case=" chooses the case in advance.
export default async function Page({ searchParams }) {
  const engagementId = (await searchParams).case;
  return (
    <InvoiceEditor
      engagementId={typeof engagementId === "string" ? engagementId : null}
    />
  );
}
