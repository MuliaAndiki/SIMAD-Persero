import { stringifyJson } from '@/http';
import { InternalApiKey } from '@/middlewares/api-key';
import Elysia from 'elysia';
import applicationRoutes from './applicationRoutes';
import archiveRoutes from './archiveRoutes';
import attendanceRoutes from './attendanceRoutes';
import auditLogRoutes from './auditLogRoutes';
import authRoutes from './authRoutes';
import certificateRoutes from './certificateRoutes';
import correctionRoutes from './correctionRoutes';
import cronRoutes from './cronRoutes';
import dashboardRoutes from './dashboardRoutes';
import departmentRoutes from './departmentRoutes';
import evaluationRoutes from './evaluationRoutes';
import fileRoutes from './fileRoutes';
import guideRoutes from './guideRoutes';
import healthRoutes from './healthRoutes';
import idCardRoutes from './idCardRoutes';
import institutionRoutes from './institutionRoutes';
import internshipRoutes from './internshipRoutes';
import iotAdminRoutes from './iotAdminRoutes';
import notificationRoutes from './notificationRoutes';
import officeRoutes from './officeRoutes';
import quotaRoutes from './quotaRoutes';
import receptionistRoutes from './receptionistRoutes';
import reportingRoutes from './reportingRoutes';
import supervisorRoutes from './supervisorRoutes';
import userRoutes from './userRoutes';

class ApiRouter {
  public apiRouter;

  constructor() {
    this.apiRouter = new Elysia({ prefix: '/api/v1' }).derive(() => ({
      json(data: any, status = 200) {
        return new Response(stringifyJson(data), {
          status,
          headers: { 'Content-Type': 'application/json' },
        });
      },
    }));
    this.routes();
  }

  private routes() {
    this.apiRouter
      .use(InternalApiKey)
      .use(healthRoutes)
      .use(authRoutes)
      .use(departmentRoutes)
      .use(officeRoutes)
      .use(userRoutes)
      .use(fileRoutes)
      .use(institutionRoutes)
      .use(applicationRoutes)
      .use(internshipRoutes)
      .use(iotAdminRoutes)
      .use(archiveRoutes)
      .use(quotaRoutes)
      .use(attendanceRoutes)
      .use(correctionRoutes)
      .use(evaluationRoutes)
      .use(certificateRoutes)
      .use(idCardRoutes)
      .use(guideRoutes)
      .use(notificationRoutes)
      .use(supervisorRoutes)
      .use(receptionistRoutes)
      .use(reportingRoutes)
      .use(auditLogRoutes)
      .use(dashboardRoutes)
      .use(cronRoutes);
  }
}

export default new ApiRouter().apiRouter;
