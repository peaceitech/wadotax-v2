import { connection } from "next/server";
import { GuestPage } from "@/features/customer-access/guest-page";

export const metadata = {
  title: "WadoTax | Your link",
  referrer: "no-referrer",
};

// What a guest link opens. The secret follows the #, so it never reaches the
// server with the address.
export default async function Page() {
  await connection();
  return <GuestPage />;
}
