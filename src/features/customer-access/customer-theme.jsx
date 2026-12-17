"use client";

import { useLayoutEffect } from "react";
import { Moon, Sun } from "lucide-react";
import { InlineScript } from "@/components/shared/inline-script";
import { Button } from "@/components/ui/button";
import {
  CUSTOMER_THEME_KEY,
  useCustomerTheme,
} from "@/hooks/use-customer-theme";

const applyBeforePaint = `try{if(localStorage.getItem("${CUSTOMER_THEME_KEY}")==="dark")document.documentElement.classList.add("dark")}catch{}`;

// Applies the customer's theme while one of their pages is open.
export function CustomerThemeButton() {
  const [theme, setTheme] = useCustomerTheme();
  const dark = theme === "dark";
  useLayoutEffect(() => {
    const { classList } = document.documentElement;
    classList.toggle("dark", dark);
    return () => classList.remove("dark");
  }, [dark]);
  return (
    <>
      <InlineScript html={applyBeforePaint} />
      <Button
        size="icon"
        variant="ghost"
        aria-label={dark ? "Use light theme" : "Use dark theme"}
        onClick={() => setTheme(dark ? "light" : "dark")}
      >
        {dark ? <Sun /> : <Moon />}
      </Button>
    </>
  );
}
