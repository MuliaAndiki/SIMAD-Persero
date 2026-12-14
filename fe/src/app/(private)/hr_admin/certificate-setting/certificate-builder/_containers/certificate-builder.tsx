'use client';

import { CertificateDragEditor } from '@/components/organisms/certificate/CertificateDragEditor';
import certificateService from '@/services/api/certificate.service';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

const LAYOUT_STORAGE_KEY = 'simad_cert_layout_v5';

export default function CertificateBuilderContainer() {
  const [settings, setSettings] = useState({
    templateUrl: '',
    signerName: 'NURLANA',
    signerRole: 'Senior Manager Keuangan, Komunikasi & Umum',
  });

  const [layoutReady, setLayoutReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      certificateService.GetLayout().catch(() => null),
      certificateService.GetSettings().catch(() => null),
    ])
      .then(([layoutRes, settingsRes]) => {
        if (cancelled) return;
        if (Array.isArray(layoutRes?.data) && layoutRes.data.length > 0) {
          localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(layoutRes.data));
        }
        if (settingsRes?.data) {
          setSettings({
            templateUrl: settingsRes.data.templateUrl || '',
            signerName: settingsRes.data.signerName || 'NURLANA',
            signerRole: settingsRes.data.signerRole || 'Senior Manager Keuangan, Komunikasi & Umum',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLayoutReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('simad_cert_signature_url');
      setSettings((prev) => ({
        templateUrl: localStorage.getItem('simad_cert_template_url') || prev.templateUrl,
        signerName: localStorage.getItem('simad_cert_signer_name') || prev.signerName,
        signerRole: localStorage.getItem('simad_cert_signer_role') || prev.signerRole,
      }));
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
