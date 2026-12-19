import type { AppContext } from '@/contex';
import { HttpResponse, handleAppError } from '@/http';
import type { AuthUser } from '@/types/auth.types';
import InstitutionService from '../services/institution.service';

/**
 * Controller layer modul Institution.
 * Menangani HTTP request/response dan memanggil Service layer.
 */
class InstitutionController {
  private handleError(c: AppContext, error: unknown) {
    return handleAppError(c, error);
  }

  private getViewer(c: AppContext) {
    const user = c.user as AuthUser | undefined;
    return user ? { userId: user.id, roles: user.roles } : undefined;
  }

  // GET /institutions
  public async list(c: AppContext) {
    try {
      const query = c.query as {
        page?: number;
        limit?: number;
        keyword?: string;
        educationLevelId?: string;
        verificationStatus?: string;
      };
      const result = await InstitutionService.list(query, this.getViewer(c));
      return HttpResponse(c).ok(result.data, result.meta, 'Institutions retrieved successfully');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /institutions/education-levels
  public async getEducationLevels(c: AppContext) {
    try {
      const data = await InstitutionService.getEducationLevels();
      return HttpResponse(c).ok(data, undefined, 'Education levels retrieved successfully');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /institutions/:institutionId
  public async detail(c: AppContext) {
    try {
      const { institutionId } = c.params as { institutionId: string };
      const data = await InstitutionService.getById(institutionId, this.getViewer(c));
      return HttpResponse(c).ok(data, undefined, 'Institution detail retrieved successfully');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // POST /institutions
  public async create(c: AppContext) {
    try {
      const user = c.user as AuthUser | undefined;
      const body = c.body as {
        name: string;
        shortName?: string;
        educationLevelId?: string;
        province?: string;
        city?: string;
        logo?: string;
      };
      const data = await InstitutionService.create(body, user?.id);
      return HttpResponse(c).created(data, 'Institution created successfully');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // POST /institutions/propose (INTERN)
  public async propose(c: AppContext) {
    try {
      const user = c.user as AuthUser | undefined;
      if (!user?.id) {
        return HttpResponse(c).unauthorized('Sesi tidak valid.');
      }
      const body = c.body as {
        name: string;
        shortName?: string;
        educationLevelId: string;
        province?: string;
        city?: string;
        logo?: string;
      };
      const result = await InstitutionService.propose(user.id, body);
      const message =
        result.outcome === 'ALREADY_VERIFIED'
          ? 'Institusi sudah terdaftar dan langsung dipilih.'
          : result.outcome === 'ALREADY_PROPOSED'
            ? 'Usulan institusi Anda sebelumnya langsung dipilih.'
            : 'Institusi berhasil diajukan dan dapat langsung digunakan sambil menunggu verifikasi HR Admin.';

      return result.created
        ? HttpResponse(c).created(result, message)
        : HttpResponse(c).ok(result, undefined, message);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PUT /institutions/:institutionId
  public async update(c: AppContext) {
    try {
      const { institutionId } = c.params as { institutionId: string };
      const body = c.body as {
        name?: string;
        shortName?: string;
        educationLevelId?: string;
        province?: string;
        city?: string;
        logo?: string;
      };
      const data = await InstitutionService.update(institutionId, body);
      return HttpResponse(c).ok(data, undefined, 'Institution updated successfully');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /institutions/:institutionId/verify (HR_ADMIN)
  public async verify(c: AppContext) {
    try {
      const user = c.user as AuthUser | undefined;
      if (!user?.id) {
        return HttpResponse(c).unauthorized('Sesi tidak valid.');
      }
      const { institutionId } = c.params as { institutionId: string };
      const body = (c.body ?? {}) as {
        name?: string;
        shortName?: string;
        educationLevelId?: string;
        province?: string;
        city?: string;
        logo?: string;
      };
      const data = await InstitutionService.verify(institutionId, user.id, body);
      return HttpResponse(c).ok(data, undefined, 'Institusi berhasil diverifikasi');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // POST /institutions/:institutionId/merge (HR_ADMIN)
  public async merge(c: AppContext) {
    try {
      const user = c.user as AuthUser | undefined;
      if (!user?.id) {
        return HttpResponse(c).unauthorized('Sesi tidak valid.');
      }
      const { institutionId } = c.params as { institutionId: string };
      const body = c.body as { targetInstitutionId: string };
      const data = await InstitutionService.merge(institutionId, body.targetInstitutionId, user.id);
      return HttpResponse(c).ok(data, undefined, 'Institusi berhasil digabungkan');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // DELETE /institutions/:institutionId
  public async delete(c: AppContext) {
    try {
      const user = c.user as AuthUser | undefined;
      const { institutionId } = c.params as { institutionId: string };
      await InstitutionService.delete(institutionId, user?.id);
      return HttpResponse(c).ok(null, undefined, 'Institution deleted successfully');
    } catch (error) {
      return this.handleError(c, error);
    }
  }
}

export default new InstitutionController();
