import { StartPage } from "@/features/start-service/start-page";
import { serviceTypes } from "@/lib/constants";

// ?service=cra_letter chooses a service. ?existing=1 is for returning
// customers only. Names and searches never go in the address.
export default async function Page({ searchParams }) {
  const { service, existing } = await searchParams;
  const known = serviceTypes.includes(service) ? service : "";
  const existingOnly = existing === "1";
  return (
    <StartPage
      key={`${known} ${existingOnly}`}
      service={known}
      existingOnly={existingOnly}
    />
  );
}
