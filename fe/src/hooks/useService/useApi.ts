import { useApplication } from './application/useApplication';
import { useArchive } from './archive/useArchive';
import { useAttendance } from './attendance/useAttendance';
import { useAuditLog } from './auditLog/useAuditLog';
import { useAuth } from './auth/useAuth';
import { useCertificate } from './certificate/useCertificate';
import { useCorrection } from './correction/useCorrection';
import { useDashboard } from './dashboard/useDashboard';
import { useDepartment } from './department/useDepartment';
import { useEvaluation } from './evaluation/useEvaluation';
import { useFile } from './file/useFile';
import { useGuide } from './guide/useGuide';
import { useHealth } from './health/useHealth';
import { useIdCard } from './id-card/useIdCard';
import { useInstitution } from './institution/useInstitution';
import { useInternship } from './internship/useInternship';
import { useIot } from './iot/useIot';
import { useNotification } from './notification/useNotification';
import { useOffice } from './office/useOffice';
import { useQuota } from './quota/useQuota';
import { useReceptionist } from './receptionist/useReceptionist';
import { useReporting } from './reporting/useReporting';
import { useSupervisor } from './supervisor/useSupervisor';
import { useUser } from './user/useUser';

/**
 * Single entry point seluruh endpoint frontend.
 *
 * Component hanya berinteraksi dengan `useApi()`:
 *   const api = useApi();
 *
 *   const { data } = api.auth.query.me();
 *   const login = api.auth.mutate.login();
 *   const { data } = api.dashboard.query.intern();
 *   const today = api.attendance.query.today();
 *   const checkIn = api.attendance.mutate.checkIn();
 *
 * Modul khusus role (Department/Office/Supervisor/Reporting/AuditLog)
 * dipakai oleh halaman HR_ADMIN & SUPERVISOR.
 */
export function useApi() {
  return {
    auth: useAuth(),
    dashboard: useDashboard(),
    attendance: useAttendance(),
    correction: useCorrection(),
    evaluation: useEvaluation(),
    quota: useQuota(),
    guide: useGuide(),
    health: useHealth(),
    application: useApplication(),
    archive: useArchive(),
    department: useDepartment(),
    office: useOffice(),
    supervisor: useSupervisor(),
    receptionist: useReceptionist(),
    reporting: useReporting(),
    auditLog: useAuditLog(),
    file: useFile(),
    institution: useInstitution(),
    internship: useInternship(),
    user: useUser(),
    certificate: useCertificate(),
    idCard: useIdCard(),
    notification: useNotification(),
    iot: useIot(),
  };
}
