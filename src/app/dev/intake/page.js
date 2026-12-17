import { notFound } from "next/navigation";
import { CustomerPreview } from "./customer-preview";

export const metadata = { title: "WadoTax | Customer intake preview" };

// For developers: the shared intake as customers would see it. Real guest
// links and the portal do not exist yet. Not in production builds.
export default async function CustomerIntakePage({ searchParams }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { view } = await searchParams;
  return (
    <CustomerPreview
      view={
        ["portal", "upload", "portal-upload"].includes(view) ? view : "guest"
      }
    />
  );
}
