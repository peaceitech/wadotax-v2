import { TicketPage } from "@/features/tickets/ticket-page";

export default async function Page({ params }) {
  const { ticketId } = await params;
  return <TicketPage ticketId={ticketId} />;
}
