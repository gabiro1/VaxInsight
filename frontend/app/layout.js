import "./globals.css";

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
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
