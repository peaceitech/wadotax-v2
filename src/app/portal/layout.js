import { connection } from "next/server";
import { PortalProvider } from "@/features/customer-access/portal-context";

export const metadata = { title: "WadoTax | Customer portal" };

/*
 * The pages of a registered customer. There is no sign-in yet, so they offer
 * other ways to reach us. Developer 1's session check belongs here and on the
 * server. /dev/customer shows the portal with a sample session.
 */
export default async function PortalLayout({ children }) {
  await connection();
  return <PortalProvider>{children}</PortalProvider>;
}
