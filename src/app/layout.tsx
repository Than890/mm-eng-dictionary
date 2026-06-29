import type { Metadata } from 'next';
import { Outfit } from 'next/font/google';
import { GoogleAnalytics } from '@next/third-parties/google';
import './globals.css';

const outfit = Outfit({
  variable: '--font-outfit',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'English-Myanmar Dictionary | Premium Search UI',
  description: 'Search English words and get definitions in Myanmar (Burmese) instantly. Fast, offline-first search using local SQLite or MySQL databases.',
  keywords: ['english-myanmar', 'dictionary', 'burmese dictionary', 'myanmar translation', 'mcfnlp', 'engmyan'],
  authors: [{ name: 'Antigravity AI' }],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${outfit.variable} h-full antialiased dark`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground selection:bg-primary/30 selection:text-white">
        {children}
      </body>
      <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID || "G-KGN842FQS1"} />
    </html>
  );
}
