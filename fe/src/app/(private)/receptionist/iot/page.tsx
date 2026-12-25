import type { Metadata } from 'next';
import ReceptionistIotContainer from './_containers/iot';

export const metadata: Metadata = {
  title: 'Kartu & Alat RFID Unit - SIMAD',
  description: 'Pindai, tautkan, dan kelola kartu RFID peserta magang serta log unit kantor.',
};

export default function ReceptionistIotPage() {
  return <ReceptionistIotContainer />;
}
