import { connection } from "next/server";
import { InvitationPage } from "@/features/customer-access/invitation-page";

export const metadata = {
  title: "WadoTax | Your document",
  referrer: "no-referrer",
};

// What a signing invitation opens. As with guest links, the secret follows
// the #, so it never reaches the server with the address.
export default async function Page() {
  await connection();
  return <InvitationPage />;
}
