import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

export default function CouponsManager() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    id: '',
    code: '',
    discount_type: 'percentage',
    discount_amount: '',
    is_active: true,
    usage_limit: ''
  });

  useEffect(() => {
    fetchCoupons();
  }, []);

  const fetchCoupons = async () => {
    try {
      setLoading(true);
      const { data, error } = await sb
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
      [name]: type === 'checkbox' ? checked : (name === 'code' ? value.toUpperCase().replace(/\s/g, '') : value)
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.code || !formData.discount_amount) {
      return alert('Code and Discount Amount are required.');
    }

    try {
      setSaving(true);
      
      const payload = {
        code: formData.code,
        discount_type: formData.discount_type,
        discount_amount: parseFloat(formData.discount_amount),
        is_active: formData.is_active,
        usage_limit: formData.usage_limit ? parseInt(formData.usage_limit) : null
      };

      if (formData.id) {
        payload.id = formData.id;
      }

      const { error } = await sb.from('coupons').upsert([payload]);
      
      if (error) throw error;
      
      setFormData({ id: '', code: '', discount_type: 'percentage', discount_amount: '', is_active: true, usage_limit: '' });
      setIsFormOpen(false);
      fetchCoupons();
    } catch (err) {
      alert('Error saving coupon: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (coupon) => {
    setFormData({
      id: coupon.id,
      code: coupon.code,
      discount_type: coupon.discount_type,
      discount_amount: coupon.discount_amount,
      is_active: coupon.is_active,
      usage_limit: coupon.usage_limit || ''
    });
    setIsFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this coupon?')) return;
    try {
      const { error } = await sb.from('coupons').delete().eq('id', id);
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
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Coupons Engine</h2>
          <p className="text-xs text-gray-500 mt-1">Create discount codes for marketing campaigns.</p>
        </div>
        <button 
          onClick={() => {
            setFormData({ id: '', code: '', discount_type: 'percentage', discount_amount: '', is_active: true, usage_limit: '' });
            setIsFormOpen(!isFormOpen);
          }}
          className="bg-brand-gold text-gray-900 px-4 py-2 rounded-md text-sm font-bold tracking-wider hover:bg-yellow-500 transition-colors"
        >
          {isFormOpen ? 'Cancel' : '+ New Coupon'}
        </button>
      </div>

      {isFormOpen && (
        <div className="p-6 bg-gray-800/50 border-b border-gray-800">
          <form onSubmit={handleSave} className="space-y-4 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Coupon Code</label>
                <input 
                  type="text" 
                  name="code"
                  value={formData.code}
                  onChange={handleChange}
                  placeholder="e.g. EID25" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold font-mono uppercase" 
                  required
                />
              </div>
              <div className="flex gap-4">
                <div className="w-1/3">
                  <label className="block text-xs font-medium text-gray-400 mb-1">Type</label>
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
                <div className="w-2/3">
                  <label className="block text-xs font-medium text-gray-400 mb-1">Discount Amount</label>
                  <input 
                    type="number" 
                    name="discount_amount"
                    value={formData.discount_amount}
                    onChange={handleChange}
                    placeholder={formData.discount_type === 'percentage' ? "25" : "500"} 
                    className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                    required
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Usage Limit (Optional)</label>
                <input 
                  type="number" 
                  name="usage_limit"
                  value={formData.usage_limit}
                  onChange={handleChange}
                  placeholder="e.g. 100 uses" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                />
              </div>
            </div>
            
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="is_active" checked={formData.is_active} onChange={handleChange} className="w-4 h-4 accent-brand-gold" />
                <span className="text-sm text-gray-300">Active</span>
              </label>
              <button 
                type="submit" 
                disabled={saving}
                className="bg-brand-forest text-white px-5 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Coupon'}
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
                <th className="text-center py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Usage</th>
                <th className="text-center py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-right py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {coupons.map((coupon) => (
                <tr key={coupon.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <span className="font-mono text-brand-gold font-bold px-2 py-1 bg-brand-gold/10 rounded">{coupon.code}</span>
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-200">
                    {coupon.discount_type === 'percentage' ? `${coupon.discount_amount}%` : `৳ ${coupon.discount_amount}`} Off
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400 text-center">
                    {coupon.used_count} {coupon.usage_limit ? `/ ${coupon.usage_limit}` : 'uses'}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <span className={`inline-block text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded ${coupon.is_active ? 'bg-green-500/10 text-green-400' : 'bg-red-500/10 text-red-400'}`}>
                      {coupon.is_active ? 'Active' : 'Disabled'}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right space-x-3">
                    <button 
                      onClick={() => handleEdit(coupon)}
                      className="text-brand-gold hover:text-yellow-400 text-sm font-medium transition-colors"
                    >
                      Edit
                    </button>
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
