import "@fontsource-variable/lexend/index.css";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

export const metadata = {
  title: "WadoTax | Staff workspace",
  robots: { index: false, follow: false },
};

export default function Layout({ children }) {
  return (
    <html lang="en-CA">
      <body>
        <TooltipProvider delay={300}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
