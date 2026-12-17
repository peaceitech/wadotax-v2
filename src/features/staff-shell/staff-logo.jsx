import Image from "next/image";
import { cn } from "cn";
import styles from "./shell.module.css";

// The approved logo for navy backgrounds. `compact` shows only its symbol.
export function StaffLogo({ compact }) {
  return (
    <span className={cn(styles.logo, compact && styles.symbol)}>
      <Image
        src="/brand/wadotax-logo-footer.svg"
        alt=""
        width={98}
        height={93}
        loading="eager"
      />
    </span>
  );
}
