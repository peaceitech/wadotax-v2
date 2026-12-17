import { CustomerPage } from "@/features/customer-360/customer-page";

export default async function Page({ params }) {
  const { customerId } = await params;
  return <CustomerPage customerId={customerId} />;
}
