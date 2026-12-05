import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import "./pagego.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PageGo — Full-Stack Edition · V5.0.0",
  description:
    "PageGo — เครื่องมือรวบรวมและค้นพบเนื้อหาจริงจากแหล่งทั่วโลก อัปเกรดเป็น Full-Stack: ระบบสมาชิกบนฐานข้อมูลจริง เครดิต สิทธิ์ VIP และชำระเงินอัตโนมัติผ่าน EasyDonate",
  manifest: "/manifest.webmanifest",
  applicationName: "PageGo",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "PageGo",
  },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icons/icon.svg" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#5b5fe9",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
        {/* ลงทะเบียน SW เคลียร์ cache เก่าของแอป localStorage รุ่นก่อน */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if('serviceWorker' in navigator){navigator.serviceWorker.register('/sw.js').catch(function(){})}",
          }}
        />
      </body>
    </html>
  );
}
