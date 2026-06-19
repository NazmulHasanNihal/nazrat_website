import React, { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';

export default function ProductManager() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [formData, setFormData] = useState({
    id: '',
    title: '',
    price: '',
    description: '',
    image_url: '',
    sku: '',
    category: '',
    sub_category: '',
    is_new: false,
    colors: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      // Fetch products
      const { data: prodData, error: prodErr } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (prodErr) throw prodErr;
      setProducts(prodData || []);

      // Fetch categories for dropdown
      const { data: catData, error: catErr } = await supabase
        .from('categories')
        .select('slug, title, menu_data')
        .order('order_index', { ascending: true });
        
      if (catErr) throw catErr;
      setCategories(catData || []);

    } catch (err) {
      console.error('Error fetching data:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'category') {
        updated.sub_category = '';
      }
      // Auto-generate ID (slug) from title if empty
      if (name === 'title' && !prev.id) {
        updated.id = value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      }
      return updated;
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.id || !formData.price || !formData.category) {
      return alert('Title, ID, Price, and Category are required.');
    }

    // Process colors (comma separated string to array)
    let colorsArray = null;
    if (formData.colors && formData.colors.trim() !== '') {
      colorsArray = formData.colors.split(',').map(c => c.trim());
    }

    try {
      setSaving(true);
      
      const payload = {
        id: formData.id,
        title: formData.title,
        price: parseFloat(formData.price),
        description: formData.description,
        image_url: formData.image_url,
        sku: formData.sku,
        category: formData.category,
        sub_category: formData.sub_category,
        is_new: formData.is_new,
        colors: colorsArray
      };

      const { error } = await supabase.from('products').upsert([payload]);
      
      if (error) throw error;
      
      setFormData({ id: '', title: '', price: '', description: '', image_url: '', sku: '', category: '', sub_category: '', is_new: false, colors: '' });
      setIsFormOpen(false);
      fetchData();
    } catch (err) {
      alert('Error saving product: ' + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `products/${fileName}`;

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

  const handleEdit = (product) => {
    setFormData({
      id: product.id,
      title: product.title,
      price: product.price,
      description: product.description || '',
      image_url: product.image_url || '',
      sku: product.sku || '',
      category: product.category || '',
      sub_category: product.sub_category || '',
      is_new: product.is_new,
      colors: product.colors ? product.colors.join(', ') : ''
    });
    setIsFormOpen(true);
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this product?')) return;
    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      setProducts(products.filter(p => p.id !== id));
    } catch (err) {
      alert('Error deleting product: ' + err.message);
    }
  };

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-lg overflow-hidden">
      <div className="p-5 border-b border-gray-800 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold tracking-wider text-gray-100">Product Manager</h2>
          <p className="text-xs text-gray-500 mt-1">Manage your catalog, stock, and descriptions.</p>
        </div>
        <button 
          onClick={() => {
            setFormData({ id: '', title: '', price: '', description: '', image_url: '', sku: '', category: '', sub_category: '', is_new: false, colors: '' });
            setIsFormOpen(!isFormOpen);
          }}
          className="bg-brand-gold text-gray-900 px-4 py-2 rounded-md text-sm font-bold tracking-wider hover:bg-[#AC8439] transition-colors"
        >
          {isFormOpen ? 'Cancel' : '+ New Product'}
        </button>
      </div>

      {isFormOpen && (
        <div className="p-6 bg-gray-800/50 border-b border-gray-800">
          <form onSubmit={handleSave} className="space-y-4 max-w-4xl">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Product Title</label>
                <input 
                  type="text" 
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  placeholder="e.g. Midnight Silk Saree" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Product ID / Slug</label>
                <input 
                  type="text" 
                  name="id"
                  value={formData.id}
                  onChange={handleChange}
                  placeholder="e.g. saree-midnight" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Price (৳)</label>
                <input 
                  type="number" 
                  name="price"
                  value={formData.price}
                  onChange={handleChange}
                  placeholder="4500" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Category</label>
                <select 
                  name="category"
                  value={formData.category}
                  onChange={handleChange}
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map(c => (
                    <option key={c.slug} value={c.slug}>{c.title}</option>
                  ))}
                </select>
              </div>
              
              {(() => {
                let availableSubcategories = [];
                if (formData.category) {
                  const selectedCat = categories.find(c => c.slug === formData.category);
                  if (selectedCat && selectedCat.menu_data) {
                    let menuData = selectedCat.menu_data;
                    if (typeof menuData === 'string') {
                      try { menuData = JSON.parse(menuData); } catch (e) {}
                    }
                    if (menuData) {
                      if (menuData.is_mega) {
                        menuData.groups?.forEach(g => {
                          if (g.items) availableSubcategories.push(...g.items);
                        });
                      } else if (menuData.items) {
                        availableSubcategories.push(...menuData.items);
                      }
                    }
                  }
                }

                if (availableSubcategories.length === 0) return null;

                return (
                  <div>
                    <label className="block text-xs font-medium text-gray-400 mb-1">Sub Category</label>
                    <select 
                      name="sub_category"
                      value={formData.sub_category}
                      onChange={handleChange}
                      className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                    >
                      <option value="">None / Main Category Only</option>
                      {availableSubcategories.map(sc => (
                        <option key={sc} value={sc}>{sc}</option>
                      ))}
                    </select>
                  </div>
                );
              })()}
              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">SKU (Optional)</label>
                <input 
                  type="text" 
                  name="sku"
                  value={formData.sku}
                  onChange={handleChange}
                  placeholder="NZR-SAR-001" 
                  className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Product Image</label>
              {formData.image_url ? (
                <div className="relative w-32 h-40 rounded bg-gray-800 overflow-hidden border border-gray-700 group">
                  <img src={formData.image_url} alt="Preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <button 
                      type="button" 
                      onClick={handleImageDelete}
                      disabled={uploading}
                      className="text-xs bg-red-600/90 hover:bg-red-500 text-white px-3 py-1.5 rounded font-medium"
                    >
                      {uploading ? 'Removing...' : 'Remove'}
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
              <label className="block text-xs font-medium text-gray-400 mb-1">Description</label>
              <textarea 
                name="description"
                value={formData.description}
                onChange={handleChange}
                rows={3}
                placeholder="Product description..." 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold" 
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-400 mb-1">Colors (Tailwind classes, comma separated)</label>
              <input 
                type="text" 
                name="colors"
                value={formData.colors}
                onChange={handleChange}
                placeholder="e.g. bg-blue-900, bg-black" 
                className="w-full bg-gray-900 border border-gray-700 rounded-md px-3 py-2 text-sm text-gray-200 focus:border-brand-gold font-mono" 
              />
            </div>
            
            <div className="flex items-center justify-between pt-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" name="is_new" checked={formData.is_new} onChange={handleChange} className="w-4 h-4 accent-brand-gold" />
                <span className="text-sm text-gray-300">Mark as "What's New"</span>
              </label>
              <button 
                type="submit" 
                disabled={saving}
                className="bg-brand-forest text-white px-5 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-[#1A3A2A] transition-colors disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="overflow-x-auto">
        {loading ? (
          <div className="p-10 text-center text-gray-500 text-sm">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="p-10 text-center text-gray-500 text-sm">No products found.</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-900/50">
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Product</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Price</th>
                <th className="text-left py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Category</th>
                <th className="text-right py-4 px-6 text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-800/50">
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-gray-800/30 transition-colors">
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      {product.image_url ? (
                        <div className="w-12 h-16 rounded bg-gray-800 overflow-hidden flex-shrink-0">
                          <img src={product.image_url} alt={product.title} className="w-full h-full object-cover" />
                        </div>
                      ) : (
                        <div className="w-12 h-16 rounded bg-gray-800 flex items-center justify-center flex-shrink-0 text-gray-600">
                          N/A
                        </div>
                      )}
                      <div>
                        <span className="text-sm font-medium text-gray-200 block">{product.title}</span>
                        <span className="text-xs text-gray-500 font-mono block mt-0.5">SKU: {product.sku || 'N/A'}</span>
                        {product.is_new && <span className="inline-block mt-1 text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded bg-brand-gold/10 text-brand-gold">New Arrival</span>}
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-sm text-brand-forest font-medium">
                    ৳ {product.price}
                  </td>
                  <td className="py-4 px-6 text-sm text-gray-400 capitalize">
                    {product.category}
                    {product.sub_category && <span className="block text-xs text-gray-500 mt-0.5">{product.sub_category}</span>}
                  </td>
                  <td className="py-4 px-6 text-right space-x-3">
                    <button 
                      onClick={() => handleEdit(product)}
                      className="text-brand-gold hover:text-[#AC8439] text-sm font-medium transition-colors"
                    >
                      Edit
                    </button>
                    <button 
                      onClick={() => handleDelete(product.id)}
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
