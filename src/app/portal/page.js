import { connection } from "next/server";
import { PortalPage } from "@/features/customer-access/portal-page";

export const metadata = { title: "WadoTax | Customer portal" };

/*
 * The home of a registered customer. There is no sign-in yet, so this page
 * offers other ways to reach us. Developer 1's session check belongs here and
 * on the server. /dev/customer shows the portal with a sample session.
 */
export default async function Page() {
  await connection();
  return <PortalPage />;
}
