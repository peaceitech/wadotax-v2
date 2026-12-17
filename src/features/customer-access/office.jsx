import { MapPin, Phone } from "lucide-react";
import { contact } from "@/features/welcome/links";
import styles from "./customer-access.module.css";

// How to reach the office, with or without an account.
export const Office = () => (
  <ul className={styles.office}>
    <li>
      <MapPin aria-hidden="true" />
      <a href={contact.mapHref} target="_blank" rel="noreferrer">
        Suite 300, 2017 Danforth Ave, Toronto
      </a>
    </li>
    <li>
      <Phone aria-hidden="true" />
      <a href={contact.phoneHref}>{contact.phone}</a>
    </li>
  </ul>
);
