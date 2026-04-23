import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Payer Match Generator | Insurance Strategy for Providers | Credifide",
  description: "The industry's most accurate insurance matching engine for medical practices. Identify high-reimbursement contracts, optimize your payer mix, and generate detailed strategy reports in seconds.",
  keywords: ["insurance payer matching", "medical credentialing", "payer reimbursement rates", "healthcare provider strategy", "insurance enrollment report"],
  openGraph: {
    title: "Credifide Payer Match Generator",
    description: "Find the high-reimbursement payers that fit your practice profile.",
    url: "https://credifide.com/payer-match",
    siteName: "Credifide",
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Payer Match Generator for Healthcare Providers",
    description: "Optimize your insurance strategy with the Credifide Match Engine.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "SoftwareApplication",
              "name": "Credifide Payer Match Generator",
              "operatingSystem": "Web",
              "applicationCategory": "BusinessApplication",
              "description": "An intelligent matching engine that helps healthcare providers identify and connect with the best insurance payers for their practice.",
              "offers": {
                "@type": "Offer",
                "price": "0",
                "priceCurrency": "USD"
              }
            }),
          }}
        />
      </head>
      <body>
        {children}
      </body>
    </html>
  );
}
