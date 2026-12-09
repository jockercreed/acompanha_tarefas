// Uso (a versão é calculada sozinha): node lancar-versao.js --titulo "Título curto" --resumo "Uma frase simples" --novidade "Texto 1" "Texto 2" --melhoria "Texto" --correcao "Texto"
// Opcional: informe a versão no começo (ex.: 1.8.0) ou use --pequena para só subir o último número (1.7.0 -> 1.7.1)
// Atualiza sozinho: A.VERSION (core.js), o número do cache (sw.js) e o topo do changelog.json.
// Depois é só fazer commit/push; quem estiver usando verá o aviso "Nova versão disponível".
const fs = require('fs');
const a = process.argv.slice(2);
const list = JSON.parse(fs.readFileSync('changelog.json', 'utf8'));
let ver = /^\d+\.\d+\.\d+$/.test(a[0] || '') ? a.shift() : null, small = false, titulo = '', resumo = '';
const nov = [], mel = [], cor = []; let cur = nov;
for (let i = 0; i < a.length; i++) { const x = a[i]; if (x === '--melhoria') cur = mel; else if (x === '--correcao') cur = cor; else if (x === '--novidade') cur = nov; else if (x === '--pequena') small = true; else if (x === '--titulo') titulo = a[++i] || ''; else if (x === '--resumo') resumo = a[++i] || ''; else cur.push(x); }
if (!ver) { const p = (list[0] ? list[0].version : '1.0.0').split('.').map(Number); ver = small ? p[0] + '.' + p[1] + '.' + (p[2] + 1) : p[0] + '.' + (p[1] + 1) + '.0'; }
if (list.some(v => v.version === ver)) { console.error('A versão ' + ver + ' já existe no changelog.json'); process.exit(1); }
const d = new Date(), date = d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
const e = { version: ver, date }; if (titulo) e.titulo = titulo; if (resumo) e.resumo = resumo; e.novidades = nov; e.melhorias = mel; if (cor.length) e.correcoes = cor;
list.unshift(e); fs.writeFileSync('changelog.json', JSON.stringify(list, null, 2) + '\n');
let core = fs.readFileSync('core.js', 'utf8'); core = core.replace(/A\.VERSION = '[^']*'/, "A.VERSION = '" + ver + "'"); fs.writeFileSync('core.js', core);
let sw = fs.readFileSync('sw.js', 'utf8'); sw = sw.replace(/acompanha-v(\d+)/, (m, n) => 'acompanha-v' + (+n + 1)); fs.writeFileSync('sw.js', sw);
console.log('Versão ' + ver + ' preparada (' + date + '). Confira o changelog.json e faça o commit.');
