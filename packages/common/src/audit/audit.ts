export type AuditEvent = {
  action: string;
  targetType: string;
  targetId?: string;
  reason?: string;
  meta?: Record<string, unknown>;
};

export function buildAuditEvent(event: AuditEvent) {
  return {
    ...event,
    createdAt: new Date().toISOString(),
  };
}
