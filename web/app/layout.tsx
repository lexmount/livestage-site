import { LANGUAGE_KEY } from "../lib/i18n";
import { startupRecovery } from "../shared/release/startup";
import { BUILT_AT } from "../lib/release.generated";
import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LiveStage",
  icons: {icon:"/brand/livestage.svg"},
  description: "A stage to compare computer-use agents on real-time interactive tasks.",
};

// Resolve the language before listening for asset failures. A reload must
// never cancel a pending language redirect or consume the target's retry.
const startup = `{
  const path = location.pathname;
  const linked = new URLSearchParams(location.search).get("lang");
  let saved = null;
  try { saved = localStorage.getItem("${LANGUAGE_KEY}"); } catch {}
  let target = "";
  if (path === "/" || path === "/versioning") {
    if (linked === "zh" || (linked !== "en" && saved === "zh"))
      target = path === "/" ? "/zh" : "/zh/versioning";
  } else if ((path === "/zh" || path === "/zh/versioning") && linked === "en") {
    target = path.slice(3) || "/";
  }
  if (target) {
    document.documentElement.style.visibility = "hidden";
    location.replace(target + location.search + location.hash);
  } else ${startupRecovery("livestage")}
}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" suppressHydrationWarning>
    <head><script id="startup-recovery" data-build={BUILT_AT} dangerouslySetInnerHTML={{__html: startup}} /></head>
    <body>{children}</body>
  </html>;
}
