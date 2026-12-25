import type { Metadata } from 'next';
import HrIotContainer from './_containers/iot';

export const metadata: Metadata = {
  title: 'Perangkat IoT & Kartu RFID - SIMAD',
  description: 'Kelola perangkat pembaca RFID, klaim alat, kartu peserta, dan log presensi IoT.',
};

export default function HrIotPage() {
  return <HrIotContainer />;
}
