import './globals.css';
import { HapticProvider } from './context/HapticContext';

export const metadata = {
  title: 'Web Remote Mouse',
  description: 'Zero-install Wireless Remote Mouse, Trackpad, Virtual Mic & Keyboard for PC',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Remote Mouse',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#0a0e17',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </head>
      <body>
        <HapticProvider>
          <div id="app-container">
            {children}
          </div>
        </HapticProvider>
      </body>
    </html>
  );
}
