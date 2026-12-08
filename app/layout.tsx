import type { Metadata } from 'next';
import { Space_Grotesk, Plus_Jakarta_Sans, Space_Mono } from 'next/font/google';
import './globals.css';

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-space-grotesk',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
});

const spaceMono = Space_Mono({
  subsets: ['latin'],
  weight: ['400', '700'],
  variable: '--font-space-mono',
});

export const metadata: Metadata = {
  title: 'ParkSight Lab — Auto-ROI Parking Slot Classifier',
  description:
    'Automatic high-angle CCTV ROI segmentation and binary parking slot occupancy classifier workbench.',
  openGraph: {
    title: 'ParkSight Lab — Auto-ROI Parking Slot Classifier',
    description:
      'Automatic high-angle CCTV ROI segmentation and binary parking slot occupancy classifier workbench.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ParkSight Lab — Auto-ROI Parking Slot Classifier',
    description:
      'Automatic high-angle CCTV ROI segmentation and binary parking slot occupancy classifier workbench.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${spaceMono.variable}`}
    >
      <body className="bg-light-surface text-light-on-surface font-body antialiased min-h-screen">
        {children}
      </body>
    </html>
  );
}
