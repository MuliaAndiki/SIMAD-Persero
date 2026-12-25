/**
 * Query key terpusat untuk React Query.
 *
 * Setiap module memiliki hierarki:
 *   <module>Root → ["<module>"]
 *   <module>     → daftar key spesifik (list / detail / resource)
 *
 * Hook query/mutation TIDAK boleh membuat query key inline — selalu
 * gunakan konstanta di file ini agar invalidation konsisten.
 */
export const queryKey = {
  authRoot: () => ['auth'] as const,
  auth: {
    me: () => ['auth', 'me'] as const,
    sessions: () => ['auth', 'sessions'] as const,
  },

  departmentRoot: () => ['department'] as const,
  department: {
    list: (query?: Record<string, any>) => ['department', 'list', query] as const,
    detail: (departmentId: string) => ['department', 'detail', departmentId] as const,
  },

  officeRoot: () => ['office'] as const,
  office: {
    list: (query?: Record<string, any>) => ['office', 'list', query] as const,
    publicList: () => ['office', 'publicList'] as const,
    detail: (officeId: string) => ['office', 'detail', officeId] as const,
  },

  userRoot: () => ['user'] as const,
  user: {
    profile: () => ['user', 'profile'] as const,
  },

  fileRoot: () => ['file'] as const,
  file: {
    detail: (fileId: string) => ['file', 'detail', fileId] as const,
  },

  applicationRoot: () => ['application'] as const,
  application: {
    my: () => ['application', 'my'] as const,
    list: (query?: Record<string, any>) => ['application', 'list', query] as const,
    detail: (id: string) => ['application', 'detail', id] as const,
  },

  internshipRoot: () => ['internship'] as const,
  internship: {
    my: () => ['internship', 'my'] as const,
    list: (query?: Record<string, any>) => ['internship', 'list', query] as const,
    profile: () => ['internship', 'profile'] as const,
    skillsRoot: () => ['internship', 'skills'] as const,
    skills: (query?: Record<string, any>) => ['internship', 'skills', query] as const,
    detail: (id: string) => ['internship', 'detail', id] as const,
  },

  institutionRoot: () => ['institution'] as const,
  institution: {
    list: (query?: Record<string, any>) => ['institution', 'list', query] as const,
    detail: (institutionId: string) => ['institution', 'detail', institutionId] as const,
  },

  attendanceRoot: () => ['attendance'] as const,
  attendance: {
    my: (query?: Record<string, any>) => ['attendance', 'my', query] as const,
    today: () => ['attendance', 'today'] as const,
    summary: (query?: Record<string, any>) => ['attendance', 'summary', query] as const,
    supervisor: (query?: Record<string, any>) => ['attendance', 'supervisor', query] as const,
    history: (query?: Record<string, any>) => ['attendance', 'history', query] as const,
    export: (query?: Record<string, any>) => ['attendance', 'export', query] as const,
    detail: (attendanceId: string) => ['attendance', 'detail', attendanceId] as const,
  },

  certificateRoot: () => ['certificate'] as const,
  certificate: {
    verify: (verificationCode: string) => ['certificate', 'verify', verificationCode] as const,
    my: () => ['certificate', 'my'] as const,
    list: (query?: Record<string, any>) => ['certificate', 'list', query] as const,
    pendingApprovals: (query?: Record<string, any>) =>
      ['certificate', 'pendingApprovals', query] as const,
    detail: (certificateId: string) => ['certificate', 'detail', certificateId] as const,
    settings: () => ['certificate', 'settings'] as const,
    officeSettings: () => ['certificate', 'officeSettings'] as const,
    officeSettingRoot: () => ['certificate', 'officeSetting'] as const,
    officeSetting: (officeLocationId: string) =>
      ['certificate', 'officeSetting', officeLocationId] as const,
    layoutRoot: () => ['certificate', 'layout'] as const,
    layout: (scope: string) => ['certificate', 'layout', scope] as const,
  },

  quotaRoot: () => ['quota'] as const,
  quota: {
    list: (query?: Record<string, any>) => ['quota', 'list', query] as const,
    availability: (query?: Record<string, any>) => ['quota', 'availability', query] as const,
    detail: (id: string) => ['quota', 'detail', id] as const,
  },

  correctionRoot: () => ['correction'] as const,
  correction: {
    myList: (query?: Record<string, any>) => ['correction', 'myList', query] as const,
    supervisorList: (query?: Record<string, any>) =>
      ['correction', 'supervisorList', query] as const,
    hrList: (query?: Record<string, any>) => ['correction', 'hrList', query] as const,
    detail: (id: string) => ['correction', 'detail', id] as const,
  },

  evaluationRoot: () => ['evaluation'] as const,
  evaluation: {
    byInternship: (internshipId: string) => ['evaluation', 'byInternship', internshipId] as const,
    hrList: (query?: Record<string, any>) => ['evaluation', 'hrList', query] as const,
    detail: (id: string) => ['evaluation', 'detail', id] as const,
  },

  guideRoot: () => ['guide'] as const,
  guide: {
    list: (query?: Record<string, any>) => ['guide', 'list', query] as const,
    detail: (slug: string) => ['guide', 'detail', slug] as const,
  },

  notificationRoot: () => ['notification'] as const,
  notification: {
    list: (query?: Record<string, any>) => ['notification', 'list', query] as const,
    unreadCount: () => ['notification', 'unreadCount'] as const,
    detail: (notificationId: string) => ['notification', 'detail', notificationId] as const,
  },

  supervisorRoot: () => ['supervisor'] as const,
  supervisor: {
    dashboard: () => ['supervisor', 'dashboard'] as const,
    list: (query?: Record<string, any>) => ['supervisor', 'list', query] as const,
    detail: (supervisorId: string) => ['supervisor', 'detail', supervisorId] as const,
    internshipList: (query?: Record<string, any>) =>
      ['supervisor', 'internshipList', query] as const,
  },

  receptionistRoot: () => ['receptionist'] as const,
  receptionist: {
    list: (query?: Record<string, any>) => ['receptionist', 'list', query] as const,
    detail: (receptionistId: string) => ['receptionist', 'detail', receptionistId] as const,
  },

  reportingRoot: () => ['reporting'] as const,
  reporting: {
    attendance: (query?: Record<string, any>) => ['reporting', 'attendance', query] as const,
    internships: () => ['reporting', 'internships'] as const,
    certificates: () => ['reporting', 'certificates'] as const,
    dashboard: () => ['reporting', 'dashboard'] as const,
  },

  auditLogRoot: () => ['auditLog'] as const,
  auditLog: {
    list: (query?: Record<string, any>) => ['auditLog', 'list', query] as const,
    userActivity: (userId: string, query?: Record<string, any>) =>
      ['auditLog', 'userActivity', userId, query] as const,
    detail: (auditId: string) => ['auditLog', 'detail', auditId] as const,
  },

  dashboardRoot: () => ['dashboard'] as const,
  dashboard: {
    intern: () => ['dashboard', 'intern'] as const,
    hr: () => ['dashboard', 'hr'] as const,
    supervisor: () => ['dashboard', 'supervisor'] as const,
    supervisorAttendanceTrend: (query?: Record<string, any>) =>
      ['dashboard', 'supervisorAttendanceTrend', query] as const,
    receptionist: () => ['dashboard', 'receptionist'] as const,
    statistics: () => ['dashboard', 'statistics'] as const,
    charts: () => ['dashboard', 'charts'] as const,
    recentActivities: (query?: Record<string, any>) =>
      ['dashboard', 'recentActivities', query] as const,
  },

  healthRoot: () => ['health'] as const,
  health: {
    ping: () => ['health', 'ping'] as const,
  },

  archiveRoot: () => ['archive'] as const,
  archive: {
    summary: (query?: Record<string, any>) => ['archive', 'summary', query] as const,
    alumni: (query?: Record<string, any>) => ['archive', 'alumni', query] as const,
    preview: () => ['archive', 'preview'] as const,
  },

  idCardRoot: () => ['id-card'] as const,
  idCard: {
    my: () => ['id-card', 'my'] as const,
    settingsList: () => ['id-card', 'settingsList'] as const,
    setting: (scope: string) => ['id-card', 'setting', scope] as const,
  },

  iotRoot: () => ['iot'] as const,
  iot: {
    devices: (query?: Record<string, any>) => ['iot', 'devices', query] as const,
    deviceDetail: (deviceId: string) => ['iot', 'deviceDetail', deviceId] as const,
    latestScan: (deviceId: string, windowSeconds?: number) =>
      ['iot', 'latestScan', deviceId, windowSeconds] as const,
    cards: (query?: Record<string, any>) => ['iot', 'cards', query] as const,
    logs: (query?: Record<string, any>) => ['iot', 'logs', query] as const,
  },
} as const;
