import React from 'react';

export const metadata = {
  title: 'Payer Match Generator',
  description: 'AI-Powered Payer Match Engine',
};

export default function RootLayout({
  children,
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
