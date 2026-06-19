import { createClient } from '@supabase/supabase-js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const envPath = path.resolve(__dirname, '.env');
const envFile = fs.readFileSync(envPath, 'utf8');

const urlMatch = envFile.match(/PUBLIC_SUPABASE_URL=(.*)/);
const keyMatch = envFile.match(/PUBLIC_SUPABASE_ANON_KEY=(.*)/);

const supabaseUrl = urlMatch[1].trim().replace(/^"|"$/g, '');
const supabaseKey = keyMatch[1].trim().replace(/^"|"$/g, '');

const supabase = createClient(supabaseUrl, supabaseKey);

async function check() {
  const { data, error } = await supabase.from('categories').select('*');
  console.log("Error:", error);
  if (data && data.length > 5) {
    console.log("Type of Self-Care menu_data:", typeof data[5].menu_data);
    console.log("Type of Clothing menu_data:", typeof data[0].menu_data);
  }
}

check();
