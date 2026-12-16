import { describe, expect, it } from 'bun:test';
import { CertificateStatusTracker } from '@/components/organisms/certificate/CertificateStatusTracker';
import { renderToStaticMarkup } from 'react-dom/server';

describe('CertificateStatusTracker overflow protection', () => {
  it('wraps long verification tokens and constrains flex width inside the ready callout', () => {
    const longHexToken = '35205e837734cdd6ea14f583fab4269634b5f5bea97b785e1234567890abcdef';
    const html = renderToStaticMarkup(
      <CertificateStatusTracker
        internshipStatus="COMPLETED"
        certificateNumber="SIMAD/PLN/2026/0001"
        verificationToken={longHexToken}
        generatedAt="2026-12-10T00:00:00.000Z"
        fileExpiresAt="2026-12-25T00:00:00.000Z"
        hasActiveFile
        hasCertificate
      />,
    );

    expect(html).toContain('items-stretch');
    expect(html).toContain('w-full min-w-0 flex-1 items-start');
    expect(html).toContain(`<span class="font-mono break-all">${longHexToken}</span>`);
    expect(html).toContain('max-w-full');
    expect(html).toContain('whitespace-normal');
  });
});
