import { supabase } from './supabase';
import { getCachedData } from './redisCache';

export const PUBLIC_PRODUCT_COLUMNS =
  'id, title, price, description, image_url, images, sku, category, sub_category, is_new, colors, material, stock, allow_preorder, weather_comfort, related_product_ids, created_at';

export async function getGlobalCategories() {
  return getCachedData(
    'global:categories_full',
    async () => {
      const { data } = await supabase
        .from('categories')
        .select('id, title, slug, is_mega, menu_data, order_index')
        .order('order_index', { ascending: true });
      return data || [];
    },
    300
  );
}

export async function getStoreSettings() {
  return getCachedData(
    'global:store_settings_public',
    async () => {
      const { data } = await supabase
        .from('store_settings')
        .select('announcement_text, social_links, show_whats_new, maintenance_mode, hero_sliders')
        .eq('id', 1)
        .maybeSingle();
      return data || null;
    },
    300
  );
}

export async function getSeoMetadata(path: string) {
  return getCachedData(
    `seo:${path}`,
    async () => {
      const { data } = await supabase
        .from('seo_metadata')
        .select('title, description')
        .eq('path', path)
        .maybeSingle();
      return data || null;
    },
    3600
  );
}
