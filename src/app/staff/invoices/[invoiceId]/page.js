import { InvoicePage } from "@/features/billing/invoice-page";

export default async function Page({ params }) {
  const { invoiceId } = await params;
  return <InvoicePage invoiceId={invoiceId} />;
}
