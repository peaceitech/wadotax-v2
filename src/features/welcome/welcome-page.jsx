"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Languages,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  Upload,
} from "lucide-react";
import { cn } from "cn";
import { GoldenGrid } from "@/components/motion/golden-grid";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/hooks/use-locale";
import { AccessDialog } from "./access-dialog";
import { copy } from "./copy";
import { contact, integrations } from "./links";
import { ProcessGuide } from "./process-guide";
import styles from "./welcome.module.css";

const icon = "size-[18px]";

export function WelcomePage() {
  const [locale, setLocale] = useLocale();
  const [guideMode, setGuideMode] = useState("closed");
  const [step, setStep] = useState(0);
  // The name outlives `open` so the text stays during the closing animation.
  const [dialog, setDialog] = useState({ name: "help", open: false });

  const text = copy[locale];
  const language = `${locale}-CA`;
  const guideOpen = guideMode !== "closed";

  // Dialogs render outside this component, so they need the page language.
  useEffect(() => {
    const page = document.documentElement;
    const previous = page.lang;
    page.lang = language;
    return () => {
      page.lang = previous;
    };
  }, [language]);

  const show = (name) => setDialog({ name, open: true });

  function signIn() {
    if (integrations.signInHref)
      window.location.assign(integrations.signInHref);
    else show("signin");
  }

  function toggleGuide() {
    if (!guideOpen) setStep(0);
    setGuideMode(guideOpen ? "closed" : "pinned");
  }

  return (
    <div className={styles.root} lang={language}>
      <div className={styles.frame}>
        <header>
          <nav className={styles.navigation} aria-label={text.centre}>
            <div className={styles.identity}>
              <Image
                src="/brand/wadotax-logo.svg"
                alt="WadoTax Services"
                width={77}
                height={72}
                loading="eager"
                className={styles.logo}
              />
              <span className={styles.centre}>{text.centre}</span>
            </div>
            <button
              type="button"
              className={cn(styles.navLink, styles.wide)}
              aria-expanded={guideOpen}
              onClick={toggleGuide}
            >
              {text.how}
            </button>
            <button
              type="button"
              className={cn(styles.navLink, styles.wide)}
              onClick={() => show("status")}
            >
              {text.status}
            </button>
            <button
              type="button"
              lang={locale === "en" ? "fr-CA" : "en-CA"}
              aria-label={text.lang}
              className={styles.navLink}
              onClick={() => setLocale(locale === "en" ? "fr" : "en")}
            >
              <Languages aria-hidden="true" className={cn(icon, styles.wide)} />
              {locale === "en" ? "FR" : "EN"}
            </button>
            <Button
              variant="secondary"
              className={styles.login}
              onClick={signIn}
            >
              {text.sign}
              <ArrowUpRight className={icon} />
            </Button>
          </nav>
        </header>

        <main className={styles.hero}>
          <GoldenGrid focusX={0.73} focusY={0.6} focusYNarrow={0.72} />
          <div className={styles.copy}>
            <div className={styles.tag}>{text.tag}</div>
            <h1>
              {text.title[0]}
              <br />
              <span>
                {text.title[1]}
                <svg
                  viewBox="0 0 396 28"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path d="M2 21Q152 -9 336 9Q371 11 394 19Q395 21 390 21Q191 3 8 27Q-1 27 2 21Z" />
                </svg>
              </span>
            </h1>
            <p className={styles.intro}>{text.intro}</p>
            <div className={styles.actions}>
              <Button
                className={cn(styles.action, styles.primary)}
                onClick={() => show("help")}
              >
                {text.talk}
                <ArrowRight className={icon} />
              </Button>
              <Button
                variant="outline"
                className={styles.action}
                onClick={() => show("send")}
              >
                <Upload className={icon} />
                {text.send}
              </Button>
            </div>
            <div className={styles.note}>
              <LockKeyhole aria-hidden="true" />
              {text.note}
            </div>
            <button
              type="button"
              className={cn(styles.navLink, styles.narrow)}
              onClick={() => show("status")}
            >
              {text.status}
              <ArrowRight aria-hidden="true" className={icon} />
            </button>
          </div>
          <ProcessGuide
            text={text}
            mode={guideMode}
            step={step}
            onModeChange={setGuideMode}
            onStepChange={setStep}
          />
        </main>

        <footer className={styles.footer}>
          <a href={contact.phoneHref}>
            <Phone aria-hidden="true" />
            {contact.phone}
          </a>
          <a href={contact.emailHref}>
            <Mail aria-hidden="true" />
            {contact.email}
          </a>
          <a href={contact.mapHref}>
            <MapPin aria-hidden="true" />
            {text.address}
            <ArrowUpRight aria-hidden="true" />
          </a>
        </footer>
      </div>
      <AccessDialog
        name={dialog.name}
        open={dialog.open}
        onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        text={text}
      />
    </div>
  );
}
