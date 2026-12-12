import './globals.css';

export const metadata = {
  title: 'Reserva tu Cita | Barbería',
  description: 'Reserva online tu corte de pelo en segundos',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
