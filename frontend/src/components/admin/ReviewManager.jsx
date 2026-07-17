import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

export default function ReviewManager() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReviews();
  }, []);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const { data, error } = await sb
        .from('reviews')
        .select(`
          *,
          products ( title, image_url )
        `)
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setReviews(data || []);
    } catch (err) {
      console.error(err);
      alert('Error fetching reviews: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = async (id, newStatus) => {
    try {
      const { error } = await sb
        .from('reviews')
        .update({ status: newStatus })
        .eq('id', id);
      
      if (error) throw error;
      
      setReviews(prev => prev.map(r => r.id === id ? { ...r, status: newStatus } : r));
    } catch (err) {
      alert('Failed to update status');
    }
  };

  if (loading) return <div className="text-gray-400 p-10">Loading reviews...</div>;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-800 text-gray-400 uppercase text-xs tracking-wider">
            <tr>
              <th className="px-6 py-4 font-medium">Review & Product</th>
              <th className="px-6 py-4 font-medium">Rating</th>
              <th className="px-6 py-4 font-medium">Author</th>
              <th className="px-6 py-4 font-medium">Status</th>
              <th className="px-6 py-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-800">
            {reviews.map(review => (
              <tr key={review.id} className="hover:bg-gray-800/30">
                <td className="px-6 py-4">
                  <p className="text-gray-200 font-medium">{review.title}</p>
                  <p className="text-gray-400 text-xs mt-1 truncate max-w-xs">{review.content}</p>
                  <p className="text-brand-gold text-xs mt-2 truncate max-w-xs">{review.products?.title}</p>
                </td>
                <td className="px-6 py-4">
                  <div className="flex text-yellow-500">
                    {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                  </div>
                </td>
                <td className="px-6 py-4 text-gray-300">{review.author_name}</td>
                <td className="px-6 py-4">
                  <span className={`px-2 py-1 rounded text-xs font-bold uppercase tracking-wider ${
                    review.status === 'approved' ? 'bg-green-500/10 text-green-400' :
                    review.status === 'rejected' ? 'bg-red-500/10 text-red-400' :
                    'bg-yellow-500/10 text-yellow-400'
                  }`}>
                    {review.status || 'pending'}
                  </span>
                </td>
                <td className="px-6 py-4 text-right space-x-2">
                  {review.status !== 'approved' && (
                    <button onClick={() => updateStatus(review.id, 'approved')} className="text-green-400 hover:text-green-300 font-medium">Approve</button>
                  )}
                  {review.status !== 'rejected' && (
                    <button onClick={() => updateStatus(review.id, 'rejected')} className="text-red-400 hover:text-red-300 font-medium">Reject</button>
                  )}
                </td>
              </tr>
            ))}
            {reviews.length === 0 && (
              <tr>
                <td colSpan="5" className="px-6 py-10 text-center text-gray-500">No reviews found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
