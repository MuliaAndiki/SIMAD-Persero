import fs from 'node:fs';
import path from 'node:path';
import { buildRefreshedSessionCookieConfig, resolveDocsAccessWithRefresh } from '@/lib/docs/gate';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const MANUAL_FILES: Record<string, { fileName: string; downloadName: string }> = {
  mentor: {
    fileName: 'SIMAD-Manual-Mentor.pdf',
    downloadName: 'SIMAD-User-Manual-Mentor.pdf',
  },
  'hr-admin': {
    fileName: 'SIMAD-Manual-HR-Admin.pdf',
    downloadName: 'SIMAD-User-Manual-HR-Admin.pdf',
  },
  receptionist: {
    fileName: 'SIMAD-Manual-Receptionist.pdf',
    downloadName: 'SIMAD-User-Manual-Resepsionis.pdf',
  },
};

export async function GET(_request: Request, context: { params: Promise<{ role: string }> }) {
  const { role } = await context.params;
  const spec = MANUAL_FILES[role];

  if (!spec) {
    return NextResponse.json({ message: 'Dokumen manual tidak ditemukan.' }, { status: 404 });
  }

  const access = await resolveDocsAccessWithRefresh();
  const applyRefreshedCookie = (res: NextResponse): NextResponse => {
    if (access.refreshedSession) {
      res.cookies.set(buildRefreshedSessionCookieConfig(access.refreshedSession));
    }
    return res;
  };

  if (!access.authenticated) {
    return NextResponse.json(
      { message: 'Silakan masuk terlebih dahulu untuk mengakses manual resmi.' },
      { status: 401 },
    );
  }

  const permitted =
    role === 'mentor'
      ? access.canReadMentorManual
      : role === 'hr-admin'
        ? access.canReadHrManual
        : access.canReadReceptionistManual;

  if (!permitted) {
    return applyRefreshedCookie(
      NextResponse.json(
        { message: 'Anda tidak memiliki hak akses untuk membuka dokumen ini.' },
        { status: 403 },
      ),
    );
  }

  const pdfHeaders = {
    'Content-Type': 'application/pdf',
    'Content-Disposition': `inline; filename="${spec.downloadName}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
  };

  try {
    const manualsDir = path.resolve(process.cwd(), 'content', 'manuals');
    const filePath = path.resolve(manualsDir, spec.fileName);

    if (filePath.startsWith(`${manualsDir}${path.sep}`) && fs.existsSync(filePath)) {
      const fileBuffer = fs.readFileSync(filePath);
      return applyRefreshedCookie(
        new NextResponse(fileBuffer, {
          status: 200,
          headers: pdfHeaders,
        }),
      );
    }
  } catch {
    // Cloudflare Workers tidak memiliki disk lokal; lanjut ke fallback remote jika tersedia
  }

  const remoteBaseUrl = process.env.MANUAL_PDF_BASE_URL?.trim().replace(/\/+$/, '');
  if (remoteBaseUrl) {
    try {
      const upstream = await fetch(`${remoteBaseUrl}/${encodeURIComponent(spec.fileName)}`, {
        cache: 'no-store',
      });
      if (upstream.ok && upstream.body) {
        return applyRefreshedCookie(
          new NextResponse(upstream.body, {
            status: 200,
            headers: pdfHeaders,
          }),
        );
      }
    } catch {
      // Fallback ke respons 404 di bawah
    }
  }

  return applyRefreshedCookie(
    NextResponse.json({ message: 'Berkas PDF manual belum tersedia.' }, { status: 404 }),
  );
}
