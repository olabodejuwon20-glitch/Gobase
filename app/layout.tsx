import "@fontsource-variable/inter";
import "@fontsource/poppins/600.css";
import "./style.css";
import { siteUrl } from "./site-info";
export const metadata = {
  metadataBase: new URL(siteUrl),
  title: "GoBase | Manage your websites in one workspace",
  description:
    "Connect your existing website to GoBase. Publish content, review enquiries, manage products and give each client a dashboard for their site.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
