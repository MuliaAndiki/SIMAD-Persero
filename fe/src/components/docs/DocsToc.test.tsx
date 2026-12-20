import { describe, expect, it } from 'bun:test';
import { DocsToc } from '@/components/docs/DocsToc';
import type { DocHeading } from '@/lib/docs/schema';
import { renderToStaticMarkup } from 'react-dom/server';

const SAMPLE_HEADINGS: DocHeading[] = [
  { id: 'langkah-1', text: 'Langkah 1 — Persiapan Berkas', level: 2 },
  { id: 'langkah-2', text: 'Langkah 2 — Pengiriman', level: 2 },
  { id: 'catatan-penting', text: 'Catatan Penting', level: 3 },
];

describe('DocsToc sticky behavior and responsive variants', () => {
  it('places sticky top-24 self-start directly on desktop <aside> so TOC follows scroll', () => {
    const html = renderToStaticMarkup(<DocsToc headings={SAMPLE_HEADINGS} variant="desktop" />);

    expect(html).toContain('<aside');
    expect(html).toContain('aria-label="Daftar isi halaman"');
    expect(html).toContain('sticky top-24 self-start');
    expect(html).toContain('max-h-[calc(100vh-7rem)]');
    expect(html).toContain('href="#langkah-1"');
    expect(html).toContain('href="#langkah-2"');
  });

  it('renders mobile collapsible details TOC variant', () => {
    const html = renderToStaticMarkup(<DocsToc headings={SAMPLE_HEADINGS} variant="mobile" />);

    expect(html).toContain('<details');
    expect(html).toContain('Daftar Isi');
    expect(html).toContain('Langkah 1 — Persiapan Berkas');
  });

  it('returns empty markup when fewer than 2 headings exist', () => {
    const html = renderToStaticMarkup(
      <DocsToc headings={[{ id: 'only-one', text: 'Tunggal', level: 2 }]} variant="desktop" />,
    );
    expect(html).toBe('');
  });
});
