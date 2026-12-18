import type { AppContext } from '@/contex';
import InstitutionController from '@/controllers/InstitutionController';
import {
  CreateInstitutionDto,
  InstitutionParamsDto,
  InstitutionQueryDto,
  MergeInstitutionDto,
  ProposeInstitutionDto,
  UpdateInstitutionDto,
  VerifyInstitutionDto,
} from '@/dtos/institution.dto';
import { requireRole, verifyToken } from '@/middlewares/auth';
import Elysia from 'elysia';

/**
 * Routes modul Institution.
 * Base URL: /institutions
 * - GET (list/detail) : semua role terautentikasi (non-admin hanya melihat VERIFIED + PENDING miliknya)
 * - POST /propose : role intern
 * - POST / PUT / PATCH /verify / POST /merge / DELETE : role hr_admin
 */
class InstitutionRouter {
  public institutionRouter;

  constructor() {
    this.institutionRouter = new Elysia({ prefix: '/institutions' });
    this.routes();
  }

  private routes() {
    // GET /institutions
    this.institutionRouter.get('/', (c: AppContext) => InstitutionController.list(c), {
      query: InstitutionQueryDto,
      beforeHandle: [verifyToken().beforeHandle],
      detail: {
        summary: 'Daftar institusi',
        description:
          'Mengembalikan daftar institusi (kampus/sekolah) dengan dukungan pagination, pencarian, dan kurasi.',
        tags: ['Institution'],
      },
    });

    // GET /institutions/education-levels
    this.institutionRouter.get(
      '/education-levels',
      (c: AppContext) => InstitutionController.getEducationLevels(c),
      {
        beforeHandle: [verifyToken().beforeHandle],
        detail: {
          summary: 'Daftar tingkat pendidikan',
          tags: ['Institution'],
        },
      },
    );

    // POST /institutions/propose (INTERN)
    this.institutionRouter.post('/propose', (c: AppContext) => InstitutionController.propose(c), {
      body: ProposeInstitutionDto,
      beforeHandle: [verifyToken().beforeHandle, requireRole(['intern']).beforeHandle],
      detail: {
        summary: 'Usulkan institusi baru oleh peserta magang (PENDING verifikasi HR)',
        tags: ['Institution'],
      },
    });

    // GET /institutions/:institutionId
    this.institutionRouter.get(
      '/:institutionId',
      (c: AppContext) => InstitutionController.detail(c),
      {
        params: InstitutionParamsDto,
        beforeHandle: [verifyToken().beforeHandle],
        detail: {
          summary: 'Detail institusi',
          description: 'Mengembalikan detail satu institusi berdasarkan ID.',
          tags: ['Institution'],
        },
      },
    );

    // POST /institutions (HR_ADMIN)
    this.institutionRouter.post('/', (c: AppContext) => InstitutionController.create(c), {
      body: CreateInstitutionDto,
      beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
      detail: {
        summary: 'Tambah institusi',
        tags: ['Institution'],
      },
    });

    // PUT /institutions/:institutionId (HR_ADMIN)
    this.institutionRouter.put(
      '/:institutionId',
      (c: AppContext) => InstitutionController.update(c),
      {
        params: InstitutionParamsDto,
        body: UpdateInstitutionDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Update institusi',
          tags: ['Institution'],
        },
      },
    );

    // PATCH /institutions/:institutionId/verify (HR_ADMIN)
    this.institutionRouter.patch(
      '/:institutionId/verify',
      (c: AppContext) => InstitutionController.verify(c),
      {
        params: InstitutionParamsDto,
        body: VerifyInstitutionDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Verifikasi usulan institusi menjadi resmi (VERIFIED)',
          tags: ['Institution'],
        },
      },
    );

    // POST /institutions/:institutionId/merge (HR_ADMIN)
    this.institutionRouter.post(
      '/:institutionId/merge',
      (c: AppContext) => InstitutionController.merge(c),
      {
        params: InstitutionParamsDto,
        body: MergeInstitutionDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Gabungkan institusi duplikat ke entri resmi terverifikasi',
          tags: ['Institution'],
        },
      },
    );

    // DELETE /institutions/:institutionId (HR_ADMIN)
    this.institutionRouter.delete(
      '/:institutionId',
      (c: AppContext) => InstitutionController.delete(c),
      {
        params: InstitutionParamsDto,
        beforeHandle: [verifyToken().beforeHandle, requireRole(['hr_admin']).beforeHandle],
        detail: {
          summary: 'Hapus institusi',
          tags: ['Institution'],
        },
      },
    );
  }
}

export default new InstitutionRouter().institutionRouter;
