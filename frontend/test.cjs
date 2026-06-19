const { createClient } = require('@supabase/supabase-js');
const supabase = createClient('https://hnehrjejdpnmbhsjkhot.supabase.co', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImhuZWhyamVqZHBubWJoc2praG90Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODE2MjM1NjMsImV4cCI6MjA5NzE5OTU2M30.PsXCSgvHCY-1MBvXwcouCldlPcEf4WjIpVEpE4JMrr8');

async function test() {
  const { data, error } = await supabase.from('categories').select('*').eq('slug', 'clothing').single();
  console.log(JSON.stringify(data, null, 2));
}
test();
