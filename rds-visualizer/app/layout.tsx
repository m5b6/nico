import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'RDS Visualizer',
  description: 'Premium SQL Visualizer',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
