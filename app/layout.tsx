import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { description: 'A quieter way to plan your life.' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
