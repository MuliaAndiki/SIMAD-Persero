import type { Metadata } from 'next';
import InternIdCardContainer from './_containers/id-card';

export const metadata: Metadata = {
  title: 'ID Card Peserta Magang | SIMAD PLN',
};

export default function InternIdCardPage() {
  return <InternIdCardContainer />;
}
