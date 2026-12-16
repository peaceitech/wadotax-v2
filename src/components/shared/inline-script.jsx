"use client";

/*
 * Runs a script while the browser reads the page, before anything is painted.
 * See "preventing flash before hydration" in the Next.js documentation. React
 * never runs it again, so the component that uses it must also do the work
 * after a navigation inside the app.
 */
export function InlineScript({ html }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
