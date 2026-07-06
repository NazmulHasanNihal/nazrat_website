import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function ProductForm({ product = null, onSuccess }) {
  const isEdit = !!product;
  
  const [formData, setFormData] = useState({
    title: product?.title || '',
    slug: product?.slug || '',
    price: product?.price || '',
    description: product?.description || '',
    image_url: product?.image_url || '',
    sku: product?.sku || '',
    tag: product?.tag || '',
    material: product?.material || 'Cotton',
    in_stock: product?.in_stock ?? true,
    stock: product?.stock ?? 10,
    allow_preorder: product?.allow_preorder ?? false,
  });
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const generateSlug = (title) => {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    const newValue = type === 'checkbox' ? checked : value;
    
    setFormData(prev => {
      const updated = { ...prev, [name]: newValue };
      // Auto-generate slug from title
      if (name === 'title' && !isEdit) {
        updated.slug = generateSlug(value);
      }
      return updated;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (isEdit) {
        const { error: updateError } = await supabase
          .from('products')
          .update(formData)
          .eq('id', product.id);
        
        if (updateError) throw updateError;
        setSuccess('Product updated successfully!');
      } else {
        const { error: insertError } = await supabase
          .from('products')
          .insert([formData]);
        
        if (insertError) throw insertError;
        setSuccess('Product created successfully!');
        
        // Reset form
        setFormData({
          title: '', slug: '', price: '', description: '',
          image_url: '', sku: '', tag: '', material: 'Cotton', in_stock: true,
          stock: 10, allow_preorder: false
        });
      }

      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 text-sm rounded-md">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-green-500/10 border border-green-500/20 text-green-400 text-sm rounded-md">
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Title *</label>
          <input
            name="title"
            value={formData.title}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Slug *</label>
          <input
            name="slug"
            value={formData.slug}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Price (৳) *</label>
          <input
            name="price"
            value={formData.price}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">SKU</label>
          <input
            name="sku"
            value={formData.sku}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Material</label>
          <select
            name="material"
            value={formData.material}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold cursor-pointer"
          >
            <option value="Cotton">Cotton</option>
            <option value="Georgette">Georgette</option>
            <option value="Muslin">Muslin</option>
            <option value="Silk">Silk</option>
            <option value="Chiffon">Chiffon</option>
            <option value="Linen">Linen</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Description</label>
        <textarea
          name="description"
          value={formData.description}
          onChange={handleChange}
          rows={3}
          className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20 resize-none"
        />
      </div>

      <div>
        <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Image URL</label>
        <input
          name="image_url"
          value={formData.image_url}
          onChange={handleChange}
          className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20"
          placeholder="https://..."
        />
        {formData.image_url && (
          <div className="mt-2 w-20 h-24 bg-gray-800 rounded-md overflow-hidden border border-gray-700">
            <img src={formData.image_url} alt="Preview" className="w-full h-full object-cover" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Tag</label>
          <select
            name="tag"
            value={formData.tag}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold cursor-pointer"
          >
            <option value="">No Tag</option>
            <option value="New Arrival">New Arrival</option>
            <option value="Bestseller">Bestseller</option>
            <option value="Premium">Premium</option>
            <option value="Wedding">Wedding</option>
            <option value="Sale">Sale</option>
          </select>
        </div>
        <div className="flex items-end gap-6">
          <label className="flex items-center gap-2 cursor-pointer py-2.5">
            <input
              type="checkbox"
              name="in_stock"
              checked={formData.in_stock}
              onChange={handleChange}
              className="w-4 h-4 accent-brand-gold rounded"
            />
            <span className="text-sm text-gray-300">In Stock</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer py-2.5">
            <input
              type="checkbox"
              name="allow_preorder"
              checked={formData.allow_preorder}
              onChange={handleChange}
              className="w-4 h-4 accent-brand-gold rounded"
            />
            <span className="text-sm text-gray-300">Allow Pre-Order</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className="block text-xs font-medium text-gray-400 uppercase tracking-wider mb-1.5">Stock Quantity</label>
          <input
            type="number"
            name="stock"
            value={formData.stock}
            onChange={handleChange}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 text-gray-200 text-sm rounded-md focus:outline-none focus:border-brand-gold focus:ring-1 focus:ring-brand-gold/20"
          />
        </div>
      </div>

      <div className="pt-4 border-t border-gray-800 flex gap-3">
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 bg-brand-gold text-gray-950 font-semibold text-sm tracking-wider uppercase rounded-md hover:bg-brand-gold/90 transition-colors disabled:opacity-50"
        >
          {loading ? 'Saving...' : (isEdit ? 'Update Product' : 'Create Product')}
        </button>
      </div>
    </form>
  );
}
