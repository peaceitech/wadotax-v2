import {
  ArrowUpRight,
  CalendarDays,
  LockKeyhole,
  MapPin,
  MessageCircle,
  Phone,
  X,
} from "lucide-react";
import { cn } from "cn";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { contact, integrations, whatsAppHref } from "./links";
import styles from "./welcome.module.css";

// Interim content for each route until the real services are connected.
function getPanel(name, text) {
  const call = { icon: Phone, label: text.phone, href: contact.phoneHref };
  const chat = (label, message) => ({
    icon: MessageCircle,
    label,
    href: whatsAppHref(message),
  });

  if (name === "send")
    return {
      title: text.send,
      body: text.uploadText,
      options: [chat(text.request, text.fileMsg), call],
    };
  if (name === "status")
    return {
      title: text.status,
      body: text.statusText,
      options: [chat(text.askStatus, text.statusMsg), call],
    };
  if (name === "signin")
    return {
      title: text.sign,
      body: text.signinText,
      options: [call, chat(text.chat, text.chatMsg)],
    };
  return {
    title: text.talk,
    body: text.helpText,
    options: [
      call,
      chat(text.chat, text.chatMsg),
      integrations.bookingHref && {
        icon: CalendarDays,
        label: text.book,
        href: integrations.bookingHref,
      },
      {
        icon: MapPin,
        label: `${text.visit} · ${text.location}`,
        href: contact.mapHref,
      },
    ].filter(Boolean),
  };
}

export function AccessDialog({ name, open, onOpenChange, text }) {
  const { title, body, options } = getPanel(name, text);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 rounded-3xl p-5 pb-6 sm:max-w-[470px] sm:px-7 sm:pt-[18px] sm:pb-7"
      >
        <div className="flex items-center justify-between">
          <span className={styles.tag}>{text.centre}</span>
          <DialogClose
            render={
              <Button variant="ghost" size="icon" aria-label={text.dismiss} />
            }
          >
            <X />
          </DialogClose>
        </div>
        <DialogTitle className="mt-3.5 text-[1.625rem] tracking-[-0.04em]">
          {title}
        </DialogTitle>
        <DialogDescription className="mt-2 text-[0.9375rem] leading-relaxed">
          {body}
        </DialogDescription>
        <ul className="mt-5 space-y-2.5">
          {options.map(({ icon: Icon, label, href }) => (
            <li key={label}>
              <a
                href={href}
                className={cn(
                  buttonVariants({ variant: "outline" }),
                  "h-auto min-h-13 w-full justify-start gap-3.5 px-4 py-3 text-left whitespace-normal pointer-coarse:h-auto",
                )}
              >
                <Icon aria-hidden="true" className="size-[18px]" />
                <span className="flex-1">{label}</span>
                <ArrowUpRight aria-hidden="true" className="size-[18px]" />
              </a>
            </li>
          ))}
        </ul>
        <p className="mt-5 flex items-start gap-2 text-[0.8125rem] text-muted-foreground">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {text.private}
        </p>
      </DialogContent>
    </Dialog>
  );
}
