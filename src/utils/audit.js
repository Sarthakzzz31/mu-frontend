import * as storage from '../api/apiClient';

export async function logAudit({ user, action, module, targetId, details }) {
  const timestamp = new Date().toISOString();
  await storage.create('audit_logs', {
    id: undefined,
    user_id: user?.id ?? null,
    user_name: user?.name ?? 'system',
    action,
    module,
    target_id: targetId,
    details,
    timestamp,
  });
}


