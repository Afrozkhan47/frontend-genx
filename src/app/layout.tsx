import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ops Event Log & Live AI Summary",
  description: "Operations event stream and isolated AI incident analysis workspace",
};

/**
 * Root App Router server layout defining document language, base styles, and page skip navigation.
 *
 * @param props.children - Nested route content.
 * @returns Root HTML shell.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#workspace-main" className="skipLink visuallyHidden">
          Skip to event workspace
        </a>
        {children}
      </body>
    </html>
  );
}
