import { createHash } from 'node:crypto';
import { getCachedData, invalidateMemoryCache } from '../redisCache';
import { getServerAdminClient } from '../supabaseAdmin';

export interface EngineModuleFlags {
  data_collection: boolean;
  recommendations: boolean;
  cart_optimizer: boolean;
  hybrid_search: boolean;
  cod_risk: boolean;
  social_proof: boolean;
  ctl: boolean;
  bandits: boolean;
  stylist: boolean;
  visual_search: boolean;
  review_intel: boolean;
  lifecycle: boolean;
  demand_intel: boolean;
  stage_b_enabled: boolean;
  stage_c_enabled: boolean;
}

export interface EngineConfig {
  holdout_percentage: number;
  free_shipping_threshold: number;
  min_margin_floor_pct: number;
  prepaid_discount_bdt: number;
  prepaid_min_order_bdt: number;
  llm_monthly_budget_usd: number;
  llm_spend_month_usd: number;
  stage_b_min_orders: number;
  stage_b_min_sessions: number;
  stage_c_min_orders: number;
  stage_c_min_sessions: number;
  whatsapp_number: string;
  module_flags: EngineModuleFlags;
}

export const DEFAULT_ENGINE_CONFIG: EngineConfig = {
  holdout_percentage: Math.min(25, Math.max(0, Number(import.meta.env.ENGINE_HOLDOUT_PCT ?? 10) || 10)),
  free_shipping_threshold: 5000,
  min_margin_floor_pct: 25,
  prepaid_discount_bdt: 50,
  prepaid_min_order_bdt: 1500,
  llm_monthly_budget_usd: Number(import.meta.env.ENGINE_LLM_MONTHLY_CAP_USD ?? 15) || 15,
  llm_spend_month_usd: 0,
  stage_b_min_orders: 500,
  stage_b_min_sessions: 5000,
  stage_c_min_orders: 5000,
  stage_c_min_sessions: 50000,
  whatsapp_number: import.meta.env.PUBLIC_WHATSAPP_NUMBER || '8801700000000',
  module_flags: {
    data_collection: true,
    recommendations: true,
    cart_optimizer: true,
    hybrid_search: true,
    cod_risk: true,
    social_proof: true,
    ctl: false,
    bandits: false,
    stylist: false,
    visual_search: false,
    review_intel: false,
    lifecycle: false,
    demand_intel: false,
    stage_b_enabled: false,
    stage_c_enabled: false,
  },
};

export function normalizeBdPhone11(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const digits = String(raw).replace(/\D/g, '');
  if (digits.length >= 11 && digits.slice(-11).startsWith('01')) {
    return digits.slice(-11);
  }
  if (digits.length === 10 && digits.startsWith('1')) {
    return `0${digits}`;
  }
  return digits.length >= 6 ? digits : null;
}

export function hashPhone(raw: string | null | undefined): string | null {
  const norm = normalizeBdPhone11(raw);
  if (!norm) return null;
  return createHash('sha256').update(`nazrat-bd-phone:${norm}`, 'utf8').digest('hex');
}

export function hashEmail(raw: string | null | undefined): string | null {
  if (!raw || !raw.includes('@')) return null;
  const clean = raw.trim().toLowerCase();
  return createHash('sha256').update(`nazrat-email:${clean}`, 'utf8').digest('hex');
}

/**
 * Consistent deterministic holdout bucketing (0..99).
 * Permanently excludes `holdoutPct`% of anonymous visitors from personalization
 * so true causal lift can be measured cleanly.
 */
export function getHoldoutBucket(subjectId: string): number {
  const digest = createHash('sha256').update(`nazrat-holdout:${subjectId}`, 'utf8').digest();
  const val = digest.readUInt32BE(0);
  return val % 100;
}

export function isInGlobalHoldout(subjectId: string | null | undefined, holdoutPct: number): boolean {
  if (!subjectId || holdoutPct <= 0) return false;
  return getHoldoutBucket(subjectId) < Math.min(25, Math.max(0, holdoutPct));
}

export async function getEngineConfig(): Promise<EngineConfig> {
  return getCachedData(
    'engine:config:v1',
    async () => {
      try {
        const sb = getServerAdminClient();
        const { data, error } = await sb
          .from('engine_config')
          .select('*')
          .eq('id', 1)
          .maybeSingle();
        if (error || !data) return DEFAULT_ENGINE_CONFIG;
        return {
          ...DEFAULT_ENGINE_CONFIG,
          ...data,
          holdout_percentage: Number(data.holdout_percentage ?? DEFAULT_ENGINE_CONFIG.holdout_percentage),
          free_shipping_threshold: Number(data.free_shipping_threshold ?? 5000),
          min_margin_floor_pct: Number(data.min_margin_floor_pct ?? 25),
          prepaid_discount_bdt: Number(data.prepaid_discount_bdt ?? 50),
          prepaid_min_order_bdt: Number(data.prepaid_min_order_bdt ?? 1500),
          llm_monthly_budget_usd: Number(data.llm_monthly_budget_usd ?? 15),
          llm_spend_month_usd: Number(data.llm_spend_month_usd ?? 0),
          module_flags: {
            ...DEFAULT_ENGINE_CONFIG.module_flags,
            ...(data.module_flags || {}),
          },
        };
      } catch {
        return DEFAULT_ENGINE_CONFIG;
      }
    },
    60
  );
}

