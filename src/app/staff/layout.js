import { connection } from "next/server";
import { StaffShell } from "@/features/staff-shell/staff-shell";

export const metadata = { title: "WadoTax | Staff workspace" };

/*
 * There is no sign-in yet, so anyone can open these pages. They show fictional
 * data only. Developer 1's session check belongs here and on the server.
 */
export default async function StaffLayout({ children }) {
  // Rendered per request, as it must be once there is a session. It also lets
  // the sidebar know the current list on the first paint.
  await connection();
  return <StaffShell>{children}</StaffShell>;
}
