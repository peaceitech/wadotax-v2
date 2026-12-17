import { Clock3, MessageCircle } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { contact, whatsAppHref } from "@/features/welcome/links";
import styles from "./customer-access.module.css";

// The same words for an expired, revoked, replaced or wrong link.
export function LinkClosed() {
  return (
    <section className={styles.closed}>
      <Clock3 aria-hidden="true" />
      <h1>This link no longer works</h1>
      <p>
        Links stop after a while to protect your information. Ask us for a new
        one. You do not need an account.
      </p>
      <div>
        <a href={contact.phoneHref} className={buttonVariants()}>
          Call {contact.phone}
        </a>
        <a
          href={whatsAppHref("Hello, I need a new link from WadoTax.")}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline" })}
        >
          <MessageCircle data-icon="inline-start" />
          WhatsApp
        </a>
      </div>
    </section>
  );
}
