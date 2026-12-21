import "@fontsource-variable/inter";
import "@fontsource/poppins/600.css";
import "./style.css";
export const metadata = { title: "GoBase | Workspace" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
