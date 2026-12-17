import { notFound } from "next/navigation";
import { CustomerDemo } from "./customer-demo";

export const metadata = { title: "WadoTax | Customer preview" };

// Fictional customers who use the portal. Selam is staff-assisted, so the
// portal stays closed until staff change the access on the case.
const customers = [
  ["cus_1039", "Tesfaye Logistics Ltd."],
  ["cus_1035", "Aman Girma"],
  ["cus_1028", "Meron Assefa"],
  ["cus_1023", "Fatima Ali"],
  ["cus_1042", "Selam Bekele"],
];

// For developers: the portal and guest links without a sign-in. Not in
// production builds.
export default async function Page({ searchParams }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { view, customer } = await searchParams;
  return (
    <CustomerDemo
      view={["upload", "status", "expired"].includes(view) ? view : "portal"}
      customerId={
        customers.find(([id]) => id === customer)?.[0] ?? customers[0][0]
      }
      customers={customers}
    />
  );
}
