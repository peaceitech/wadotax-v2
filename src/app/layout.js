import "@fontsource-variable/lexend/index.css";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata = {
  title: "WadoTax | Staff workspace",
  robots: { index: false, follow: false },
};

// The staff theme script may add a class to <html> before React starts.
export default function Layout({ children }) {
  return (
    <html lang="en-CA" suppressHydrationWarning>
      <body>
        <TooltipProvider delay={300}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
