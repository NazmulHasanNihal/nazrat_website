import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

export default function PostsManager() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    id: '',
    title: '',
    image_url: '',
    content: '',
    status: 'Draft',
    author: ''
  });

  useEffect(() => {
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      setLoading(true);
      const { data, error } = await sb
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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.content) {
      return alert('Title and Content are required.');
    }

    try {
      setSaving(true);
      
      const payload = {
        title: formData.title,
        image_url: formData.image_url,
        content: formData.content,
        status: formData.status,
        author: formData.author
      };

      if (formData.id) {
        payload.id = formData.id;
      }

      const { error } = await sb.from('posts').upsert([payload]);
      
      if (error) throw error;
      
      setFormData({ id: '', title: '', image_url: '', content: '', status: 'Draft', author: '' });
      setIsFormOpen(false);
      fetchPosts();
    } catch (err) {
      alert('Error saving post: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (post) => {
    setFormData({
      id: post.id,
      title: post.title,
      image_url: post.image_url || '',
      content: post.content || '',
      status: post.status || 'Draft',
      author: post.author || ''
    });
    setIsFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this post?')) return;
    try {
      const { error } = await sb.from('posts').delete().eq('id', id);
      if (error) throw error;
      setPosts(posts.filter(p => p.id !== id));
    } catch (err) {
      alert('Error deleting post: ' + err.message);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Posts & Lookbooks</h2>
          <p className="text-xs text-gray-500 mt-1">Manage your blog articles, fashion news, and style lookbooks.</p>
        </div>
        <button 
          onClick={() => {
            setFormData({ id: '', title: '', image_url: '', content: '', status: 'Draft', author: '' });
            setIsFormOpen(!isFormOpen);
          }}
          className="bg-brand-gold text-gray-900 px-4 py-2 rounded-md text-sm font-bold tracking-wider hover:bg-[#AC8439] transition-colors"
        >
          {isFormOpen ? 'Cancel' : '+ New Post'}
        </button>
      </div>

      {isFormOpen && (
        <div className="p-6 bg-gray-800/50 border-b border-gray-800">
          <form onSubmit={handleSave} className="space-y-4 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Post Title</label>
                <input 
                  type="text" 
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Summer Eid Collection 2026" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Author Name (Optional)</label>
                <input 
                  type="text" 
                  name="author"
                  value={formData.author}
                  onChange={handleChange}
                  placeholder="e.g. Nazmul" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Cover Image URL</label>
              <input 
                type="text" 
                name="image_url"
                value={formData.image_url}
                onChange={handleChange}
                placeholder="https://..." 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Article Content (Markdown or Text)</label>
              <textarea 
                name="content"
                value={formData.content}
                onChange={handleChange}
                rows={8}
                placeholder="Write your article here..." 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                required
              />
            </div>
            
            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-4">
                <label className="block text-xs font-medium text-gray-400">Status:</label>
                <select 
                  name="status"
                  value={formData.status}
                  onChange={handleChange}
                  className="bg-gray-900 border border-gray-700 rounded-md px-3 py-1.5 text-sm text-gray-200 focus:border-brand-gold" 
                >
                  <option value="Draft">Draft</option>
                  <option value="Published">Published</option>
                </select>
              </div>
              <button 
                type="submit" 
                disabled={saving}
                className="bg-brand-forest text-white px-5 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-[#1A3A2A] transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Post'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-gray-500 text-sm">Loading posts...</div>
        ) : posts.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">No posts found.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-900/50">
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Title</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="text-center py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="text-right py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {posts.map((post) => (
                <tr key={post.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <p className="text-sm font-medium text-gray-200 line-clamp-1">{post.title}</p>
                    {post.author && <p className="text-xs text-gray-500 mt-0.5">By {post.author}</p>}
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400">
                    {new Date(post.created_at).toLocaleDateString()}
                  </td>
                  <td className="py-4 px-6 text-center">
                    <span className={`inline-block text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded ${post.status === 'Published' ? 'bg-green-500/10 text-green-400' : 'bg-gray-500/10 text-gray-400'}`}>
                      {post.status}
                    </span>
                  </td>
                  <td className="py-4 px-6 text-right space-x-3">
                    <button 
                      onClick={() => handleEdit(post)}
                      className="text-brand-gold hover:text-[#AC8439] text-sm font-medium transition-colors"
                    >
                      Edit
                    </button>
                    <button 
                      onClick={() => handleDelete(post.id)}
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
