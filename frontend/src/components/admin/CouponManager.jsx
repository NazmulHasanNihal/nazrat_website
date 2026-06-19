import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function CouponManager() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    code: '',
    discount_type: 'percentage',
    discount_amount: '',
    max_uses: '',
    is_active: true
  });

  useEffect(() => {
    fetchCoupons();
  }, []);

  const fetchCoupons = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('coupons')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCoupons(data || []);
    } catch (err) {
      console.error('Error fetching coupons:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.code || !formData.discount_amount) return alert('Code and Amount are required.');

    try {
      setSaving(true);
      const payload = {
        code: formData.code.toUpperCase().replace(/\s+/g, ''),
        discount_type: formData.discount_type,
        discount_amount: Number(formData.discount_amount),
        max_uses: formData.max_uses ? Number(formData.max_uses) : null,
        is_active: formData.is_active
      };

      const { error } = await supabase.from('coupons').insert([payload]);
      if (error) throw error;
      
      setFormData({ code: '', discount_type: 'percentage', discount_amount: '', max_uses: '', is_active: true });
      setIsFormOpen(false);
      fetchCoupons();
    } catch (err) {
      alert('Error saving coupon: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (id, currentStatus) => {
    try {
      const { error } = await supabase
        .from('coupons')
        .update({ is_active: !currentStatus })
        .eq('id', id);

      if (error) throw error;
      setCoupons(coupons.map(c => c.id === id ? { ...c, is_active: !currentStatus } : c));
    } catch (err) {
      alert('Error updating status: ' + err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this coupon permanently?')) return;
    try {
      const { error } = await supabase.from('coupons').delete().eq('id', id);
      if (error) throw error;
      setCoupons(coupons.filter(c => c.id !== id));
    } catch (err) {
      alert('Error deleting coupon: ' + err.message);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Discount & Coupons</h2>
          <p className="text-xs text-gray-500 mt-1">Create promo codes to offer percentage or fixed discounts.</p>
        </div>
        <button 
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="bg-brand-gold text-gray-900 px-4 py-2 rounded-md text-sm font-bold tracking-wider hover:bg-[#AC8439] transition-colors"
        >
          {isFormOpen ? 'Cancel' : '+ New Coupon'}
        </button>
      </div>

      {isFormOpen && (
        <div className="p-6 bg-gray-800/50 border-b border-gray-800">
          <form onSubmit={handleSave} className="space-y-4 max-w-2xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Coupon Code</label>
                <input 
                  type="text" 
                  name="code"
                  value={formData.code}
                  onChange={handleChange}
                  placeholder="e.g. EID20" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold uppercase" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Discount Type</label>
                <select 
                  name="discount_type"
                  value={formData.discount_type}
                  onChange={handleChange}
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed">Fixed Amount (৳)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Discount Value</label>
                <input 
                  type="number" 
                  name="discount_amount"
                  value={formData.discount_amount}
                  onChange={handleChange}
                  placeholder={formData.discount_type === 'percentage' ? "e.g. 20" : "e.g. 500"} 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Max Uses (Leave blank for unlimited)</label>
                <input 
                  type="number" 
                  name="max_uses"
                  value={formData.max_uses}
                  onChange={handleChange}
                  placeholder="e.g. 100" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleChange} className="w-4 h-4 accent-brand-gold" />
                <span className="text-sm text-gray-300">Active Immediately</span>
              </label>
              <button 
                type="submit" 
                disabled={saving}
                className="bg-brand-forest text-white px-5 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-[#1A3A2A] transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Create Coupon'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-gray-500 text-sm">Loading coupons...</div>
        ) : coupons.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">No coupons found.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-900/50">
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Code</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Discount</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Usage</th>
                <th className="text-center py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-right py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {coupons.map((coupon) => (
                <tr key={coupon.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <span className="text-sm font-mono font-bold text-brand-gold bg-brand-gold/10 px-2 py-1 rounded border border-brand-gold/20">{coupon.code}</span>
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-200">
                    {coupon.discount_type === 'percentage' ? `${coupon.discount_amount}% OFF` : `৳${coupon.discount_amount} OFF`}
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400">
                    {coupon.usage_count} / {coupon.max_uses ? coupon.max_uses : '∞'}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <button 
                      onClick={() => handleToggleActive(coupon.id, coupon.is_active)}
                      className={`text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded transition-colors ${
                        coupon.is_active ? 'bg-green-500/10 text-green-400 hover:bg-green-500/20' : 'bg-red-500/10 text-red-400 hover:bg-red-500/20'
                      }`}
                    >
                      {coupon.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button 
                      onClick={() => handleDelete(coupon.id)}
                      className="text-gray-500 hover:text-red-400 text-sm font-medium transition-colors"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
