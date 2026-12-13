/// <reference types="bun-types" />
import { describe, expect, it } from 'bun:test';
import { Users } from 'lucide-react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { InternshipResponse } from '../../../types/api/internship.types';
import { getInternshipRowActions } from '../internship/InternshipsTable';
import { ResponsiveDataView } from './ResponsiveDataView';

function makeInternship(overrides: Partial<InternshipResponse> = {}): InternshipResponse {
  return {
    id: 'intern-1',
    applicationId: 'app-1',
    internProfileId: 'profile-1',
    departmentId: 'dept-1',
    officeLocationId: 'office-1',
    status: 'ACTIVE',
    actualStartDate: '2026-01-10',
    actualEndDate: '2026-04-10',
    internProfile: {
      id: 'profile-1',
      studentNumber: '220101',
      institution: { id: 'inst-1', name: 'Universitas Hasanuddin' },
      major: { id: 'maj-1', name: 'Teknik Informatika' },
      user: { id: 'u-1', fullName: 'Andi Saputra', email: 'andi@example.com' },
    } as InternshipResponse['internProfile'],
    department: { id: 'dept-1', code: 'IT', name: 'Teknologi Informasi' },
    officeLocation: { id: 'office-1', name: 'Kantor Wilayah' },
    supervisorAssignments: [],
    ...overrides,
  } as InternshipResponse;
}

describe('ResponsiveDataView', () => {
  it('renders desktop and compact views from a single data list and renders pagination once', () => {
    const rows = [
      { id: '1', name: 'Peserta A' },
      { id: '2', name: 'Peserta B' },
    ];

    const html = renderToStaticMarkup(
      <ResponsiveDataView
        rows={rows}
        rowKey={(r) => r.id}
        tableBreakpoint="wide"
        desktop={
          <div data-testid="desktop">
            {rows.map((r) => (
              <span key={r.id}>DT:{r.name}</span>
            ))}
          </div>
        }
        renderCard={(r) => <span>CARD:{r.name}</span>}
        pagination={<nav aria-label="PaginationBar">Hal 1</nav>}
      />,
    );

    expect(html).toContain('DT:Peserta A');
    expect(html).toContain('DT:Peserta B');
    expect(html).toContain('CARD:Peserta A');
    expect(html).toContain('CARD:Peserta B');
    expect(html).toContain('@wide/main:block');
    expect(html).toContain('@wide/main:hidden');
    // Pagination harus dirender tepat 1 kali untuk desktop dan compact view
    expect(html.match(/aria-label="PaginationBar"/g)?.length).toBe(1);
  });

  it('omits pagination and renders shared empty state when rows are empty', () => {
    const html = renderToStaticMarkup(
      <ResponsiveDataView
        rows={[]}
        rowKey={(r: { id: string }) => r.id}
        desktop={<div />}
        renderCard={() => null}
        emptyState={{
          icon: Users,
          title: 'Kosong',
          message: 'Tidak ada data tersedia',
        }}
        pagination={<nav aria-label="PaginationBar">Hal 1</nav>}
      />,
    );

    expect(html).toContain('Tidak ada data tersedia');
    expect(html).not.toContain('PaginationBar');
  });
});

describe('getInternshipRowActions', () => {
  it('shares identical visibility rules per internship status for desktop and mobile card', () => {
    const noop = () => {};
    const handlers = {
      onStart: noop,
      onFinish: noop,
      onOpenExtend: noop,
      onOpenRescheduleStartDate: noop,
      onOpenChangeDept: noop,
      onOpenGenerateCert: noop,
      onArchive: noop,
    };

    const pendingKeys = getInternshipRowActions(makeInternship({ status: 'PENDING' }), handlers)
      .filter((a) => !a.hidden)
      .map((a) => a.key);
    expect(pendingKeys).toEqual(['start', 'extend', 'reschedule-start-date', 'change-dept']);

    const completedKeys = getInternshipRowActions(makeInternship({ status: 'COMPLETED' }), handlers)
      .filter((a) => !a.hidden)
      .map((a) => a.key);
    expect(completedKeys).toEqual(['certificate', 'extend', 'change-dept', 'archive']);
  });
});
