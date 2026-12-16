import "@fontsource-variable/lexend/index.css";
import "./globals.css";
export const metadata = {
  title: "WadoTax | Staff workspace",
  robots: { index: false, follow: false },
};
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
