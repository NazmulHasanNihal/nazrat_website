import { useState } from 'react';
import { getBrowserAuthClient } from '../../../lib/supabase';
import { logAudit } from '../../../lib/audit';

const sb = getBrowserAuthClient();
const STAFF_ROLES = ['founder', 'order_moderator', 'packer', 'accountant'];

export default function ErpTeamHub({ initialStaff = [], canManage = true }) {
  const [staff, setStaff] = useState(initialStaff);
  const [busyId, setBusyId] = useState('');

  const updateStaffRole = async (userId, nextRole) => {
    if (!canManage) return alert('Only Founders can modify staff roles.');
    try {
      setBusyId(userId);
      const { error } = await sb
        .from('user_roles')
        .update({ staff_role: nextRole, updated_at: new Date().toISOString() })
        .eq('user_id', userId);
      if (error) throw error;

      await logAudit({
        action: 'update-staff-role',
        entity: 'user_role',
        entityId: userId,
        detail: `Changed staff_role to ${nextRole}`,
      });

      setStaff(staff.map((s) => (s.user_id === userId ? { ...s, staff_role: nextRole } : s)));
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h2 className="text-lg font-serif text-gray-100 mb-2">RBAC Permission Matrix</h2>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded bg-gray-950 border border-gray-800">
            <p className="font-bold text-brand-gold uppercase">Founder</p>
            <p className="text-gray-400 mt-1">Full access: Keys, Webhooks, COGS, P&amp;L, Packing, RBAC.</p>
          </div>
          <div className="p-3 rounded bg-gray-950 border border-gray-800">
            <p className="font-bold text-emerald-400 uppercase">Accountant</p>
            <p className="text-gray-400 mt-1">Suppliers, COGS, COD Due Cash, P&amp;L Ledger.</p>
          </div>
          <div className="p-3 rounded bg-gray-950 border border-gray-800">
            <p className="font-bold text-sky-400 uppercase">Order Moderator</p>
            <p className="text-gray-400 mt-1">DM POS, Orders, Customers. No COGS or P&amp;L access.</p>
          </div>
          <div className="p-3 rounded bg-gray-950 border border-gray-800">
            <p className="font-bold text-purple-400 uppercase">Packer</p>
            <p className="text-gray-400 mt-1">Packing BOM, Couriers, Stock Movements. No COGS/P&amp;L.</p>
          </div>
        </div>
      </div>

      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6 overflow-x-auto">
        <h2 className="text-lg font-serif text-gray-100 mb-4">Active Staff Roles</h2>
        <table className="w-full text-xs text-left">
          <thead className="text-gray-500 border-b border-gray-800 uppercase">
            <tr>
              <th className="py-2 pr-4">Staff Member</th>
              <th className="py-2 pr-4">Email</th>
              <th className="py-2 pr-4">Staff Role</th>
              <th className="py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {staff.map((s) => (
              <tr key={s.user_id}>
                <td className="py-3 pr-4 text-gray-200 font-medium">{s.full_name || s.user_id.slice(0, 8)}</td>
                <td className="py-3 pr-4 text-gray-400">{s.email || '-'}</td>
                <td className="py-3 pr-4">
                  <select
                    disabled={!canManage || busyId === s.user_id}
                    value={s.staff_role || 'founder'}
                    onChange={(e) => updateStaffRole(s.user_id, e.target.value)}
                    className="bg-gray-950 border border-gray-700 rounded px-2.5 py-1.5 text-xs text-gray-200"
                  >
                    {STAFF_ROLES.map((r) => (
                      <option key={r} value={r}>{r}</option>
                    ))}
                  </select>
                </td>
                <td className="py-3">
                  <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 uppercase font-bold text-[10px]">
                    {s.is_active === false ? 'Inactive' : 'Active'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
