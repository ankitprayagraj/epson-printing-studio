import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'AcroRIP Web Studio — Epson Connect V2 RIP Software',
  description:
    'Browser-based DTF, DTG, UV, and Transfer RIP Studio powered by the Epson Connect V2 API'
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased select-none bg-[#d8dee6] text-slate-900">
        {children}
      </body>
    </html>
  );
}