export function invalidateEngineConfigCache(): void {
  invalidateMemoryCache('engine:config:');
}

export async function logEngineDecision(entry: {
  module: string;
  subjectKey?: string | null;
  surface?: string | null;
  inHoldout?: boolean;
  fallbackUsed?: boolean;
  latencyMs: number;
  reasonCodes?: unknown[];
  resultIds?: string[];
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    const sb = getServerAdminClient();
    await sb.from('engine_decisions').insert({
      module: entry.module,
      subject_key: entry.subjectKey || null,
      surface: entry.surface || null,
      in_holdout: Boolean(entry.inHoldout),
      fallback_used: Boolean(entry.fallbackUsed),
      latency_ms: Math.max(0, Math.round(entry.latencyMs)),
      reason_codes: entry.reasonCodes || [],
      result_ids: entry.resultIds || [],
      metadata: entry.metadata || {},
    });
  } catch {
    // Non-blocking audit telemetry
  }
}

export interface GuardOptions<T> {
  module: keyof EngineModuleFlags;
  subjectId?: string | null;
  surface?: string;
  respectHoldout?: boolean;
  budgetMs?: number;
  run: (ctx: { config: EngineConfig; inHoldout: boolean }) => Promise<{ data: T; reasonCodes?: unknown[]; resultIds?: string[] }>;
  fallback: (reason: string, ctx: { config: EngineConfig; inHoldout: boolean }) => Promise<T>;
}

/**
 * Wraps every Growth Engine endpoint with:
 * 1) kill-switch feature flag check,
 * 2) global holdout enforcement,
 * 3) strict latency budget (default 150ms) + circuit-breaker fallback,
 * 4) explainable decision logging.
 */
export async function engineGuard<T>(opts: GuardOptions<T>): Promise<{
  data: T;
  meta: {
    module: string;
    inHoldout: boolean;
    fallbackUsed: boolean;
    fallbackReason?: string;
    latencyMs: number;
  };
}> {
  const start = Date.now();
  const config = await getEngineConfig();
  const enabled = Boolean(config.module_flags[opts.module]);
  const inHoldout = Boolean(
    opts.respectHoldout !== false &&
      opts.subjectId &&
      isInGlobalHoldout(opts.subjectId, config.holdout_percentage)
  );

  if (!enabled) {
    const data = await opts.fallback('kill_switch_disabled', { config, inHoldout });
    const latencyMs = Date.now() - start;
    void logEngineDecision({
      module: String(opts.module),
      subjectKey: opts.subjectId,
      surface: opts.surface,
      inHoldout,
      fallbackUsed: true,
      latencyMs,
      reasonCodes: ['kill_switch_disabled'],
    });
    return {
      data,
      meta: { module: String(opts.module), inHoldout, fallbackUsed: true, fallbackReason: 'kill_switch_disabled', latencyMs },
    };
  }

  if (inHoldout) {
    const data = await opts.fallback('global_holdout', { config, inHoldout: true });
    const latencyMs = Date.now() - start;
    void logEngineDecision({
      module: String(opts.module),
      subjectKey: opts.subjectId,
      surface: opts.surface,
      inHoldout: true,
      fallbackUsed: true,
      latencyMs,
      reasonCodes: ['global_holdout'],
    });
    return {
      data,
      meta: { module: String(opts.module), inHoldout: true, fallbackUsed: true, fallbackReason: 'global_holdout', latencyMs },
    };
  }

  const budgetMs = opts.budgetMs ?? 150;
  try {
    const result = await Promise.race([
      opts.run({ config, inHoldout: false }),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`timeout_${budgetMs}ms`)), budgetMs)
      ),
    ]);
    const latencyMs = Date.now() - start;
    void logEngineDecision({
      module: String(opts.module),
      subjectKey: opts.subjectId,
      surface: opts.surface,
      inHoldout: false,
      fallbackUsed: false,
      latencyMs,
      reasonCodes: result.reasonCodes || [],
      resultIds: result.resultIds || [],
    });
    return {
      data: result.data,
      meta: { module: String(opts.module), inHoldout: false, fallbackUsed: false, latencyMs },
    };
  } catch (err: any) {
    const reason = err?.message || 'engine_error';
    const data = await opts.fallback(reason, { config, inHoldout: false });
    const latencyMs = Date.now() - start;
    void logEngineDecision({
      module: String(opts.module),
      subjectKey: opts.subjectId,
      surface: opts.surface,
      inHoldout: false,
      fallbackUsed: true,
      latencyMs,
      reasonCodes: [reason],
    });
    return {
      data,
      meta: { module: String(opts.module), inHoldout: false, fallbackUsed: true, fallbackReason: reason, latencyMs },
    };
  }
}
