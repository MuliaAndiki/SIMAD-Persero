import { describe, expect, it } from 'bun:test';
import { StatCard } from '@/components/organisms/dashboard/StatCard';
import { Users } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';

describe('StatCard mobile compact density', () => {
  it('resets Card gap-6 to compact gap-1.5 and omits legacy mt-2 double gap', () => {
    const html = renderToStaticMarkup(
      <StatCard icon={Users} label="Total Alumni" value={42} description="Peserta aktif" />,
    );

    expect(html).toContain('gap-1.5');
    expect(html).not.toContain('gap-6');
    expect(html).not.toContain('mt-2');
    expect(html).toContain('Total Alumni');
    expect(html).toContain('42');
  });
});
