import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

export default function CategoryManager() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    image_url: '',
    is_mega: false,
    menu_data: ''
  });

  useEffect(() => {
    fetchCategories();
  }, []);

  const fetchCategories = async () => {
    try {
      setLoading(true);
      const { data, error } = await sb
        .from('categories')
        .select('*')
        .order('order_index', { ascending: true })
        .order('created_at', { ascending: false });

      if (error) throw error;
      setCategories(data || []);
    } catch (err) {
      console.error('Error fetching categories:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'title' && !prev.title) {
        updated.slug = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      }
      return updated;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.slug) return alert('Title and Slug are required.');

    let parsedMenuData = null;
    if (formData.menu_data) {
      try {
        parsedMenuData = JSON.parse(formData.menu_data);
      } catch (err) {
        return alert('Menu Data must be valid JSON.');
      }
    }

    try {
      setSaving(true);
      const { error } = await sb.from('categories').insert([{
        title: formData.title,
        slug: formData.slug,
        image_url: formData.image_url,
        is_mega: formData.is_mega,
        menu_data: parsedMenuData
      }]);
      if (error) throw error;
      
      setFormData({ title: '', slug: '', image_url: '', is_mega: false, menu_data: '' });
      setIsFormOpen(false);
      fetchCategories();
    } catch (err) {
      alert('Error saving category: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this category?')) return;
    try {
      const { error } = await sb.from('categories').delete().eq('id', id);
      if (error) throw error;
      setCategories(categories.filter(c => c.id !== id));
    } catch (err) {
      alert('Error deleting category: ' + err.message);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Categories & Menus</h2>
          <p className="text-xs text-gray-500 mt-1">Manage product collections and the top navigation Mega Menu.</p>
        </div>
        <button 
          onClick={() => setIsFormOpen(!isFormOpen)}
          className="bg-brand-gold text-gray-900 px-4 py-2 rounded-md text-sm font-bold tracking-wider hover:bg-[#AC8439] transition-colors"
        >
          {isFormOpen ? 'Cancel' : '+ New Category'}
        </button>
      </div>

      {isFormOpen && (
        <div className="p-6 bg-gray-800/50 border-b border-gray-800">
          <form onSubmit={handleSave} className="space-y-4 max-w-3xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Category Title</label>
                <input 
                  type="text" 
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Traditional" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">URL Slug</label>
                <input 
                  type="text" 
                  name="slug"
                  value={formData.slug}
                  onChange={handleChange}
                  placeholder="e.g. traditional" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Menu Image URL (Optional)</label>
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
              <label className="block text-xs font-medium text-gray-400 mb-1">Menu Data (JSON format)</label>
              <textarea 
                name="menu_data"
                value={formData.menu_data}
                onChange={handleChange}
                rows={4}
                placeholder='{"groups": [{"title": "Tops", "items": ["Kurtis"]}]}' 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold font-mono" 
              />
            </div>
            
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="is_mega" checked={formData.is_mega} onChange={handleChange} className="w-4 h-4 accent-brand-gold" />
                <span className="text-sm text-gray-300">Show in Mega Menu</span>
              </label>
              <button 
                type="submit" 
                disabled={saving}
                className="bg-brand-forest text-white px-5 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-[#1A3A2A] transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Create Category'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-gray-500 text-sm">Loading categories...</div>
        ) : categories.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">No categories found in database.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-900/50">
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Slug</th>
                <th className="text-center py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Mega Menu</th>
                <th className="text-right py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {categories.map((category) => (
                <tr key={category.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      {category.image_url ? (
                        <div className="w-10 h-10 rounded bg-gray-800 overflow-hidden flex-shrink-0">
                          <img src={category.image_url} alt={category.title} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-10 h-10 rounded bg-gray-800 flex items-center justify-center flex-shrink-0 text-gray-600">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                      <span className="text-sm font-medium text-gray-200">{category.title}</span>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400 font-mono">
                    /{category.slug}
                  </td>
                  <td className="py-4 px-6 text-center">
                    {category.is_mega ? (
                      <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded bg-brand-gold/10 text-brand-gold border border-brand-gold/20">Active</span>
                    ) : (
                      <span className="text-[10px] font-bold tracking-wider uppercase px-2 py-1 rounded bg-gray-800 text-gray-500">Hidden</span>
                    )}
                  </td>
                  <td className="py-4 px-6 text-right">
                    <button 
                      onClick={() => handleDelete(category.id)}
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
