import type { Metadata } from 'next';
import { Suspense } from 'react';
import IdCardBuilderContainer from './_containers/id-card-builder';

export const metadata: Metadata = {
  title: 'ID Card Builder | SIMAD PLN',
};

export default function IdCardBuilderPage() {
  return (
    <Suspense
      fallback={
        <div className="p-4 sm:p-6">
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Menyiapkan ID Card Builder...
          </div>
        </div>
      }
    >
      <IdCardBuilderContainer />
    </Suspense>
  );
}
