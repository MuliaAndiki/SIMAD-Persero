import type { Metadata } from 'next';
import IdCardSettingContainer from './_containers/id-card-setting';

export const metadata: Metadata = {
  title: 'Pengaturan ID Card | SIMAD PLN',
};

export default function IdCardSettingPage() {
  return <IdCardSettingContainer />;
}
