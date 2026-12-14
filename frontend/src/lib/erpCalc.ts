export interface PackagingRecipeLine {
  sku: string;
  name?: string;
  qty: number;
  unitCost: number;
}

export function calculateBomCost(lines: PackagingRecipeLine[]): number {
  return lines.reduce((sum, l) => {
    const qty = Math.max(0, Number(l.qty) || 0);
    const cost = Math.max(0, Number(l.unitCost) || 0);
    return sum + qty * cost;
  }, 0);
}

export interface UnitEconomicsInput {
  revenue: number;
  cogs: number;
  packaging: number;
  delivery: number;
  gatewayFee: number;
  adSpend: number;
}

export function calculateNetProfit(input: UnitEconomicsInput): {
  grossMargin: number;
  netProfit: number;
  netMarginPct: number;
} {
  const grossMargin = input.revenue - input.cogs;
  const netProfit =
    input.revenue -
    input.cogs -
    input.packaging -
    input.delivery -
    input.gatewayFee -
    input.adSpend;
  const netMarginPct = input.revenue > 0 ? Number(((netProfit / input.revenue) * 100).toFixed(2)) : 0;
  return { grossMargin, netProfit, netMarginPct };
}
