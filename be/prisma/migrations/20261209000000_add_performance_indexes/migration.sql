-- Performance indexes for high-traffic attendance burst (40-100+ users), dashboards, auth refresh, and cron jobs.
CREATE INDEX IF NOT EXISTS "refresh_tokens_token_idx" ON "refresh_tokens"("token");
CREATE INDEX IF NOT EXISTS "refresh_tokens_user_id_revoked_at_expires_at_idx" ON "refresh_tokens"("user_id", "revoked_at", "expires_at");

CREATE INDEX IF NOT EXISTS "internship_applications_status_idx" ON "internship_applications"("status");

CREATE INDEX IF NOT EXISTS "internships_status_idx" ON "internships"("status");
CREATE INDEX IF NOT EXISTS "internships_office_status_dates_idx" ON "internships"("office_location_id", "status", "actual_start_date", "actual_end_date");
CREATE INDEX IF NOT EXISTS "internships_status_actual_start_date_idx" ON "internships"("status", "actual_start_date");
CREATE INDEX IF NOT EXISTS "internships_status_actual_end_date_idx" ON "internships"("status", "actual_end_date");

CREATE INDEX IF NOT EXISTS "supervisor_assignments_supervisor_id_is_active_idx" ON "supervisor_assignments"("supervisor_id", "is_active");
CREATE INDEX IF NOT EXISTS "supervisor_assignments_internship_id_is_active_idx" ON "supervisor_assignments"("internship_id", "is_active");

CREATE INDEX IF NOT EXISTS "attendances_attendance_date_idx" ON "attendances"("attendance_date");
CREATE INDEX IF NOT EXISTS "attendances_attendance_date_attendance_status_idx" ON "attendances"("attendance_date", "attendance_status");

CREATE INDEX IF NOT EXISTS "notifications_is_broadcast_created_at_idx" ON "notifications"("is_broadcast", "created_at");
CREATE INDEX IF NOT EXISTS "notification_reads_user_id_is_dismissed_read_at_idx" ON "notification_reads"("user_id", "is_dismissed", "read_at");

CREATE INDEX IF NOT EXISTS "audit_logs_created_at_idx" ON "audit_logs"("created_at");
CREATE INDEX IF NOT EXISTS "activity_logs_created_at_idx" ON "activity_logs"("created_at");
