import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { Providers } from "@/components/Providers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TBH",
  description: "Honest messages, anonymous if you want.",
};

// Applies the saved language before the first paint, so Arabic users don't see an LTR flash.
const langScript = `try{var l=localStorage.getItem("tbh.lang")||(navigator.language||"").slice(0,2);if(l==="ar"){document.documentElement.lang="ar";document.documentElement.dir="rtl"}}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" dir="ltr" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: langScript }} />
      </head>
      <body className={`${geistSans.variable} min-h-dvh antialiased`}>
        <Providers>
          <Navbar />
          <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-10">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
