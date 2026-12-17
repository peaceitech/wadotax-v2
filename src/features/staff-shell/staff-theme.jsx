"use client";

import { useLayoutEffect } from "react";
import { InlineScript } from "@/components/shared/inline-script";
import { usePreferences } from "@/hooks/use-preferences";
import { PREFERENCES_KEY } from "@/lib/preferences";

const applyBeforePaint = `try{if(JSON.parse(localStorage.getItem("${PREFERENCES_KEY}")).theme==="dark")document.documentElement.classList.add("dark")}catch{}`;

// Dark mode belongs to the staff workspace. Leaving it restores the light
// theme, which is the only one the customer pages have.
export function StaffTheme() {
  const [{ theme }] = usePreferences();
  useLayoutEffect(() => {
    const { classList } = document.documentElement;
    classList.toggle("dark", theme === "dark");
    return () => classList.remove("dark");
  }, [theme]);
  return <InlineScript html={applyBeforePaint} />;
}
