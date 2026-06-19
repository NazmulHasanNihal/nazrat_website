import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function CustomerManager() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCustomers();
  }, []);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      // Fetch profiles
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCustomers(data || []);
    } catch (err) {
      console.error('Error fetching customers:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handlePointsChange = async (id, currentPoints, amount) => {
    try {
      const newPoints = Math.max(0, currentPoints + amount);
      const { error } = await supabase
        .from('profiles')
        .update({ points: newPoints })
        .eq('id', id);

      if (error) throw error;
      
      setCustomers(customers.map(c => 
        c.id === id ? { ...c, points: newPoints } : c
      ));
    } catch (err) {
      alert('Error updating points: ' + err.message);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Customer Directory</h2>
          <p className="text-xs text-gray-500 mt-1">Manage registered users and their loyalty points.</p>
        </div>
      </div>

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-gray-500 text-sm">Loading customers...</div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">No customers found.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-900/50">
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Customer</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Role</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Joined</th>
                <th className="text-center py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Loyalty Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {customers.map((customer) => (
                <tr key={customer.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-brand-forest/20 text-brand-gold flex items-center justify-center font-bold text-xs border border-brand-forest">
                        {(customer.full_name || 'U').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <span className="text-sm font-medium text-gray-200 block">{customer.full_name || 'Anonymous User'}</span>
                        <span className="text-xs text-gray-500">{customer.id.substring(0, 8)}...</span>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className={`text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded ${
                      customer.role === 'admin' ? 'bg-brand-gold/10 text-brand-gold' : 'bg-gray-800 text-gray-400'
                    }`}>
                      {customer.role || 'user'}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400">
                    {new Date(customer.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <div className="flex items-center justify-center gap-3">
                      <button 
                        onClick={() => handlePointsChange(customer.id, customer.points || 0, -50)}
                        className="w-6 h-6 rounded-full bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700 flex items-center justify-center"
                      >-</button>
                      <span className="text-sm font-bold text-brand-gold min-w-[3rem]">{customer.points || 0}</span>
                      <button 
                        onClick={() => handlePointsChange(customer.id, customer.points || 0, 50)}
                        className="w-6 h-6 rounded-full bg-gray-800 text-gray-400 hover:text-white hover:bg-gray-700 flex items-center justify-center"
                      >+</button>
                    </div>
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
