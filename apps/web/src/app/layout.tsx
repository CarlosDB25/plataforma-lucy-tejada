import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'Plataforma de Gestión — Centro Cultural Lucy Tejada',
    template: '%s | Centro Cultural Lucy Tejada',
  },
  description:
    'Plataforma de gestión académica y administrativa del Centro Cultural Lucy Tejada, Pereira.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es-CO">
      <body>
        <a className="skip-link" href="#contenido">
          Saltar al contenido principal
        </a>
        {children}
      </body>
    </html>
  );
}
