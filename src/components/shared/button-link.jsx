import Link from "next/link";
import { cn } from "cn";
import { buttonVariants } from "@/components/ui/button";

// Looks like a button and opens another page. Button itself would announce a
// link as a button.
export function ButtonLink({ variant, size, className, ...props }) {
  return (
    <Link
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}
