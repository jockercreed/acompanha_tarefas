/* Função do Vercel: envia notificações push.
   POST /api/push            (usuário logado)  corpo {uids:[...], title, body, url}  → avisa colegas da MESMA empresa
   GET|POST /api/push?a=cron (com CRON_SECRET) → avisa prazo vencendo/atrasado
   Variáveis no Vercel: SUPABASE_URL, SUPABASE_SERVICE_KEY, VAPID_PUBLIC, VAPID_PRIVATE, VAPID_SUBJECT, CRON_SECRET */
const crypto = require('crypto');
const { send } = require('./_webpush.js');
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const env = k => process.env[k] || '';
const vapid = () => ({ pub: env('VAPID_PUBLIC'), priv: env('VAPID_PRIVATE'), subject: env('VAPID_SUBJECT') || 'mailto:contato@exemplo.com' });
const clip = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u001f]/g, ' ').slice(0, n);

async function rest(path, opt) {
  opt = opt || {};
  const r = await fetch(env('SUPABASE_URL').replace(/\/$/, '') + '/rest/v1/' + path, {
    method: opt.method || 'GET',
    headers: Object.assign({ apikey: env('SUPABASE_SERVICE_KEY'), Authorization: 'Bearer ' + env('SUPABASE_SERVICE_KEY'), 'Content-Type': 'application/json' }, opt.headers || {}),
    body: opt.body ? JSON.stringify(opt.body) : undefined
  });
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
  if (!r.ok) throw new Error('db ' + r.status + ' ' + txt.slice(0, 120));
  return j;
}
async function deliver(subs, payload) {
  let sent = 0;
  await Promise.all(subs.map(async s => {
    try {
      const r = await send(s, payload, vapid());
      if (r.ok) sent++;
      else if (r.gone) await rest('push_subs?endpoint=eq.' + encodeURIComponent(s.endpoint), { method: 'DELETE' }).catch(() => { });
    } catch (e) { }
  }));
  return sent;
}
function body(req) { if (req.body && typeof req.body === 'object') return req.body; try { return JSON.parse(req.body || '{}'); } catch (e) { return {}; } }

async function notify(req, res) {
  const tok = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!tok) return res.status(401).json({ error: 'login necessário' });
  const ur = await fetch(env('SUPABASE_URL').replace(/\/$/, '') + '/auth/v1/user', { headers: { apikey: env('SUPABASE_SERVICE_KEY'), Authorization: 'Bearer ' + tok } });
  if (!ur.ok) return res.status(401).json({ error: 'sessão inválida' });
  const me = await ur.json();
  const prof = await rest('profiles?id=eq.' + me.id + '&select=wid,name');
  if (!prof || !prof[0]) return res.status(403).json({ error: 'sem empresa' });
  const b = body(req);
  const uids = (Array.isArray(b.uids) ? b.uids : []).filter(u => UUID.test(u) && u !== me.id).slice(0, 20);
  if (!uids.length) return res.status(200).json({ sent: 0 });
  const subs = await rest('push_subs?wid=eq.' + prof[0].wid + '&uid=in.(' + uids.join(',') + ')&select=endpoint,p256dh,auth');
  const url = /^#[a-z]{3,12}$/.test(b.url || '') ? '/' + b.url : '/';
  const sent = await deliver(subs || [], { title: clip(b.title, 80) || 'Acompanha', body: clip(b.body, 140), url, tag: clip(b.tag, 40) || undefined });
  res.status(200).json({ sent });
}

const ms = (t, tz) => { // "data" + "hh:mm" no fuso do aparelho → timestamp UTC
  if (!t.date && !t.dateEnd) return null; const d = String(t.dateEnd || t.date).split('-'); const h = String(t.pEnd || (t.dateEnd && t.dateEnd !== t.date ? '23:59' : '')).split(':');
  if (d.length !== 3 || h.length < 2 || h[0] === '') return null;
  return Date.UTC(+d[0], +d[1] - 1, +d[2], +h[0], +h[1]) + tz * 60000;
};
async function cron(req, res) {
  const want = env('CRON_SECRET'), got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const a = Buffer.from(want), c = Buffer.from(got);
  if (!want || a.length !== c.length || !crypto.timingSafeEqual(a, c)) return res.status(401).json({ error: 'não autorizado' });
  const subs = await rest('push_subs?select=wid,uid,endpoint,p256dh,auth,tz');
  if (!subs.length) return res.status(200).json({ sent: 0 });
  const wids = [...new Set(subs.map(s => s.wid))], uids = [...new Set(subs.map(s => s.uid))];
  const profs = await rest('profiles?id=in.(' + uids.join(',') + ')&select=id,prefs');
  const warn = {}; (profs || []).forEach(p => { warn[p.id] = ((p.prefs && +p.prefs.warnMin) || 15) * 60000; });
  const tasks = await rest('tasks?wid=in.(' + wids.join(',') + ')&data->>status=not.in.(done,review)&select=wid,id,data&limit=5000');
  const now = Date.now(); let sent = 0;
  const byUid = {}; subs.forEach(s => { (byUid[s.wid + ':' + s.uid] = byUid[s.wid + ':' + s.uid] || []).push(s); });
  for (const t of tasks || []) {
    const d = t.data || {}; if (!d.assignedTo || d.accept === 'refused' || d.accept === 'pending') continue;
    const mine = byUid[t.wid + ':' + d.assignedTo]; if (!mine) continue;
    const end = ms(d, mine[0].tz || 0); if (end == null) continue;
    const w = warn[d.assignedTo] || 900000;
    const kind = now > end ? (now - end <= 6 * 3600000 ? 'late' : null) : (end - now <= w ? 'soon' : null);
    if (!kind) continue;
    const ins = await rest('push_log', { method: 'POST', headers: { Prefer: 'resolution=ignore-duplicates,return=representation' }, body: { wid: t.wid, key: t.id + ':' + kind + ':' + end } }).catch(() => null);
    if (!ins || !ins.length) continue;
    const mins = Math.max(1, Math.round(Math.abs(end - now) / 60000));
    sent += await deliver(mine, { title: kind === 'late' ? 'Tarefa atrasada' : 'Tarefa vencendo', body: clip(d.title, 90) + (kind === 'late' ? ' — atrasada há ' : ' — vence em ') + (mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min'), url: '/#tarefas', tag: 'dl-' + t.id });
  }
  await rest('push_log?at=lt.' + new Date(now - 3 * 86400000).toISOString(), { method: 'DELETE' }).catch(() => { });
  res.status(200).json({ sent });
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (!env('SUPABASE_URL') || !env('SUPABASE_SERVICE_KEY') || !env('VAPID_PRIVATE')) return res.status(503).json({ error: 'push não configurado' });
    const a = (req.query && req.query.a) || new URL(req.url, 'http://x').searchParams.get('a');
    if (a === 'cron') return await cron(req, res);
    if (req.method !== 'POST') return res.status(405).json({ error: 'use POST' });
    return await notify(req, res);
  } catch (e) { res.status(500).json({ error: 'falha' }); }
};
