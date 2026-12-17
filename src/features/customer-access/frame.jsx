import Image from "next/image";
import { ShieldCheck } from "lucide-react";
import { cn } from "cn";
import { contact } from "@/features/welcome/links";
import { isFictional } from "@/services/source";
import { CustomerThemeButton } from "./customer-theme";
import styles from "./customer-access.module.css";

/*
 * The page around everything a customer sees. `label` says what this visit
 * allows. The portal adds its menu (`nav`) and the account instead. Help from
 * staff is always offered, with or without an account.
 */
export function CustomerFrame({ label, nav, account, children }) {
  return (
    <div className={cn(styles.frame, nav && styles.withNav)}>
      <header className={styles.bar}>
        <div>
          <div className={styles.brand}>
            <Image
              src="/brand/wadotax-logo.svg"
              alt="WadoTax Services"
              width={62}
              height={59}
              loading="eager"
              unoptimized
            />
            <span>Client Centre</span>
          </div>
          {nav}
          <div className={styles.tools}>
            <CustomerThemeButton />
            {account}
            {label && (
              <span className={styles.label}>
                <ShieldCheck aria-hidden="true" />
                {label}
              </span>
            )}
          </div>
        </div>
      </header>
      <main className={styles.main}>
        {children}
        {!nav && (
          <p className={styles.support}>
            Prefer to talk to someone? Call{" "}
            <a href={contact.phoneHref}>{contact.phone}</a>, or visit{" "}
            <a href={contact.mapHref} target="_blank" rel="noreferrer">
              Suite 300, 2017 Danforth Ave, Toronto
            </a>
            . Our team can do all of this with you.
          </p>
        )}
        {isFictional && (
          <p className={styles.demo}>
            Demo · Fictional data only. Access and uploads are simulated.
          </p>
        )}
      </main>
    </div>
  );
}
