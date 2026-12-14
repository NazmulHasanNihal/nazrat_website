import { useState, useMemo } from 'react';
import { flexRender } from '@tanstack/react-table';
import {
  useLegacyTable,
  getCoreRowModel,
  getFilteredRowModel,
  legacyCreateColumnHelper,
} from '@tanstack/react-table/legacy';
import { getBrowserAuthClient } from '../../../lib/supabase';
import { calculateBomCost } from '../../../lib/erpCalc';

const sb = getBrowserAuthClient();
const columnHelper = legacyCreateColumnHelper();

export default function ErpInventoryHub({
  initialMovements = [],
  initialProducts = [],
  initialMaterials = [],
  initialRecipes = [],
}) {
  const [movements, setMovements] = useState(initialMovements);
  const [products, setProducts] = useState(initialProducts);
  const [materials, setMaterials] = useState(initialMaterials);
  const [recipes, setRecipes] = useState(initialRecipes);

  const [typeFilter, setTypeFilter] = useState('all');
  const [globalFilter, setGlobalFilter] = useState('');

  // Manual Stock Adjustment Modal State
  const [adjOpen, setAdjOpen] = useState(false);
  const [adjProductId, setAdjProductId] = useState(initialProducts[0]?.id || '');
  const [adjDelta, setAdjDelta] = useState(0);
  const [adjType, setAdjType] = useState('adjustment');
  const [adjReason, setAdjReason] = useState('');

  // Packaging Recipe Form State
  const [recipeName, setRecipeName] = useState('');
  const [recipeMinVal, setRecipeMinVal] = useState(0);
  const [recipeSkuList, setRecipeSkuList] = useState('PKG-BAG-01:1, PKG-TIS-01:1, PKG-CRD-01:1, PKG-STK-01:1');

  const filteredData = useMemo(() => {
    return movements.filter((m) => (typeFilter === 'all' ? true : m.movement_type === typeFilter));
  }, [movements, typeFilter]);

  const columns = useMemo(
    () => [
      columnHelper.accessor('created_at', {
        header: 'Time',
        cell: (info) => new Date(info.getValue()).toLocaleString('en-GB'),
      }),
      columnHelper.accessor('product_id', {
        header: 'Product / SKU',
        cell: (info) => (
          <div>
            <span className="font-medium text-gray-200">{info.getValue()}</span>
            {info.row.original.sku && (
              <span className="block text-[10px] font-mono text-brand-gold">{info.row.original.sku}</span>
            )}
          </div>
        ),
      }),
      columnHelper.accessor('movement_type', {
        header: 'Type',
        cell: (info) => (
          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-gray-800 text-gray-300">
            {info.getValue()}
          </span>
        ),
      }),
      columnHelper.accessor('delta', {
        header: 'Delta',
        cell: (info) => {
          const v = Number(info.getValue());
          return (
            <span className={`font-mono font-bold ${v >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {v >= 0 ? `+${v}` : v}
            </span>
          );
        },
      }),
      columnHelper.accessor('balance_after', {
        header: 'Balance',
        cell: (info) => <span className="font-mono text-gray-200">{info.getValue()}</span>,
      }),
      columnHelper.accessor('notes', {
        header: 'Notes / Reference',
        cell: (info) => <span className="text-xs text-gray-400">{info.getValue() || info.row.original.reference_id || '-'}</span>,
      }),
    ],
    []
  );

  const table = useLegacyTable({
    data: filteredData,
    columns,
    state: { globalFilter },
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const handleManualAdjustment = async (e) => {
    e.preventDefault();
    const deltaNum = parseInt(adjDelta, 10);
    if (!adjProductId || !deltaNum || !adjReason.trim()) {
      return alert('Product, non-zero delta, and reason are required.');
    }
    const prod = products.find((p) => p.id === adjProductId);
    if (!prod) return;
    const nextStock = Math.max(0, (Number(prod.stock) || 0) + deltaNum);

    try {
      const { error: upErr } = await sb
        .from('products')
        .update({ stock: nextStock })
        .eq('id', prod.id);
      if (upErr) throw upErr;

      const { data: mov, error: movErr } = await sb
        .from('stock_movements')
        .insert({
          product_id: prod.id,
          sku: prod.sku || null,
          delta: deltaNum,
          balance_after: nextStock,
          movement_type: adjType,
          notes: adjReason.trim(),
        })
        .select()
        .single();
      if (movErr) throw movErr;

      setProducts(products.map((p) => (p.id === prod.id ? { ...p, stock: nextStock } : p)));
      if (mov) setMovements([mov, ...movements]);
      setAdjOpen(false);
      setAdjDelta(0);
      setAdjReason('');
    } catch (err) {
      alert('Failed to adjust stock: ' + err.message);
    }
  };

  const handleSaveRecipe = async (e) => {
    e.preventDefault();
    const parsedItems = recipeSkuList
      .split(',')
      .map((part) => {
        const [sku, q] = part.trim().split(':');
        return { sku: (sku || '').trim(), qty: Math.max(1, parseInt(q, 10) || 1) };
      })
      .filter((x) => x.sku);

    try {
      const { data, error } = await sb
        .from('packaging_recipes')
        .upsert(
          {
            tier_name: recipeName.trim(),
            min_order_value: Number(recipeMinVal) || 0,
            items: parsedItems,
            is_active: true,
          },
          { onConflict: 'tier_name' }
        )
        .select()
        .single();
      if (error) throw error;
      setRecipes((prev) => [data, ...prev.filter((r) => r.tier_name !== data.tier_name)]);
      setRecipeName('');
    } catch (err) {
      alert(err.message);
    }
  };

  const restockMaterial = async (matId, delta) => {
    const mat = materials.find((m) => m.id === matId);
    if (!mat) return;
    const next = Math.max(0, Number(mat.current_stock) + delta);
    const { error } = await sb
      .from('packaging_materials')
      .update({ current_stock: next })
      .eq('id', matId);
    if (error) return alert(error.message);
    setMaterials(materials.map((m) => (m.id === matId ? { ...m, current_stock: next } : m)));
  };

  return (
    <div className="space-y-8">
      {/* Stock Movements Ledger */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-serif text-gray-100">Immutable Stock Movements Ledger</h2>
            <p className="text-xs text-gray-400">Every web sale, DM sale, PO restock, RTO, and manual adjustment.</p>
          </div>
          <button
            onClick={() => setAdjOpen(!adjOpen)}
            className="bg-brand-gold text-gray-950 px-4 py-2 rounded text-xs font-bold uppercase tracking-wider"
          >
            {adjOpen ? 'Close Adjustment' : '+ Manual Stock Adjustment'}
          </button>
        </div>

        {adjOpen && (
          <form onSubmit={handleManualAdjustment} className="mb-6 p-4 rounded bg-gray-950 border border-gray-800 grid grid-cols-1 md:grid-cols-5 gap-3">
            <select
              value={adjProductId}
              onChange={(e) => setAdjProductId(e.target.value)}
              className="bg-gray-900 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200 md:col-span-2"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku || p.id} — {p.title} (Stock: {p.stock ?? 0})
                </option>
              ))}
            </select>
            <select
              value={adjType}
              onChange={(e) => setAdjType(e.target.value)}
              className="bg-gray-900 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            >
              <option value="adjustment">Adjustment</option>
              <option value="damage">Damage / Loss</option>
              <option value="purchase">Direct Restock</option>
            </select>
            <input
              type="number"
              required
              value={adjDelta}
              onChange={(e) => setAdjDelta(e.target.value)}
              placeholder="Delta (+/-)"
              className="bg-gray-900 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
            />
            <input
              type="text"
              required
              value={adjReason}
              onChange={(e) => setAdjReason(e.target.value)}
              placeholder="Reason (required)"
              className="bg-gray-900 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200 md:col-span-4"
            />
            <button type="submit" className="bg-brand-forest text-white rounded px-4 py-2 text-xs font-bold uppercase">
              Commit Adjustment
            </button>
          </form>
        )}

        <div className="flex flex-wrap gap-3 mb-4">
          <input
            type="text"
            value={globalFilter}
            onChange={(e) => setGlobalFilter(e.target.value)}
            placeholder="Filter table..."
            className="bg-gray-950 border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-200"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-gray-950 border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-200"
          >
            <option value="all">All Movement Types</option>
            <option value="web_sale">Web Sale</option>
            <option value="dm_sale">DM Sale</option>
            <option value="purchase">Purchase</option>
            <option value="return_rto">Return / RTO</option>
            <option value="damage">Damage</option>
            <option value="adjustment">Adjustment</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="text-gray-500 border-b border-gray-800 uppercase">
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => (
                    <th key={h.id} className="py-2 pr-4">
                      {flexRender(h.column.columnDef.header, h.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody className="divide-y divide-gray-800">
              {table.getRowModel().rows.slice(0, 50).map((row) => (
                <tr key={row.id} className="hover:bg-gray-800/30">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="py-2.5 pr-4 text-gray-300">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Packaging Materials & BOM Recipes */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-serif text-gray-100 mb-3">Packaging Materials</h2>
          <div className="space-y-2.5">
            {materials.map((m) => {
              const isLow = Number(m.current_stock) <= Number(m.low_stock_threshold);
              return (
                <div key={m.id} className="flex items-center justify-between p-3 rounded bg-gray-950 border border-gray-800">
                  <div>
                    <p className="text-sm text-gray-100 font-medium">{m.name}</p>
                    <p className="text-[11px] text-gray-400 font-mono">
                      {m.sku} • ৳{m.unit_cost}/unit
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold px-2 py-0.5 rounded ${isLow ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                      {m.current_stock} left {isLow ? '(LOW)' : ''}
                    </span>
                    <button
                      onClick={() => restockMaterial(m.id, 50)}
                      className="text-xs bg-gray-800 hover:bg-gray-700 text-gray-200 px-2.5 py-1 rounded"
                    >
                      +50
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
          <h2 className="text-lg font-serif text-gray-100 mb-3">Packaging BOM Recipes</h2>
          <form onSubmit={handleSaveRecipe} className="space-y-3 mb-5 pb-4 border-b border-gray-800">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={recipeName}
                onChange={(e) => setRecipeName(e.target.value)}
                placeholder="Tier Name (e.g. Smart Bag 4-Layer)"
                className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
              />
              <input
                type="number"
                value={recipeMinVal}
                onChange={(e) => setRecipeMinVal(e.target.value)}
                placeholder="Min Order ৳"
                className="bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200"
              />
            </div>
            <input
              type="text"
              required
              value={recipeSkuList}
              onChange={(e) => setRecipeSkuList(e.target.value)}
              placeholder="SKU:QTY comma-separated"
              className="w-full bg-gray-950 border border-gray-700 rounded px-3 py-2 text-xs text-gray-200 font-mono"
            />
            <button type="submit" className="bg-brand-gold text-gray-950 px-4 py-2 rounded text-xs font-bold uppercase">
              Save Recipe
            </button>
          </form>

          <div className="space-y-3">
            {recipes.map((r) => {
              const lines = (r.items || []).map((it) => {
                const mat = materials.find((m) => m.sku === it.sku);
                return { sku: it.sku, qty: it.qty || 1, unitCost: mat ? Number(mat.unit_cost) : 0 };
              });
              const bomCost = calculateBomCost(lines);
              return (
                <div key={r.id} className="p-3 rounded bg-gray-950 border border-gray-800">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-semibold text-gray-100">{r.tier_name}</span>
                    <span className="text-xs font-bold text-brand-gold">BOM Cost: ৳{bomCost}</span>
                  </div>
                  <p className="text-[11px] text-gray-400 mt-1 font-mono">
                    Min Order ৳{r.min_order_value} • {lines.map((l) => `${l.sku}×${l.qty}`).join(', ')}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
