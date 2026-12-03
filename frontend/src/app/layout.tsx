import type { Metadata } from "next";
import { Fraunces, IBM_Plex_Sans_Arabic, Instrument_Sans, Noto_Naskh_Arabic } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Providers } from "@/components/Providers";
import "./globals.css";

// Display (headings): Fraunces + Noto Naskh Arabic. Text: Instrument Sans + IBM Plex Sans Arabic.
const fraunces = Fraunces({ variable: "--font-fraunces", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });
const naskh = Noto_Naskh_Arabic({ variable: "--font-naskh", subsets: ["arabic"], weight: ["500", "700"] });
const instrument = Instrument_Sans({ variable: "--font-instrument", subsets: ["latin"] });
const plexArabic = IBM_Plex_Sans_Arabic({ variable: "--font-plex-arabic", subsets: ["arabic"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  title: "TBH",
  description: "Honest messages, anonymous if you want.",
};

// Applies the saved language and theme before the first paint, so there is no LTR or light-mode flash.
const prePaintScript = `try{var d=document.documentElement,l=localStorage.getItem("tbh.lang")||(navigator.language||"").slice(0,2);if(l==="ar"){d.lang="ar";d.dir="rtl"}var t=localStorage.getItem("tbh.theme");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";d.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: prePaintScript }} />
      </head>
      <body
        className={`${fraunces.variable} ${naskh.variable} ${instrument.variable} ${plexArabic.variable} flex min-h-dvh flex-col antialiased`}
      >
        <Providers>
          <Navbar />
          <main className="flex flex-1 flex-col">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
