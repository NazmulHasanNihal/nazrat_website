import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function PostManager() {
  const [posts, setPosts] = useState([]);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [formData, setFormData] = useState({
    title: '',
    image_url: '',
    content: '',
    status: 'Published'
  });

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (error) throw error;
      setPosts(data || []);
    } catch (err) {
      console.error('Error fetching posts:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const [uploading, setUploading] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `posts/${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('uploads')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from('uploads').getPublicUrl(filePath);
      
      setFormData(prev => ({ ...prev, image_url: data.publicUrl }));
    } catch (error) {
      alert('Error uploading image: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleImageDelete = async () => {
    if (!formData.image_url) return;
    if (!formData.image_url.includes('supabase.co/storage/v1/object/public/uploads/')) {
      setFormData(prev => ({ ...prev, image_url: '' }));
      return;
    }
    
    try {
      setUploading(true);
      const filePath = formData.image_url.split('/uploads/')[1];
      if (filePath) {
        const { error } = await supabase.storage.from('uploads').remove([filePath]);
        if (error) throw error;
      }
      setFormData(prev => ({ ...prev, image_url: '' }));
    } catch (error) {
      alert('Error deleting image: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (status) => {
    try {
      setSaving(true);
      const { error } = await supabase
        .from('posts')
        .insert([{
          ...formData,
          status,
          author: 'Admin'
        }]);

      if (error) throw error;
      
      // Reset and refresh
      setFormData({ title: '', image_url: '', content: '', status: 'Published' });
      setIsFormOpen(false);
      fetchPosts();
    } catch (err) {
      alert('Error saving post: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this post?')) return;
    try {
      const { error } = await supabase.from('posts').delete().eq('id', id);
      if (error) throw error;
      fetchPosts();
    } catch (err) {
      alert('Error deleting post: ' + err.message);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Posts & Announcements</h2>
          <p className="text-xs text-gray-500 mt-1">Manage your blog posts, news, and store announcements.</p>
        </div>
        <button 
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="bg-brand-gold text-gray-900 px-4 py-2 rounded-md text-sm font-bold tracking-wider hover:bg-yellow-500 transition-colors"
        >
          {isFormOpen ? 'Cancel' : '+ Add New Post'}
        </button>
      </div>

      {/* Form Area */}
      {isFormOpen && (
        <div className="p-6 bg-gray-800/50 border-b border-gray-800">
          <form className="space-y-4 max-w-3xl">
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Post Title</label>
              <input 
                type="text" 
                name="title"
                value={formData.title}
                onChange={handleChange}
                placeholder="e.g. Huge Eid Sale Coming Soon!" 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-4 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-brand-gold" 
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Featured Image</label>
              {formData.image_url ? (
                <div className="relative w-full h-40 rounded bg-gray-800 overflow-hidden border border-gray-700 group">
                  <img src={formData.image_url} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      type="button" 
                      onClick={handleImageDelete}
                      disabled={uploading}
                      className="text-xs bg-red-600/90 hover:bg-red-500 text-white px-3 py-1.5 rounded font-medium"
                    >
                      {uploading ? 'Removing...' : 'Remove Image'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center w-full">
                  <label className={`flex flex-col items-center justify-center w-full h-32 border-2 border-gray-700 border-dashed rounded-lg cursor-pointer bg-gray-900/50 hover:bg-gray-800 hover:border-brand-gold transition-colors ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <svg className="w-8 h-8 mb-3 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"></path></svg>
                      <p className="mb-2 text-sm text-gray-400 font-medium">{uploading ? 'Uploading...' : 'Click to upload'}</p>
                      <p className="text-xs text-gray-500">SVG, PNG, JPG or WEBP</p>
                    </div>
                    <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} disabled={uploading} />
                  </label>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Content</label>
              <textarea 
                rows={6} 
                name="content"
                value={formData.content}
                onChange={handleChange}
                placeholder="Write your post content here..." 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-4 py-2.5 text-sm text-gray-200 focus:outline-none focus:border-brand-gold"
              ></textarea>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button 
                type="button" 
                disabled={saving}
                onClick={() => handleSave('Draft')}
                className="px-5 py-2 text-sm text-gray-400 hover:text-white font-medium"
              >
                Save as Draft
              </button>
              <button 
                type="button" 
                disabled={saving}
                onClick={() => handleSave('Published')}
                className="bg-brand-forest text-white px-5 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Publish Post'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-gray-500 text-sm">Loading posts...</div>
        ) : posts.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">No posts found. Create your first announcement!</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-900/50">
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Author</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-right py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {posts.map((post) => (
                <tr key={post.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <span className="text-sm font-medium text-gray-200">{post.title}</span>
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400">{post.author}</td>
                  <td className="py-4 px-6 text-sm text-gray-400">
                    {new Date(post.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-6">
                    <span className={`text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded ${
                      post.status === 'Published' ? 'bg-green-500/10 text-green-400' : 'bg-yellow-500/10 text-yellow-400'
                    }`}>
                      {post.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button 
                      onClick={() => handleDelete(post.id)}
                      className="text-red-400 hover:text-red-300 text-sm font-medium"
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
