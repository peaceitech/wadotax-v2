import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import { contact } from "@/features/welcome/links";
import { isFictional } from "@/services/source";
import styles from "./customer-access.module.css";

// The page around everything a customer sees. `label` says what this visit
// allows. Help from staff is always offered, with or without an account.
export function CustomerFrame({ label, children }) {
  return (
    <div className={styles.frame}>
      <header className={styles.bar}>
        <div>
          <Image
            src="/brand/wadotax-logo-footer.svg"
            alt="WadoTax Services"
            width={62}
            height={58}
            loading="eager"
          />
          {label && (
            <span>
              <ShieldCheck aria-hidden="true" />
              {label}
            </span>
          )}
        </div>
      </header>
      <main className={styles.main}>
        {children}
        <p className={styles.support}>
          Prefer to talk to someone? Call{" "}
          <a href={contact.phoneHref}>{contact.phone}</a>, or visit{" "}
          <a href={contact.mapHref} target="_blank" rel="noreferrer">
            Suite 300, 2017 Danforth Ave, Toronto
          </a>
          . Our team can do all of this with you.
        </p>
        {isFictional && (
          <p className={styles.demo}>
            Demo · Fictional data only. Access and uploads are simulated.
          </p>
        )}
      </main>
    </div>
  );
}
