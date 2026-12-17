import { cn } from "cn";

const initials = (name) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? "")
    .join("")
    .toUpperCase() || "?";

export function StaffAvatar({ name = "", photoUrl, className }) {
  return (
    <span
      data-avatar=""
      aria-hidden="true"
      className={cn(
        "grid size-[38px] shrink-0 place-items-center overflow-hidden rounded-full bg-brand-navy text-[13px] font-medium text-brand-white dark:bg-info-surface dark:text-info",
        className,
      )}
    >
      {photoUrl ? (
        // A picture from memory. There is no address for next/image to resize.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt="" className="size-full object-cover" />
      ) : (
        initials(name)
      )}
    </span>
  );
}
