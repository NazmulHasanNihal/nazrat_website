import { getBrowserAuthClient } from './supabase';

export interface AuditEntry {
  action: string;
  entity?: string;
  entityId?: string;
  detail?: string;
}

/**
 * Record an admin action for the audit log.
 * Uses the current admin's authenticated browser client so RLS (admin-only insert)
 * is satisfied. Fails silently — logging must never break the main action.
 */
export async function logAudit(entry: AuditEntry): Promise<void> {
  try {
    const supabase = getBrowserAuthClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('email')
      .eq('id', user.id)
      .single();

    await supabase.from('audit_logs').insert({
      admin_id: user.id,
      admin_email: profile?.email ?? null,
      action: entry.action,
      entity: entry.entity ?? null,
      entity_id: entry.entityId ?? null,
      detail: entry.detail ?? null,
    });
  } catch (err) {
    // Logging is best-effort; never throw into the caller.
    console.warn('Audit log failed:', err);
  }
}
