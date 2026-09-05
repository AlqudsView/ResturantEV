import type { Metadata } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "غماس بلدي | نبض الفريق",
    template: "%s | غماس بلدي"
  },
  description: "منصة غماس بلدي لتطوير أداء الفريق ورفع جودة التشغيل والخدمة."
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-scroll-behavior="smooth">
      <body className="antialiased">
        {children}
        <SpeedInsights />
      </body>
    </html>
  );
}
