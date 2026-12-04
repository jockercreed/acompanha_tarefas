// Uso (uma vez, no computador): node baixar-supabase.js
// Baixa o supabase-js para vendor/supabase.js. O sistema passa a usar essa cópia do próprio site
// (sem CDN de terceiros), o que elimina os avisos "Tracking Prevention blocked access to storage" do navegador.
const fs = require('fs'), https = require('https');
const V = '2.45.4', url = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@' + V + '/dist/umd/supabase.js';
fs.mkdirSync('vendor', { recursive: true });
https.get(url, r => {
  if (r.statusCode !== 200) { console.error('Falhou: HTTP ' + r.statusCode); process.exit(1); }
  const f = fs.createWriteStream('vendor/supabase.js'); r.pipe(f);
  f.on('finish', () => console.log('Pronto: vendor/supabase.js (' + fs.statSync('vendor/supabase.js').size + ' bytes). Faça commit dele junto com o projeto.'));
}).on('error', e => { console.error('Falhou: ' + e.message); process.exit(1); });
