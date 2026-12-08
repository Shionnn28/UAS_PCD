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
  title: 'ParkSight Lab — Pure PCD Parking Slot Classifier',
  description:
    'Classical Digital Image Processing (796-feature OpenCV + scikit-image) and RBF SVM parking slot occupancy classification workbench.',
  openGraph: {
    title: 'ParkSight Lab — Pure PCD Parking Slot Classifier',
    description:
      'Classical Digital Image Processing (796-feature OpenCV + scikit-image) and RBF SVM parking slot occupancy classification workbench.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ParkSight Lab — Pure PCD Parking Slot Classifier',
    description:
      'Classical Digital Image Processing (796-feature OpenCV + scikit-image) and RBF SVM parking slot occupancy classification workbench.',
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
