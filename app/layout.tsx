import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = { description: 'A quieter way to plan your life.' };

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#171513' }, { color: '#eee8db' }],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
