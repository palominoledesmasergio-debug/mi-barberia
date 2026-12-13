import './globals.css';

export const metadata = {
  title: 'SERGIO BARBER | Barbería & Citas Online',
  description: 'Cortes de precisión, degradados y arreglo de barba. Reserva tu cita online.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800&family=Open+Sans:wght@400;600;700&family=Oswald:wght@600;700&family=Rye&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
