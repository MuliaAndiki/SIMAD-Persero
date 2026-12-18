import type { AppContext } from '@/contex';
import { HttpResponse, handleAppError } from '@/http';
import internshipService from '@/services/internship.service';
import type { AuthUser, JwtPayload } from '@/types/auth.types';
import type {
  AddSkillsBody,
  AssignSupervisorBody,
  BypassCompleteInternshipBody,
  ChangeDepartmentBody,
  ExtendInternshipBody,
  InternshipQuery,
  PickMergeInternship,
  RescheduleStartDateBody,
} from '@/types/internship.types';
import { unauthorizedValidate } from '@/validation/auth.validate';

/**
 * Thin controller for the Internship module.
 * Delegates all business logic to InternshipService.
 * Source: docs/07-api-specification.md §15
 */
class InternshipController {
  private handleError(c: AppContext, error: unknown) {
    return handleAppError(c, error);
  }

  private getMeta(c: AppContext): { ipAddress?: string; userAgent?: string } {
    const ipAddress =
      (c.request.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || undefined;
    const userAgent = c.request.headers.get('user-agent') ?? undefined;
    return { ipAddress, userAgent };
  }

  // GET /internships
  public async list(c: AppContext) {
    try {
      const query = (c.query ?? {}) as unknown as InternshipQuery;
      const result = await internshipService.list(query, c.user?.id, c.user?.roles);
      return HttpResponse(c).ok(result.data, result.meta, 'Daftar magang berhasil dimuat');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /internships/me
  public async getMyInternship(c: AppContext) {
    try {
      const data = await internshipService.getMyInternship(c.user!.id);
      return HttpResponse(c).ok(data);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /internships/:id
  public async getById(c: AppContext) {
    try {
      const data = await internshipService.getById(c.params.id, c.user!.id, c.user!.roles);
      return HttpResponse(c).ok(data);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/start
  public async start(c: AppContext) {
    try {
      const data = await internshipService.start(c.params.id, c.user!.id);
      return HttpResponse(c).ok(data, undefined, 'Internship started');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/finish
  public async finish(c: AppContext) {
    try {
      const data = await internshipService.finish(c.params.id, c.user!.id);
      return HttpResponse(c).ok(data, undefined, 'Internship completed');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/bypass-complete (HR_ADMIN ONLY)
  public async bypassComplete(c: AppContext) {
    try {
      const roles = c.user?.roles ?? [];
      const isAdmin = roles.some((r) => r.toLowerCase() === 'hr_admin');
      if (!isAdmin) {
        return HttpResponse(c).forbidden(
          'Akses ditolak. Endpoint bypass hanya dapat digunakan oleh HR Admin.',
        );
      }

      const body = (c.body ?? {}) as BypassCompleteInternshipBody;
      const data = await internshipService.bypassComplete(
        c.params.id,
        c.user!.id,
        roles,
        body,
        this.getMeta(c),
      );
      return HttpResponse(c).ok(
        data,
        undefined,
        'Bypass selesai: seluruh absensi hari kerja telah dilengkapi dan status magang diubah menjadi COMPLETED (menunggu evaluasi mentor & sertifikat).',
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/extend
  public async extend(c: AppContext) {
    try {
      const body = c.body as unknown as ExtendInternshipBody;
      const data = await internshipService.extend(c.params.id, c.user!.id, body);
      return HttpResponse(c).ok(data, undefined, 'Internship extended');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/start-date
  public async rescheduleStartDate(c: AppContext) {
    try {
      const body = c.body as unknown as RescheduleStartDateBody;
      const data = await internshipService.rescheduleStartDate(c.params.id, c.user!.id, body);
      return HttpResponse(c).ok(data, undefined, 'Tanggal masuk berhasil diubah');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/assign-supervisor
  public async assignSupervisor(c: AppContext) {
    try {
      const body = c.body as unknown as AssignSupervisorBody;
      const data = await internshipService.assignSupervisor(c.params.id, c.user!.id, body);
      return HttpResponse(c).ok(data, undefined, 'Supervisor assigned');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/change-department
  public async changeDepartment(c: AppContext) {
    try {
      const body = c.body as unknown as ChangeDepartmentBody;
      const data = await internshipService.changeDepartment(c.params.id, c.user!.id, body);
      return HttpResponse(c).ok(data, undefined, 'Department changed');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /internships/:id/archive
  public async archive(c: AppContext) {
    try {
      const data = await internshipService.archive(c.params.id, c.user!.id);
      return HttpResponse(c).ok(data, undefined, 'Internship archived');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // POST /internships/profile
  public async internProfile(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      const payload = c.body as PickMergeInternship;

      if (authRespone) return authRespone;

      const query = await internshipService.internProfile(user.id, payload);

      if (!query) {
        return HttpResponse(c).badGateway();
      }

      return HttpResponse(c).ok(query);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /internships/profile
  public async getInternProfile(c: AppContext) {
    try {
      const user = c.user as JwtPayload;

      const authRespone = await unauthorizedValidate(user, c);

      if (authRespone) return authRespone;

      const query = await internshipService.getMyProfileIntern(user.id);

      if (!query) {
        const emptyProfile = {
          id: null,
          userId: user.id,
          phone: null,
          studentNumber: null,
          address: null,
          bio: null,
          birthDate: null,
          birthPlace: null,
          emergencyContact: null,
          gender: null,
          institutionId: null,
          majorId: null,
          major: null,
          institution: null,
          internships: [],
          profileSkills: [],
        };
        return HttpResponse(c).ok(
          emptyProfile,
          'Berhasil Mengambil template intern profile kosong',
        );
      }

      return HttpResponse(c).ok(query, 'Berhasil Mengambil intern profile');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async getSkillAll(c: AppContext) {
    try {
      const user = c.user as JwtPayload;

      const authRespone = await unauthorizedValidate(user, c);

      if (authRespone) return authRespone;

      const authUser = c.user as AuthUser;
      const { search, page, limit, verificationStatus } = c.query;
      const query = await internshipService.getSkillAll(
        {
          search: typeof search === 'string' ? search : undefined,
          page: typeof page === 'string' ? Number(page) : undefined,
          limit: typeof limit === 'string' ? Number(limit) : undefined,
          verificationStatus:
            typeof verificationStatus === 'string' ? verificationStatus : undefined,
        },
        { userId: authUser.id, roles: authUser.roles },
      );

      if (!query) {
        return HttpResponse(c).badRequest();
      }

      return HttpResponse(c).ok(query.data, query.meta, 'berhasil ambil semua skill');
    } catch (error) {
      return this.handleError(c, error);
    }
  }
  public async createSkill(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      if (authRespone) return authRespone;
      const body = c.body as { name: string; category: string; icon?: string | null };
      const result = await internshipService.createSkill(body, user.id);
      return HttpResponse(c).created(result, 'Berhasil membuat skill');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async proposeSkill(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      if (authRespone) return authRespone;
      const body = c.body as {
        name: string;
        category: string;
        proficiency?: string;
        attachToProfile?: boolean;
      };
      const result = await internshipService.proposeSkill(user.id, body);
      const message =
        result.outcome === 'ALREADY_VERIFIED'
          ? 'Keterampilan sudah terdaftar dan langsung dipilih.'
          : result.outcome === 'ALREADY_PROPOSED'
            ? 'Usulan keterampilan Anda sebelumnya langsung dipilih.'
            : 'Keterampilan baru berhasil diajukan dan langsung dapat digunakan.';

      return result.created
        ? HttpResponse(c).created(result, message)
        : HttpResponse(c).ok(result, message);
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async updateSkill(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      if (authRespone) return authRespone;
      const params = c.params as { id: string };
      const body = c.body as { name?: string; category?: string; icon?: string | null };
      const result = await internshipService.updateSkill(params.id, body);
      return HttpResponse(c).ok(result, 'Berhasil memperbarui skill');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async verifySkill(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      if (authRespone) return authRespone;
      const params = c.params as { id: string };
      const body = (c.body ?? {}) as { name?: string; category?: string; icon?: string | null };
      const result = await internshipService.verifySkill(params.id, user.id, body);
      return HttpResponse(c).ok(result, 'Keterampilan berhasil diverifikasi');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async mergeSkill(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      if (authRespone) return authRespone;
      const params = c.params as { id: string };
      const body = c.body as { targetSkillId: string };
      const result = await internshipService.mergeSkill(params.id, body.targetSkillId, user.id);
      return HttpResponse(c).ok(result, 'Keterampilan berhasil digabungkan');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async deleteSkill(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const authRespone = await unauthorizedValidate(user, c);
      if (authRespone) return authRespone;
      const params = c.params as { id: string };
      const result = await internshipService.deleteSkill(params.id);
      return HttpResponse(c).ok(result, 'Berhasil menghapus skill');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  public async AddSkillInternShip(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const body = c.body as AddSkillsBody;

      if (!body.internProfileId || !Array.isArray(body.skills) || body.skills.length === 0) {
        return HttpResponse(c).badRequest();
      }

      const authRespone = await unauthorizedValidate(user, c);

      if (authRespone) return authRespone;

      const query = await internshipService.AddSkillInternShip(body, user.id);

      if (!query) {
        return HttpResponse(c).badRequest();
      }

      return HttpResponse(c).ok(query, 'berhasil menambahkan skill ');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // DELETE /internships/remove-skill/:skillId
  public async removeSkillInternShip(c: AppContext) {
    try {
      const user = c.user as JwtPayload;
      const { skillId } = c.params;

      const authRespone = await unauthorizedValidate(user, c);

      if (authRespone) return authRespone;

      if (!skillId) {
        return HttpResponse(c).badRequest();
      }

      const query = await internshipService.removeSkillInternShip(user.id, skillId);

      if (!query) {
        return HttpResponse(c).badRequest();
      }

      return HttpResponse(c).ok(query, 'berhasil menghapus skill dari profil');
    } catch (error) {
      return this.handleError(c, error);
    }
  }
}

export default new InternshipController();
