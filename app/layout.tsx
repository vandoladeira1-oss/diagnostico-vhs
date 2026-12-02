import type { Metadata, Viewport } from 'next';
import { Geist } from 'next/font/google';
import './globals.css';

const geist = Geist({ variable: '--font-geist', subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'Diagnóstico Financeiro VHS',
  description: 'Descubra em poucos minutos a saúde financeira da sua empresa: score, indicadores, DRE gerencial e as 3 prioridades. Gratuito, da VHS Soluções Contábeis e Empresariais.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#111214' };

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="pt-BR" className={geist.variable}>
      <body>{children}</body>
    </html>
  );
}
