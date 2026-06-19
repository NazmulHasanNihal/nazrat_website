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
  const { data: profileData } = await supabase.from('profiles').select('*').limit(1);
  console.log("Profiles sample:", profileData);
  const { data: orderData } = await supabase.from('orders').select('*').limit(1);
  console.log("Orders sample:", orderData);
}

check();
