import { InvoiceEditor } from "@/features/billing/invoice-editor";

export default async function Page({ params }) {
  const { invoiceId } = await params;
  return <InvoiceEditor invoiceId={invoiceId} />;
}
