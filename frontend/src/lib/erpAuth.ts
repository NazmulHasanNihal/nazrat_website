import { createHash } from 'node:crypto';
import { timingSafeCompare } from './timingSafe';
import { getServerAdminClient } from './supabaseAdmin';

export interface ErpAuthResult {
  authorized: boolean;
  keyId?: string;
  keyName?: string;
  scopes: string[];
  viaEnvFallback?: boolean;
  reason?: string;
}

export function hashErpKey(rawKey: string): string {
  return createHash('sha256').update(rawKey, 'utf8').digest('hex');
}

export function hasRequiredScope(scopes: string[], requiredScope?: string): boolean {
  if (!requiredScope) return true;
  if (scopes.includes('*')) return true;
  return scopes.includes(requiredScope);
}

export async function verifyErpApiKey(
  request: Request,
  requiredScope?: string
): Promise<ErpAuthResult> {
  const providedKey = request.headers.get('x-erp-api-key');
  if (!providedKey) {
    return { authorized: false, scopes: [], reason: 'Missing x-erp-api-key header' };
  }

  // 1. Check scoped SHA-256 hashed keys in `erp_api_keys`
  try {
    const sb = getServerAdminClient();
    const keyHash = hashErpKey(providedKey);
    const { data: keyRow, error } = await sb
      .from('erp_api_keys')
      .select('id, name, scopes, is_active')
      .eq('key_hash', keyHash)
      .eq('is_active', true)
      .maybeSingle();

    if (!error && keyRow) {
      const scopes = Array.isArray(keyRow.scopes) ? keyRow.scopes : [];
      if (!hasRequiredScope(scopes, requiredScope)) {
        return {
          authorized: false,
          keyId: keyRow.id,
          keyName: keyRow.name,
          scopes,
          reason: `Missing required scope: ${requiredScope}`,
        };
      }
      // Best-effort last_used_at update
      sb.from('erp_api_keys')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', keyRow.id)
        .then(() => {});

      return {
        authorized: true,
        keyId: keyRow.id,
        keyName: keyRow.name,
        scopes,
      };
    }
  } catch (err) {
    console.warn('[erpAuth] DB key lookup skipped:', err);
  }

  // 2. Constant-time fallback to ERP_API_KEY env var
  const envKey = import.meta.env.ERP_API_KEY;
  if (envKey && timingSafeCompare(providedKey, envKey)) {
    return {
      authorized: true,
      keyName: 'ENV_ERP_API_KEY',
      scopes: ['*'],
      viaEnvFallback: true,
    };
  }

  return { authorized: false, scopes: [], reason: 'Invalid ERP API key' };
}

export async function logErpApiAudit(
  action: string,
  entity: string,
  entityId: string,
  detail: string
): Promise<void> {
  try {
    const sb = getServerAdminClient();
    await sb.from('audit_logs').insert({
      admin_email: 'erp-bridge@nazrat.com',
      action,
      entity,
      entity_id: entityId,
      detail,
    });
  } catch (err) {
    console.warn('[erpAuth] Failed to write audit log:', err);
  }
}
