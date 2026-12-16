import type { AppContext } from '@/contex';
import { HttpResponse, handleAppError } from '@/http';
import idCardService from '@/services/id-card.service';
import type {
  IdCardDispositionMode,
  IdCardPrintLayoutMode,
  SaveIdCardLayoutBody,
  UpsertIdCardSettingBody,
} from '@/types/id-card.types';

class IdCardController {
  private handleError(c: AppContext, error: unknown) {
    return handleAppError(c, error);
  }

  // GET /id-cards/me (INTERN)
  public async getMyIdCard(c: AppContext) {
    try {
      const data = await idCardService.getMyIdCard(c.user!.id);
      return HttpResponse(c).ok(data, undefined, 'Data ID Card berhasil dimuat');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /id-cards/me/download?layout=card|a4&disposition=attachment|inline (INTERN)
  public async downloadMine(c: AppContext) {
    try {
      const query = c.query as {
        layout?: IdCardPrintLayoutMode;
        disposition?: IdCardDispositionMode;
      };
      const layoutMode: IdCardPrintLayoutMode = query?.layout === 'a4' ? 'a4' : 'card';
      const disposition: IdCardDispositionMode =
        query?.disposition === 'inline' ? 'inline' : 'attachment';
      const { buffer, fileName, contentType } = await idCardService.downloadMyIdCard(
        c.user!.id,
        layoutMode,
        disposition,
      );
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `${disposition}; filename="${fileName}"`,
          'Content-Length': String(buffer.length),
          'Cache-Control': 'no-store',
        },
      });
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /id-cards/:internshipId/download?layout=card|a4&disposition=attachment|inline (HR_ADMIN, SUPERVISOR)
  public async downloadByInternship(c: AppContext) {
    try {
      const query = c.query as {
        layout?: IdCardPrintLayoutMode;
        disposition?: IdCardDispositionMode;
      };
      const layoutMode: IdCardPrintLayoutMode = query?.layout === 'a4' ? 'a4' : 'card';
      const disposition: IdCardDispositionMode =
        query?.disposition === 'inline' ? 'inline' : 'attachment';
      const { buffer, fileName, contentType } = await idCardService.downloadInternIdCard(
        c.params.internshipId,
        c.user!,
        layoutMode,
        disposition,
      );
      return new Response(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `${disposition}; filename="${fileName}"`,
          'Content-Length': String(buffer.length),
          'Cache-Control': 'no-store',
        },
      });
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /id-card-settings (HR_ADMIN)
  public async listSettings(c: AppContext) {
    try {
      const data = await idCardService.listSettings();
      return HttpResponse(c).ok(data, undefined, 'Daftar pengaturan ID Card berhasil dimuat');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /id-card-settings/effective?officeLocationId= (HR_ADMIN)
  public async getSettingForScope(c: AppContext) {
    try {
      const query = c.query as { officeLocationId?: string };
      const data = await idCardService.getSettingForScope(query?.officeLocationId ?? null);
      return HttpResponse(c).ok(data, undefined, 'Pengaturan ID Card berhasil dimuat');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // POST /id-card-settings & PATCH /id-card-settings (HR_ADMIN)
  public async upsertSetting(c: AppContext) {
    try {
      const body = c.body as UpsertIdCardSettingBody;
      const data = await idCardService.upsertSetting(c.user!.id, body);
      return HttpResponse(c).ok(data, undefined, 'Pengaturan ID Card berhasil disimpan');
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // GET /id-card-settings/layout?officeLocationId= (HR_ADMIN)
  public async getLayout(c: AppContext) {
    try {
      const query = c.query as { officeLocationId?: string };
      const data = await idCardService.getSettingForScope(query?.officeLocationId ?? null);
      return HttpResponse(c).ok(
        { frontLayout: data.frontLayout, backLayout: data.backLayout },
        undefined,
        'Layout ID Card berhasil dimuat',
      );
    } catch (error) {
      return this.handleError(c, error);
    }
  }

  // PATCH /id-card-settings/layout (HR_ADMIN)
  public async saveLayout(c: AppContext) {
    try {
      const body = c.body as SaveIdCardLayoutBody;
      const data = await idCardService.saveLayout(c.user!.id, body);
      return HttpResponse(c).ok(data, undefined, 'Layout ID Card berhasil disimpan');
    } catch (error) {
      return this.handleError(c, error);
    }
  }
}

export default new IdCardController();
