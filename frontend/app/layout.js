import "./globals.css";
import { PrivacyControls } from "../components/PrivacyControls";

import { AuthProvider } from "../components/auth/AuthProvider";

export const metadata = {
  title: "VaxInfo | Health made transparent",
  description:
    "A calm workspace for responsible vaccine narrative work and trusted public health information.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <PrivacyControls />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
