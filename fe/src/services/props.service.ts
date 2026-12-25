import applicationService from '@/services/api/application.service';
import archiveService from '@/services/api/archive.service';
import attendanceService from '@/services/api/attendance.service';
import auditLogService from '@/services/api/auditLog.service';
import authService from '@/services/api/auth.service';
import certificateService from '@/services/api/certificate.service';
import correctionService from '@/services/api/correction.service';
import dashboardService from '@/services/api/dashboard.service';
import departmentService from '@/services/api/department.service';
import evaluationService from '@/services/api/evaluation.service';
import fileService from '@/services/api/file.service';
import guideService from '@/services/api/guide.service';
import healthService from '@/services/api/health.service';
import idCardService from '@/services/api/id-card.service';
import institutionService from '@/services/api/institution.service';
import internshipService from '@/services/api/internship.service';
import iotService from '@/services/api/iot.service';
import notificationService from '@/services/api/notification.service';
import officeService from '@/services/api/office.service';
import quotaService from '@/services/api/quota.service';
import receptionistService from '@/services/api/receptionist.service';
import reportingService from '@/services/api/reporting.service';
import supervisorService from '@/services/api/supervisor.service';
import userService from '@/services/api/user.service';
import { WrapApi } from '@/utils/wrapApi';

// list Api
// biome-ignore lint/complexity/noStaticOnlyClass: Singleton pattern grouping APIs
class Api {
  static Auth = WrapApi(authService);
  static Department = WrapApi(departmentService);
  static Office = WrapApi(officeService);
  static Institution = WrapApi(institutionService);
  static User = WrapApi(userService);
  static File = WrapApi(fileService);
  static Application = WrapApi(applicationService);
  static Archive = WrapApi(archiveService);
  static Internship = WrapApi(internshipService);
  static Attendance = WrapApi(attendanceService);
  static Correction = WrapApi(correctionService);
  static Evaluation = WrapApi(evaluationService);
  static Guide = WrapApi(guideService);
  static Health = WrapApi(healthService);
  static Quota = WrapApi(quotaService);
  static Certificate = WrapApi(certificateService);
  static IdCard = WrapApi(idCardService);
  static Iot = WrapApi(iotService);
  static Notification = WrapApi(notificationService);
  static Supervisor = WrapApi(supervisorService);
  static Receptionist = WrapApi(receptionistService);
  static Reporting = WrapApi(reportingService);
  static AuditLog = WrapApi(auditLogService);
  static Dashboard = WrapApi(dashboardService);
}

export default Api;
