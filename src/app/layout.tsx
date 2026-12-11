import type { Metadata } from 'next';
import { Jost, Libre_Caslon_Text } from 'next/font/google';
import './globals.css';

const jost = Jost({ subsets: ['latin'], weight: ['300', '400', '500', '600'], variable: '--font-jost' });
const caslon = Libre_Caslon_Text({ subsets: ['latin'], weight: ['400', '700'], variable: '--font-caslon' });

export const metadata: Metadata = {
  title: 'Gestión Elco',
  description: 'Sistema de gestión de Elco Editores: El Constructor y Área Urbana',
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-AR" className={`${jost.variable} ${caslon.variable}`}>
      <body>{children}</body>
    </html>
  );
}
