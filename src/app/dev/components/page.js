import { notFound } from "next/navigation";
import { Showcase } from "./showcase";

export const metadata = { title: "WadoTax | Component showcase" };

// Design review page for developers. It does not exist in production builds.
export default function ComponentShowcasePage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Showcase />;
}
