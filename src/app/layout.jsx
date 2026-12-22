import "@fontsource-variable/inter";
import "../styles/dashboard.css";
export const metadata = { title: "FinPilot · Local finance workspace" };
export default function Layout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
