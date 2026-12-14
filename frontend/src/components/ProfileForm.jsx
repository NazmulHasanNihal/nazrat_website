import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { clearAuthCookies } from '../lib/authCookies';

export default function ProfileForm({ userId, userEmail, initialProfile }) {
  const [formData, setFormData] = useState({
    full_name: initialProfile?.full_name || '',
    phone: initialProfile?.phone || '',
    address: initialProfile?.address || '',
    city: initialProfile?.city || '',
  });
  const [avatarUrl, setAvatarUrl] = useState(initialProfile?.avatar_url || '');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const handleChange = (e) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const uploadAvatar = async (event) => {
    try {
      setUploading(true);
      setError('');
      
      if (!event.target.files || event.target.files.length === 0) {
        throw new Error('You must select an image to upload.');
      }

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      const fileName = `${userId}-${Math.random()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file);

      if (uploadError) {
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      setAvatarUrl(publicUrl);
      
      // Update profile immediately with new avatar
      const { error: updateError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl })
        .eq('id', userId);
        
      if (updateError) throw updateError;
      
      setSuccess('Avatar updated successfully!');
      setTimeout(() => setSuccess(''), 3000);
      
    } catch (error) {
      setError(error.message || 'Error uploading image. Did you create the public avatars bucket?');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Are you absolutely sure you want to delete your account? This action cannot be undone.')) {
      return;
    }
    
    setIsDeleting(true);
    setError('');
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const res = await fetch(`${import.meta.env.PUBLIC_SUPABASE_URL}/functions/v1/delete-account`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to delete account');
      }
      
      // Sign out to clear local state
      await supabase.auth.signOut();
      clearAuthCookies();
      window.location.href = '/';
    } catch (err) {
      setError(err.message || 'Error deleting account');
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { error: updateError } = await supabase
        .from('profiles')
        .update({
          full_name: formData.full_name,
          phone: formData.phone,
          address: formData.address,
          city: formData.city,
        })
        .eq('id', userId);

      if (updateError) throw updateError;
      setSuccess('Profile updated successfully!');
      
      // Force reload to update header and dashboard
      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err) {
      setError(err.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Avatar Upload Section */}
      <div className="flex flex-col sm:flex-row items-center gap-6 pb-8 border-b border-gray-100">
        <div className="relative group">
          <div className="w-24 h-24 rounded-full overflow-hidden bg-brand-forest/10 border-2 border-brand-forest/20 flex items-center justify-center">
            {avatarUrl ? (
              <img src={avatarUrl} alt="Avatar" loading="lazy" decoding="async" className="w-full h-full object-cover" />
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 text-brand-forest/40" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
              </svg>
            )}
          </div>
          <label className="absolute bottom-0 right-0 p-2 bg-white rounded-full border border-gray-200 shadow-sm cursor-pointer hover:bg-gray-50 hover:text-brand-forest transition-colors">
            {uploading ? (
              <svg className="animate-spin h-4 w-4 text-brand-forest" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-gray-500 group-hover:text-brand-forest" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
            )}
            <input 
              type="file" 
              className="hidden" 
              accept="image/*"
              onChange={uploadAvatar}
              disabled={uploading}
            />
          </label>
        </div>
        <div className="text-center sm:text-left">
          <h3 className="text-sm font-semibold text-gray-900 uppercase tracking-wider">Profile Picture</h3>
          <p className="text-xs text-gray-500 mt-1 max-w-sm">
            Upload a clear photo to personalize your Nazrat experience. JPEG or PNG, max 2MB.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-sm animate-fadeIn">
            {error}
          </div>
        )}
        {success && (
          <div className="p-3 bg-green-50 border border-green-200 text-green-700 text-sm rounded-sm animate-fadeIn">
            {success}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
              Full Name
            </label>
            <input
              name="full_name"
              value={formData.full_name}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors"
              placeholder="Enter your full name"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
              Phone Number
            </label>
            <input
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors"
              placeholder="+880 1XXX XXXXXX"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
            Email
          </label>
          <input
            value={userEmail}
            disabled
            className="w-full px-4 py-3 border border-gray-200 bg-gray-50 text-gray-500 text-sm cursor-not-allowed"
          />
          <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
        </div>

        <div>
          <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
            Shipping Address
          </label>
          <textarea
            name="address"
            value={formData.address}
            onChange={handleChange}
            rows={2}
            className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest focus:ring-1 focus:ring-brand-forest/20 transition-colors resize-none"
            placeholder="House #, Road #, Area"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold tracking-wider uppercase text-gray-500 mb-2">
            City
          </label>
          <select
            name="city"
            value={formData.city}
            onChange={handleChange}
            className="w-full px-4 py-3 border border-gray-300 bg-white text-gray-900 text-sm focus:outline-none focus:border-brand-forest cursor-pointer"
          >
            <option value="">Select city</option>
            <option value="Dhaka">Dhaka</option>
            <option value="Chittagong">Chittagong</option>
            <option value="Sylhet">Sylhet</option>
            <option value="Rajshahi">Rajshahi</option>
            <option value="Khulna">Khulna</option>
            <option value="Barishal">Barishal</option>
            <option value="Rangpur">Rangpur</option>
            <option value="Mymensingh">Mymensingh</option>
          </select>
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={loading}
            className="px-8 py-3 bg-brand-forest text-white font-semibold tracking-widest uppercase text-sm hover:bg-brand-gold transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Account Deletion */}
      <div className="pt-10 mt-10 border-t border-gray-100">
        <h3 className="text-sm font-semibold text-red-600 uppercase tracking-wider mb-2">Danger Zone</h3>
        <p className="text-xs text-gray-500 mb-4 max-w-xl">
          Permanently delete your account and all associated personal data. 
          Your past orders will be anonymized to comply with our financial record-keeping requirements.
          This action cannot be undone.
        </p>
        <button
          onClick={handleDeleteAccount}
          disabled={isDeleting}
          type="button"
          className="px-6 py-2.5 border border-red-200 text-red-600 font-semibold tracking-wider uppercase text-xs hover:bg-red-50 transition-colors duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isDeleting ? 'Deleting...' : 'Delete Account'}
        </button>
      </div>
    </div>
  );
}
