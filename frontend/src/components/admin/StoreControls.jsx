import React, { useState, useEffect } from 'react';
import { getBrowserAuthClient } from '../../lib/supabase';
const sb = getBrowserAuthClient();

export default function StoreControls() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [settings, setSettings] = useState({
    announcement_text: '',
    maintenance_mode: false,
    show_whats_new: true,
    hero_sliders: [],
    social_links: {
      facebook: 'https://www.facebook.com/nazratshop',
      instagram: 'https://www.instagram.com/nazratshop',
      threads: 'https://www.threads.com/@nazratshop',
      tiktok: 'https://www.tiktok.com/@nazratshop',
      email: 'nazratshop@gmail.com'
    }
  });

  const [newSlider, setNewSlider] = useState({
    image_url: '',
    heading: '',
    subtext: ''
  });
  const [uploading, setUploading] = useState(false);

  const handleSliderImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    try {
      setUploading(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
      const filePath = `sliders/${fileName}`;

      const { error: uploadError } = await sb.storage
        .from('uploads')
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { data } = sb.storage.from('uploads').getPublicUrl(filePath);
      
      setNewSlider(prev => ({ ...prev, image_url: data.publicUrl }));
    } catch (error) {
      alert('Error uploading image: ' + error.message);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const { data, error } = await sb
        .from('store_settings')
        .select('*')
        .eq('id', 1)
        .single();
        
      if (error && error.code !== 'PGRST116') throw error; // Ignore 0 rows error initially
      
      if (data) {
        setSettings({
          ...data,
          social_links: data.social_links || {
            facebook: 'https://www.facebook.com/nazratshop',
            instagram: 'https://www.instagram.com/nazratshop',
            threads: 'https://www.threads.com/@nazratshop',
            tiktok: 'https://www.tiktok.com/@nazratshop',
            email: 'nazratshop@gmail.com'
          }
        });
      }
    } catch (err) {
      console.error('Error fetching settings:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (updatedSettings) => {
    try {
      setSaving(true);
      const { error } = await sb
        .from('store_settings')
        .upsert({ id: 1, ...updatedSettings });

      if (error) throw error;
      setSettings(updatedSettings);
      alert('Settings updated successfully!');
    } catch (err) {
      if (err.message && (err.message.includes('social_links') || err.message.includes('column'))) {
        alert('Failed to save settings: The "social_links" column does not exist in your store_settings table. Please run the SQL migration (sb/schema_v5_socials.sql) in your Supabase SQL Editor first!');
      } else {
        alert('Error saving settings: ' + err.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleTextChange = (e) => {
    setSettings(prev => ({ ...prev, announcement_text: e.target.value }));
  };

  const saveAnnouncement = () => {
    handleUpdate(settings);
  };

  const toggleFeature = (feature) => {
    const updatedSettings = { ...settings, [feature]: !settings[feature] };
    handleUpdate(updatedSettings);
  };

  const handleAddSlider = () => {
    if (!newSlider.image_url) return alert('Image URL is required');
    const updatedSliders = [...(settings.hero_sliders || []), newSlider];
    handleUpdate({ ...settings, hero_sliders: updatedSliders });
    setNewSlider({ image_url: '', heading: '', subtext: '' });
  };

  const handleDeleteSlider = (index) => {
    const updatedSliders = settings.hero_sliders.filter((_, i) => i !== index);
    handleUpdate({ ...settings, hero_sliders: updatedSliders });
  };

  if (loading) {
    return <div className="text-gray-400 p-10">Loading store controls...</div>;
  }

  return (
    <div className="space-y-6">
      
      {/* Announcement Bar Control */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-100 mb-1">Global Announcement Bar</h3>
        <p className="text-xs text-gray-500 mb-4">This text appears at the very top of your website on every page.</p>
        
        <div className="flex gap-4">
          <input 
            type="text" 
            value={settings.announcement_text || ''}
            onChange={handleTextChange}
            placeholder="e.g. 🎉 FREE NATIONWIDE SHIPPING 🎉"
            className="flex-1 bg-gray-800 border border-gray-700 rounded-md px-4 py-2 text-sm text-brand-gold focus:outline-none focus:border-brand-forest"
          />
          <button 
            onClick={saveAnnouncement}
            disabled={saving}
            className="bg-brand-forest text-white px-6 py-2 rounded-md text-sm font-bold tracking-wide hover:bg-emerald-700 transition-colors disabled:opacity-50"
          >
            {saving ? 'Updating...' : 'Update'}
          </button>
        </div>
      </div>

      {/* Hero Slider Management */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-100 mb-1">Hero Sliders</h3>
            <p className="text-xs text-gray-500">Manage the large auto-playing images on your homepage.</p>
          </div>
        </div>

        <div className="space-y-4">
          {/* New Slider Form */}
          <div className="flex gap-4 items-end bg-gray-800/30 p-4 rounded-md border border-gray-700 border-dashed">
            <div className="flex-1 max-w-[120px]">
               <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1">New Image</label>
               {newSlider.image_url ? (
                 <div className="w-full h-10 bg-gray-800 rounded overflow-hidden relative group">
                   <img src={newSlider.image_url} className="w-full h-full object-cover" />
                   <button onClick={() => setNewSlider({...newSlider, image_url: ''})} className="absolute inset-0 bg-red-500/80 text-white text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">X</button>
                 </div>
               ) : (
                 <label className={`block w-full h-10 border border-gray-700 rounded bg-gray-900 cursor-pointer hover:bg-gray-800 flex items-center justify-center text-xs text-gray-400 ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
                   {uploading ? '...' : 'Upload'}
                   <input type="file" accept="image/*" className="hidden" onChange={handleSliderImageUpload} disabled={uploading} />
                 </label>
               )}
            </div>
            <div className="flex-1">
               <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1">Heading</label>
               <input 
                  type="text" 
                  value={newSlider.heading}
                  onChange={(e) => setNewSlider({...newSlider, heading: e.target.value})}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-300 focus:outline-none"
               />
            </div>
            <div className="flex-1">
               <label className="block text-[10px] uppercase tracking-wider text-gray-500 mb-1">Subtext</label>
               <input 
                  type="text" 
                  value={newSlider.subtext}
                  onChange={(e) => setNewSlider({...newSlider, subtext: e.target.value})}
                  className="w-full bg-gray-900 border border-gray-700 rounded px-3 py-1.5 text-xs text-gray-300 focus:outline-none"
               />
            </div>
            <button 
              onClick={handleAddSlider}
              disabled={saving}
              className="bg-brand-gold text-gray-900 px-4 py-1.5 rounded text-xs font-bold hover:bg-yellow-500 disabled:opacity-50 h-8"
            >
              Add
            </button>
          </div>

          {/* Existing Sliders */}
          {(settings.hero_sliders || []).map((slider, index) => (
            <div key={index} className="flex gap-6 items-center bg-gray-800/50 p-4 rounded-md border border-gray-700">
              <div className="w-32 h-20 bg-gray-800 rounded overflow-hidden flex-shrink-0">
                <img src={slider.image_url} alt="Hero" className="w-full h-full object-cover" />
              </div>
              <div className="flex-1 space-y-1">
                <p className="text-sm font-medium text-gray-200">{slider.heading || 'No Heading'}</p>
                <p className="text-xs text-gray-500">{slider.subtext || 'No Subtext'}</p>
              </div>
              <div>
                <button 
                  onClick={() => handleDeleteSlider(index)}
                  disabled={saving}
                  className="text-red-400 hover:text-red-300 text-xs font-bold px-3"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Feature Toggles */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-100 mb-4">Website Features</h3>
        
        <div className="space-y-4">
          <label className="flex items-center justify-between p-4 bg-gray-800/50 rounded-md border border-gray-700 cursor-pointer hover:border-gray-600 transition-colors">
            <div>
              <p className="text-sm font-medium text-gray-200">Show "What's New" Section</p>
              <p className="text-xs text-gray-500">Display the new arrivals slider on the homepage.</p>
            </div>
            <div className="relative">
              <input 
                type="checkbox" 
                className="sr-only" 
                checked={settings.show_whats_new}
                onChange={() => toggleFeature('show_whats_new')}
                disabled={saving}
              />
              <div className={`block w-10 h-6 rounded-full transition-colors ${settings.show_whats_new ? 'bg-brand-forest' : 'bg-gray-600'}`}></div>
              <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition transform ${settings.show_whats_new ? 'translate-x-4' : ''}`}></div>
            </div>
          </label>

          <label className="flex items-center justify-between p-4 bg-gray-800/50 rounded-md border border-gray-700 cursor-pointer hover:border-gray-600 transition-colors">
            <div>
              <p className="text-sm font-medium text-gray-200">Enable Maintenance Mode</p>
              <p className="text-xs text-gray-500">Temporarily hide the website from visitors.</p>
            </div>
            <div className="relative">
              <input 
                type="checkbox" 
                className="sr-only" 
                checked={settings.maintenance_mode}
                onChange={() => toggleFeature('maintenance_mode')}
                disabled={saving}
              />
              <div className={`block w-10 h-6 rounded-full transition-colors ${settings.maintenance_mode ? 'bg-brand-gold' : 'bg-gray-600'}`}></div>
              <div className={`dot absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition transform ${settings.maintenance_mode ? 'translate-x-4' : ''}`}></div>
            </div>
          </label>
        </div>
      </div>

      {/* Social Media Links Card */}
      <div className="bg-gray-900 border border-gray-800 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-100 mb-1">Social Media Links</h3>
        <p className="text-xs text-gray-500 mb-6">Manage the links and contact email displayed in the footer of the boutique.</p>
        
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Facebook URL</label>
            <input 
              type="url"
              value={settings.social_links?.facebook || ''}
              onChange={(e) => setSettings(prev => ({
                ...prev,
                social_links: { ...prev.social_links, facebook: e.target.value }
              }))}
              placeholder="https://facebook.com/your-brand"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-brand-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Instagram URL</label>
            <input 
              type="url"
              value={settings.social_links?.instagram || ''}
              onChange={(e) => setSettings(prev => ({
                ...prev,
                social_links: { ...prev.social_links, instagram: e.target.value }
              }))}
              placeholder="https://instagram.com/your-brand"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-brand-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Threads URL</label>
            <input 
              type="url"
              value={settings.social_links?.threads || ''}
              onChange={(e) => setSettings(prev => ({
                ...prev,
                social_links: { ...prev.social_links, threads: e.target.value }
              }))}
              placeholder="https://threads.net/@your-brand"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-brand-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">TikTok URL</label>
            <input 
              type="url"
              value={settings.social_links?.tiktok || ''}
              onChange={(e) => setSettings(prev => ({
                ...prev,
                social_links: { ...prev.social_links, tiktok: e.target.value }
              }))}
              placeholder="https://tiktok.com/@your-brand"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-brand-forest"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">Contact Email Address</label>
            <input 
              type="email"
              value={settings.social_links?.email || ''}
              onChange={(e) => setSettings(prev => ({
                ...prev,
                social_links: { ...prev.social_links, email: e.target.value }
              }))}
              placeholder="info@your-brand.com"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-4 py-2 text-sm text-gray-200 focus:outline-none focus:border-brand-forest"
            />
          </div>

          <div className="pt-4">
            <button 
              onClick={() => handleUpdate(settings)}
              disabled={saving}
              className="bg-brand-forest text-white px-6 py-2.5 rounded-md text-sm font-bold tracking-wide hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving Settings...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>

    </div>
  );
}
