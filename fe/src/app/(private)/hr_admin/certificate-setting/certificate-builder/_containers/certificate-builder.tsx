'use client';

import { CertificateDragEditor } from '@/components/organisms/certificate/CertificateDragEditor';
import certificateService from '@/services/api/certificate.service';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

const LAYOUT_STORAGE_KEY = 'simad_cert_layout_v4';

export default function CertificateBuilderContainer() {
  // Load all saved certificate settings from localStorage (same keys as certificate-setting page)
  const [settings, setSettings] = useState({
    templateUrl: '',
    signatureUrl: '',
    signerName: 'NURLANA',
    signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
  });

  // Layout tersimpan di server (dipakai juga oleh generator PDF) — muat sebelum editor tampil
  const [layoutReady, setLayoutReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    certificateService
      .GetLayout()
      .then((res) => {
        if (!cancelled && Array.isArray(res?.data) && res.data.length > 0) {
          localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(res.data));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setLayoutReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setSettings({
        templateUrl: localStorage.getItem('simad_cert_template_url') ?? '',
        signatureUrl: localStorage.getItem('simad_cert_signature_url') ?? '',
        signerName: localStorage.getItem('simad_cert_signer_name') ?? 'NURLANA',
        signerRole:
          localStorage.getItem('simad_cert_signer_role') ??
          'Senior Manager Keuangan, Komunikasi & Umum',
      });
    }
  }, []);

  if (!layoutReady) {
    return (
      <div className="p-4 sm:p-6">
        <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
          Memuat konfigurasi layout sertifikat...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100dvh-4.5rem)] xl:h-[calc(100dvh-4rem)] flex flex-col">
      <CertificateDragEditor
        templateUrl={settings.templateUrl || undefined}
        signatureUrl={settings.signatureUrl || undefined}
        signerName={settings.signerName}
        signerRole={settings.signerRole}
        onLayoutSaved={(fields) => {
          certificateService.SaveLayout(fields).catch(() => {
            toast.error('Layout tersimpan di browser, tetapi gagal disimpan ke server');
          });
        }}
      />
    </div>
  );
}
