import { NextResponse } from 'next/server';
import os from 'os';

function getLocalIpAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push({ name, address: iface.address });
      }
    }
  }
  return addresses;
}

export async function GET() {
  const detectedIps = getLocalIpAddresses();
  const primaryIp = detectedIps.length > 0 ? detectedIps[0].address : 'localhost';

  return NextResponse.json({
    app: 'WebRemoteMouse',
    status: 'ok',
    pcName: os.hostname(),
    ip: primaryIp,
    httpPort: 3000,
    httpsPort: 3443,
    timestamp: Date.now()
  });
}
