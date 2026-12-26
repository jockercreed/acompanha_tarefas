/* Núcleo: utilitários, ícones, preferências, regras de tempo/prazo e exportação. */
(function () {
  'use strict';
  var A = window.A = {};
  A.appName = window.APP_NAME || 'Acompanha';
  var $ = A.$ = function (s, r) { return (r || document).querySelector(s); };
  A.$$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  A.genPass = function () { var c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789', o = '', a = new Uint32Array(10); (window.crypto || window.msCrypto).getRandomValues(a); for (var i = 0; i < 10; i++) o += c[a[i] % c.length]; return o; };
  /* só aceita imagens embutidas (data:) ou do próprio Supabase; nada de javascript:, http aleatório etc. */
  A.safeImg = function (u) {
    u = String(u || ''); if (u.length > 3000000) return '';
    if (/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(u)) return u;
    if (/^https:\/\/[a-z0-9-]+\.supabase\.co\//i.test(u)) return u;
    return '';
  };
  A.safeColor = function (c) { return /^#[0-9a-f]{6}$/i.test(c || '') ? c : ''; };
  A.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var pad = A.pad = function (n) { return (n < 10 ? '0' : '') + n; };
  A.newId = function () { return DB.newId(); };

  /* ---------- Ícones ---------- */
  var IC = {
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.4-1.1.9-1.1 1.6"/><path d="M12 17h.01"/>',
    pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>',
    x: '<path d="M18 6L6 18M6 6l12 12"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    cal: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 10h18M8 2v4M16 2v4M8 14h2M14 14h2M8 18h2M14 18h2"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 7l9 6 9-6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    chev: '<path d="M6 9l6 6 6-6"/>',
    spark: '<path d="M12 3l2.2 5.6L20 11l-5.8 2.4L12 19l-2.2-5.6L4 11l5.8-2.4z"/>',
    today: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 10h18M8 2v4M16 2v4"/><circle cx="12" cy="15.5" r="2"/>',
    tasks: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12l3 3 5-6"/>',
    dash: '<path d="M3 3v18h18M7 15v3M12 9v9M17 5v13"/>',
    report: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h6"/>',
    fields: '<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14.2A5.5 5.5 0 0 1 21.5 20"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    eye: '<path d="M2 12s4-8 10-8 10 8 10 8-4 8-10 8S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    building: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 7h2M13 7h2M9 11h2M13 11h2M9 15h2M13 15h2"/>',
    repeat: '<path d="M17 2l4 4-4 4M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 01-3 3H3"/>',
    board: '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="11" rx="1"/><rect x="17" y="3" width="4" height="14" rx="1"/>',
    checklist: '<path d="M10 6h11M10 12h11M10 18h11M3 6l1.5 1.5L7 5M3 12l1.5 1.5L7 11M3 18l1.5 1.5L7 17"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
    up: '<path d="M18 15l-6-6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
    alert: '<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>'
  };
  A.ic = function (n, cls) { return '<svg class="ic ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + (IC[n] || '') + '</svg>'; };

  /* ---------- Datas e tempo ---------- */
  A.ymd = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  A.VERSION = '1.15.2'; /* ao lançar versão nova: troque aqui e acrescente a entrada no topo de changelog.json */
  A.today = function () { var d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  A.dateStr = function (d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  A.addDays = function (str, n) { var p = str.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n); return A.dateStr(d); };
  A.ts = function (d, t) { if (!d || !t) return null; var p = d.split('-'), q = t.split(':'); return new Date(+p[0], +p[1] - 1, +p[2], +q[0], +q[1]).getTime(); };
  A.fmtDate = function (d) { if (!d) return '—'; var p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  A.fmtTime = function (t) { if (!t) return '—'; var d = new Date(t); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  A.fmtDT = function (t) { if (!t) return ''; var d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  var WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  A.weekday = function (d) { var p = d.split('-'); return WD[new Date(+p[0], +p[1] - 1, +p[2]).getDay()]; };
  A.fmtDur = function (ms) {
    ms = Math.max(0, Math.round(ms / 1000));
    var h = Math.floor(ms / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60, f = A.prefs && A.prefs.timeFmt;
    if (h >= 24 && (f === 'full' || f === 'both')) { // mostra em dias conforme a preferência
      var d = Math.floor(h / 24), hh = h % 24, long = d + (d === 1 ? '\u00A0dia ' : '\u00A0dias ') + hh + '\u00A0h ' + m + '\u00A0min';
      return f === 'both' ? long + ' (' + h + 'h ' + pad(m) + 'm)' : long;
    }
    if (h) return h + 'h ' + pad(m) + 'm';
    if (m) return m + '\u00A0min';
    return s + 's';
  };
  /* Cronômetro: formato escolhido em Configurações — relógio (99:15:42), por extenso (4 dias 3 h 15 min 42 s) ou os dois */
  A.fmtClock = function (ms) {
    ms = Math.max(0, Math.floor(ms / 1000));
    var clock = pad(Math.floor(ms / 3600)) + ':' + pad(Math.floor(ms % 3600 / 60)) + ':' + pad(ms % 60), f = A.prefs && A.prefs.timeFmt;
    if (f !== 'full' && f !== 'both') return clock;
    var d = Math.floor(ms / 86400), h = Math.floor(ms % 86400 / 3600), m = Math.floor(ms % 3600 / 60), s = ms % 60, p = [];
    if (d) p.push(d + (d === 1 ? '\u00A0dia' : '\u00A0dias'));
    if (d || h) p.push(h + '\u00A0h');
    if (d || h || m) p.push(m + '\u00A0min');
    p.push(s + '\u00A0s');
    return p.join(' ') + (f === 'both' ? ' (' + clock + ')' : '');
  };
  /* Anexos: tipos de arquivo aceitos (lista fechada: nada executável/HTML) e limites */
  A.FILE_TYPES = { pdf: 'application/pdf', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xlsm: 'application/vnd.ms-excel.sheet.macroEnabled.12', csv: 'text/csv', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', txt: 'text/plain', rtf: 'application/rtf', odt: 'application/vnd.oasis.opendocument.text', ods: 'application/vnd.oasis.opendocument.spreadsheet', zip: 'application/zip' };
  A.FILE_MAX = 5 * 1024 * 1024; A.FILE_COUNT = 12;
  A.fileExt = function (n) { var m = /\.([a-z0-9]{2,5})$/i.exec(n || ''); return m ? m[1].toLowerCase() : ''; };
  A.fileOk = function (n) { return !!A.FILE_TYPES[A.fileExt(n)]; };
  A.fmtSize = function (b) { return b >= 1048576 ? (b / 1048576).toFixed(1).replace('.', ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };
  A.tlCls = function () { var f = A.prefs && A.prefs.timeFmt; return f === 'full' || f === 'both' ? ' tl' : ''; };
  A.hours = function (ms) { return Math.round(ms / 360000) / 10; };

  /* ---------- Tarefa: tempo e prazo ---------- */
  A.worked = function (t, now) { var s = 0; (t.segs || []).forEach(function (g) { if (g.k === 'w') s += (g.e || now) - g.s; }); return s; };
  A.paused = function (t, now) { var s = 0; (t.segs || []).forEach(function (g) { if (g.k === 'p') s += (g.e || now) - g.s; }); return s; };
  A.pauseCount = function (t) { return (t.segs || []).filter(function (g) { return g.k === 'p'; }).length; };
  A.startedAt = function (t) { return t.segs && t.segs.length ? t.segs[0].s : null; };
  A.endDate = function (t) { return t.dateEnd || t.date; };
  A.multiDay = function (t) { return !!t.dateEnd && t.dateEnd !== t.date; };
  A.plannedEnd = function (t) { if (t.pEnd) return A.ts(A.endDate(t), t.pEnd); return A.multiDay(t) ? A.ts(t.dateEnd, '23:59') : null; };
  A.shortDate = function (d) { var p = (d || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] : ''; };
  /* Texto do prazo: "17:30" no mesmo dia, ou "28/11 17:30" quando termina em outro dia */
  A.endLabel = function (t) { var h = t.pEnd || (A.multiDay(t) ? '23:59' : ''); if (!h) return '—'; return A.multiDay(t) ? A.shortDate(t.dateEnd) + ' ' + h : h; };
  A.plannedStart = function (t) { return A.ts(t.date, t.pStart); };

  /* Estado do prazo — usado em cartões, notificações, dashboard e relatórios */
  A.dl = function (t, now) {
    var end = A.plannedEnd(t), warn = (A.prefs.warnMin || 15) * 60000;
    if (t.status === 'done' || t.status === 'review') {
      var fin = t.status === 'done' ? 'Concluída' : 'Enviada';
      if (!end) return { k: 'none', label: fin, cls: 'ok' };
      var late = (t.doneAt || now) - end;
      return late > 60000 ? { k: 'done-late', label: fin + ' com ' + A.fmtDur(late) + ' de atraso', cls: 'bad', late: late }
        : { k: 'done-ok', label: fin + ' no prazo', cls: 'ok' };
    }
    if (end) {
      if (now > end) return { k: 'overdue', label: 'Atrasada há ' + A.fmtDur(now - end), cls: 'bad', late: now - end };
      if (end - now <= warn) return { k: 'soon', label: 'Vence em ' + A.fmtDur(end - now), cls: 'warn', left: end - now };
    }
    var ps = A.plannedStart(t);
    if (t.status === 'todo' && ps && now > ps) return { k: 'late-start', label: 'Início atrasado ' + A.fmtDur(now - ps), cls: 'warn' };
    if (end) return { k: 'ok', label: 'No prazo · até ' + A.endLabel(t), cls: 'ok', left: end - now };
    return { k: 'none', label: 'Sem prazo', cls: '' };
  };
  A.STATUS = { todo: 'A fazer', running: 'Em andamento', paused: 'Pausada', review: 'Em conferência', done: 'Concluída' };

  /* ---------- Campos personalizados ---------- */
  A.FTYPES = { list: 'Lista de opções', text: 'Texto', number: 'Número', date: 'Data', bool: 'Sim / Não' };
  A.cfVal = function (t, f) {
    var v = t.cf && t.cf[f.id];
    if (v === undefined || v === null || v === '') return '';
    if (f.type === 'bool') return v ? 'Sim' : 'Não';
    if (f.type === 'date') return A.fmtDate(v);
    return String(v);
  };
  A.groupKeys = function (fields) {
    var g = [['owner', 'Responsável'], ['team', 'Equipe'], ['dept', 'Departamento'], ['status', 'Situação'], ['prazo', 'Prazo']];
    fields.forEach(function (f) { if (f.type === 'list' || f.type === 'text') g.push(['f:' + f.id, f.name]); });
    g.push(['day', 'Dia'], ['month', 'Mês']);
    return g;
  };
  A.groupVal = function (t, key, fields, now) {
    if (key === 'owner') return t.assignedName || 'Sem responsável';
    if (key === 'team') return t.teamName || 'Sem equipe';
    if (key === 'dept') return t.deptName || 'Sem departamento';
    if (key === 'status') return A.STATUS[t.status];
    if (key === 'prazo') { var k = A.dl(t, now).k; return ({ 'done-ok': 'No prazo', ok: 'No prazo', none: 'Sem prazo', soon: 'Vencendo', overdue: 'Fora do prazo', 'done-late': 'Fora do prazo', 'late-start': 'Início atrasado' })[k]; }
    if (key === 'day') return t.date;
    if (key === 'month') return t.date.slice(0, 7);
    if (key.indexOf('f:') === 0) { var f = fields.filter(function (x) { return x.id === key.slice(2); })[0]; return (f && A.cfVal(t, f)) || '(vazio)'; }
    return '';
  };
  A.inPeriod = function (t, p) {
    var td = A.today();
    if (p === 'all') return true;
    if (p === 'today') return t.date === td;
    if (p === 'week') return t.date >= A.addDays(td, -6) && t.date <= td;
    if (p === 'month') return t.date.slice(0, 7) === td.slice(0, 7);
    return true;
  };

  /* ---------- Preferências (por pessoa) ---------- */
  var PK = 'ft_prefs';
  A.DEFAULT_PREFS = { timeFmt: 'clock', theme: 'auto', accent: '#0A7C86', bell: '#FFFFFF', compact: false, warnMin: 15, sound: true, n_atrib: true, n_coment: true, n_check: true, n_outros: true, browserNotify: false, showWhy: true, showHow: true, showHist: true, hideDone: false, startView: 'tarefas', period: 'month', layout: 'list', confirm: true, greet: true, cardMeta: true, cardChips: true, navLabels: true, celebrate: true, fontSize: 'normal', fontFace: 'padrao', brandFont: 'Poppins', iconW: 'normal' };
  A.prefs = (function () { try { return Object.assign({}, A.DEFAULT_PREFS, JSON.parse(localStorage.getItem(PK) || '{}')); } catch (e) { return Object.assign({}, A.DEFAULT_PREFS); } })();
  A.savePrefs = function (patch, noSync) {
    Object.assign(A.prefs, patch);
    try { localStorage.setItem(PK, JSON.stringify(A.prefs)); } catch (e) { }
    A.applyTheme();
    if (!noSync && A.onPrefsSaved) A.onPrefsSaved();
  };
  function rgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function hex(a) { return '#' + a.map(function (v) { return ('0' + Math.max(0, Math.min(255, Math.round(v))).toString(16)).slice(-2); }).join(''); }
  function mix(a, b, t) { var x = rgb(a), y = rgb(b); return hex([0, 1, 2].map(function (i) { return x[i] + (y[i] - x[i]) * t; })); }
  function lum(h) { var c = rgb(h).map(function (v) { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
  A.isDark = function () { var t = A.prefs.theme; return t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); };
  A.applyTheme = function () {
    var r = document.documentElement, p = A.prefs, acc = /^#[0-9a-f]{6}$/i.test(p.accent) ? p.accent : '#0A7C86';
    if (p.theme === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', p.theme);
    r.setAttribute('data-density', p.compact ? 'compact' : 'normal');
    var dark = A.isDark(), s = r.style;
    s.setProperty('--accent', acc);
    s.setProperty('--accent-ink', dark ? mix(acc, '#ffffff', .42) : (lum(acc) > .5 ? mix(acc, '#000000', .45) : acc));
    s.setProperty('--accent-fg', lum(acc) > .5 ? '#10252A' : '#FFFFFF');
    var a = rgb(acc); s.setProperty('--accent-soft', 'rgba(' + a.join(',') + ',' + (dark ? .2 : .1) + ')');
    s.setProperty('--bell', /^#[0-9a-f]{6}$/i.test(p.bell) ? p.bell : '#FFFFFF');
    A.applyLook(dark, s);
    var m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', acc);
  };
  /* Personalização: fundo (foto ou degradê), cores das janelas e barras, cantos */
  A.BG = { aurora: 'linear-gradient(135deg,#0f2027,#203a43 50%,#2c5364)', oceano: 'linear-gradient(135deg,#0b3d6b,#1f7fb5 60%,#7cc4e8)', floresta: 'linear-gradient(135deg,#0d3b2e,#2f7d5b 60%,#a8d5ba)', por: 'linear-gradient(135deg,#5b1a3a,#e0583a 60%,#ffc875)', ameixa: 'linear-gradient(135deg,#2b1055,#6a4bb8 60%,#c3a6f0)', grafite: 'linear-gradient(135deg,#1c2227,#46535c)', areia: 'linear-gradient(135deg,#f6efe4,#e2d2b8)' };
  A.BG_NAMES = { aurora: 'Aurora', oceano: 'Oceano', floresta: 'Floresta', por: 'Pôr do sol', ameixa: 'Ameixa', grafite: 'Grafite', areia: 'Areia' };
  A.BRAND_FONTS = ['Poppins', 'Montserrat', 'Raleway', 'Figtree', 'Questrial', 'Mulish', 'Exo 2', 'Maven Pro', 'Rubik', 'Quicksand', 'Jost', 'Josefin Sans'];
  A.LOOKS = [
    { n: 'Padrão', c: '#0A7C86', bg: '' }, { n: 'Oceano', c: '#2563EB', bg: 'oceano' }, { n: 'Floresta', c: '#16A34A', bg: 'floresta' },
    { n: 'Pôr do sol', c: '#EA580C', bg: 'por' }, { n: 'Ameixa', c: '#7C3AED', bg: 'ameixa' }, { n: 'Grafite', c: '#334155', bg: 'grafite' },
    { n: 'Rosa', c: '#DB2777', bg: '' }, { n: 'Índigo', c: '#4F46E5', bg: '' }, { n: 'Esmeralda', c: '#059669', bg: '' }, { n: 'Dourado', c: '#B45309', bg: '' }
  ];
  var HEX = /^#[0-9a-f]{6}$/i;
  A.applyLook = function (dark, s) {
    var p = A.prefs, d = document, bgi = A.safeImg(p.bgImg), img = bgi ? 'url("' + bgi + '")' : (p.bgPreset && A.BG[p.bgPreset]) || '', root = d.documentElement;
    var L = d.getElementById('bg-layer'), D = d.getElementById('bg-dim');
    if (!L && d.body) { L = d.createElement('div'); L.id = 'bg-layer'; D = d.createElement('div'); D.id = 'bg-dim'; d.body.insertBefore(D, d.body.firstChild); d.body.insertBefore(L, d.body.firstChild); }
    if (L) {
      var blur = Math.max(0, Math.min(20, +p.bgBlur || 0)), dim = Math.max(0, Math.min(85, p.bgDim == null ? 30 : +p.bgDim));
      L.style.display = D.style.display = img ? 'block' : 'none';
      if (img) { L.style.backgroundImage = img; L.style.filter = blur ? 'blur(' + blur + 'px)' : ''; L.style.inset = blur ? (-2 * blur) + 'px' : '0'; D.style.background = dark ? 'rgba(8,16,20,' + dim / 100 + ')' : 'rgba(255,255,255,' + dim / 100 + ')'; }
    }
    var base = dark ? { bg: '#0E1A1D', sf: '#152428', s2: '#1C3036' } : { bg: '#F3F6F7', sf: '#FFFFFF', s2: '#EBF0F2' };
    var card = HEX.test(p.cardColor) ? p.cardColor : '', alpha = Math.max(60, Math.min(100, p.glass == null ? (img ? 90 : 100) : +p.glass)) / 100;
    var pageBg = HEX.test(p.pageColor) ? p.pageColor : (card ? mix(card, '#000000', lum(card) > .45 ? .04 : .3) : '');
    if (pageBg) s.setProperty('--bg', pageBg); else s.removeProperty('--bg');
    if (pageBg && !img) { s.setProperty('--page-fg', lum(pageBg) > .45 ? '#13262B' : '#E6F0F2'); s.setProperty('--page-muted', lum(pageBg) > .45 ? '#587178' : '#93AAB1'); } else { s.removeProperty('--page-fg'); s.removeProperty('--page-muted'); }
    var solid = card || base.sf;
    if (img || card) { s.setProperty('--surface-solid', solid); s.setProperty('--field', mix(solid, dark ? '#ffffff' : '#000000', dark ? .05 : .03)); } else { s.removeProperty('--surface-solid'); s.removeProperty('--field'); }
    if (card || alpha < 1) {
      var sf = card || base.sf, s2 = card ? mix(card, dark ? '#ffffff' : '#000000', dark ? .06 : .05) : base.s2;
      s.setProperty('--surface-solid', sf); s.setProperty('--surface2-solid', s2);
      s.setProperty('--surface', 'rgba(' + rgb(sf).join(',') + ',' + alpha + ')'); s.setProperty('--surface2', 'rgba(' + rgb(s2).join(',') + ',' + alpha + ')');
      if (card) { s.setProperty('--fg', lum(card) > .45 ? '#13262B' : '#E6F0F2'); s.setProperty('--muted', lum(card) > .45 ? '#587178' : '#93AAB1'); } else { s.removeProperty('--fg'); s.removeProperty('--muted'); }
    } else { ['--surface', '--surface2', '--surface-solid', '--surface2-solid', '--fg', '--muted'].forEach(function (k) { s.removeProperty(k); }); }
    if (alpha < 1) root.setAttribute('data-glass', '1'); else root.removeAttribute('data-glass');
    if (HEX.test(p.barColor)) { s.setProperty('--top-bg', p.barColor); s.setProperty('--top-fg', lum(p.barColor) > .5 ? '#10252A' : '#FFFFFF'); } else { s.removeProperty('--top-bg'); s.removeProperty('--top-fg'); }
    var rd = +p.radius; if (rd >= 6 && rd <= 24) s.setProperty('--radius', rd + 'px'); else s.removeProperty('--radius');
    root.setAttribute('data-bg', img ? '1' : '');
    var lc = document.getElementById('lay-css'), cl = p.layout === 'classic'; if (lc) lc.disabled = cl; root.setAttribute('data-layout', cl ? 'classic' : 'novo');
    root.setAttribute('data-logo', ['none', 'box', 'round'].indexOf(p.logoStyle) >= 0 ? p.logoStyle : 'none');
    var BF = { Poppins: 'Poppins:wght@500;600', Montserrat: 'Montserrat:wght@500;600', Raleway: 'Raleway:wght@500;700', Figtree: 'Figtree:wght@500;700', Questrial: 'Questrial', Mulish: 'Mulish:wght@600;800', 'Exo 2': 'Exo+2:wght@500;700', 'Maven Pro': 'Maven+Pro:wght@500;700', Rubik: 'Rubik:wght@500;600', Quicksand: 'Quicksand:wght@600;700', Jost: 'Jost:wght@500;600', 'Josefin Sans': 'Josefin+Sans:wght@500;700' };
    var bf = BF[p.brandFont] ? p.brandFont : 'Poppins';
    if (!document.getElementById('bf-' + bf.replace(/ /g, '_'))) { var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.id = 'bf-' + bf.replace(/ /g, '_'); lk.href = 'https://fonts.googleapis.com/css2?family=' + BF[bf] + '&display=swap'; document.head.appendChild(lk); }
    s.setProperty('--brand-font', '"' + bf + '", "Space Grotesk", Inter, system-ui, sans-serif');
    root.setAttribute('data-fs', ['small', 'large', 'xl'].indexOf(p.fontSize) >= 0 ? p.fontSize : 'normal');
    root.setAttribute('data-ff', ['classica', 'redonda'].indexOf(p.fontFace) >= 0 ? p.fontFace : 'padrao');
    root.setAttribute('data-icw', ['thin', 'bold'].indexOf(p.iconW) >= 0 ? p.iconW : 'normal');
    root.setAttribute('data-cm', p.cardMeta === false ? 'off' : 'on'); root.setAttribute('data-cc', p.cardChips === false ? 'off' : 'on'); root.setAttribute('data-nl', p.navLabels === false ? 'off' : 'on');
    root.setAttribute('data-nav', p.navMode === 'static' ? 'static' : 'follow');
  };
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { if (A.prefs.theme === 'auto') A.applyTheme(); });

  /* ---------- Exportação (Excel e CSV) ---------- */
  A.detailTable = function (tasks, fields, now) {
    var head = ['Data', 'Dia', 'Tarefa (o quê)', 'Por quê', 'Como', 'Responsável', 'Equipe', 'Departamento'];
    fields.forEach(function (f) { head.push(f.name); });
    head = head.concat(['Previsto início', 'Data do prazo', 'Previsto término', 'Início real', 'Término real', 'Tempo trabalhado (min)', 'Tempo parado (min)', 'Pausas', 'Situação', 'Prazo', 'Atraso (min)', 'Aceite', 'Aprovação', 'Resultado / observação']);
    var rows = [head];
    tasks.slice().sort(function (a, b) { return (a.date + (a.pStart || '')) < (b.date + (b.pStart || '')) ? -1 : 1; }).forEach(function (t) {
      var d = A.dl(t, now), r = [A.fmtDate(t.date), A.weekday(t.date), t.title, t.why || '', t.how || '', t.assignedName || '', t.teamName || '', t.deptName || ''];
      fields.forEach(function (f) { var v = t.cf && t.cf[f.id]; r.push(f.type === 'number' && v !== '' && v != null && isFinite(+v) ? +v : A.cfVal(t, f)); });
      r.push(t.pStart || '', t.dateEnd ? A.fmtDate(t.dateEnd) : (t.pEnd ? A.fmtDate(t.date) : ''), t.pEnd || '', A.startedAt(t) ? A.fmtDT(A.startedAt(t)) : '', t.doneAt ? A.fmtDT(t.doneAt) : '',
        Math.round(A.worked(t, now) / 60000), Math.round(A.paused(t, now) / 60000), A.pauseCount(t), A.STATUS[t.status],
        ({ 'done-ok': 'No prazo', ok: 'No prazo', none: 'Sem prazo', soon: 'Vencendo', overdue: 'Fora do prazo', 'done-late': 'Fora do prazo', 'late-start': 'Início atrasado' })[d.k],
        d.late ? Math.round(d.late / 60000) : 0,
        ({ pending: 'Aguardando aceite', accepted: 'Aceita', refused: 'Recusada' })[t.accept] || '', t.approvedBy ? 'Aprovada por ' + t.approvedBy : (t.status === 'review' ? 'Aguardando conferência' : ''), t.result || '');
      rows.push(r);
    });
    return rows;
  };
  A.pausesTable = function (tasks, now) {
    var rows = [['Data', 'Tarefa', 'Responsável', 'Início da pausa', 'Fim da pausa', 'Duração (min)', 'Motivo', 'Observação']];
    tasks.forEach(function (t) {
      (t.segs || []).forEach(function (g) {
        if (g.k === 'p') rows.push([A.fmtDate(t.date), t.title, t.assignedName || '', A.fmtDT(g.s), g.e ? A.fmtDT(g.e) : 'em andamento', Math.round(((g.e || now) - g.s) / 60000), g.r || '', g.n || '']);
      });
    });
    return rows;
  };
  A.summaryTable = function (tasks, fields, key, now) {
    var G = {};
    tasks.forEach(function (t) {
      var k = A.groupVal(t, key, fields, now), g = G[k] || (G[k] = { n: 0, done: 0, w: 0, p: 0, late: 0, ok: 0, dw: 0 });
      g.n++; g.w += A.worked(t, now); g.p += A.paused(t, now);
      var d = A.dl(t, now);
      if (t.status === 'done') { g.done++; g.dw += A.worked(t, now); }
      if (d.k === 'overdue' || d.k === 'done-late') g.late++;
      if (d.k === 'done-ok') g.ok++;
    });
    return G;
  };
  A.exportXlsx = function (tasks, fields, key, title) {
    var now = Date.now(), G = A.summaryTable(tasks, fields, key, now), keys = Object.keys(G).sort(function (a, b) { return a.localeCompare(b, 'pt-BR'); });
    var label = (A.groupKeys(fields).filter(function (g) { return g[0] === key; })[0] || [0, 'Grupo'])[1];
    var sum = [[label, 'Tarefas', 'Concluídas', 'Tempo trabalhado (h)', 'Tempo parado (h)', 'Média por tarefa concluída (min)', 'Fora do prazo', 'Concluídas no prazo']];
    keys.forEach(function (k) { var g = G[k]; sum.push([k, g.n, g.done, A.hours(g.w), A.hours(g.p), g.done ? Math.round(g.dw / g.done / 60000) : 0, g.late, g.ok]); });
    var det = A.detailTable(tasks, fields, now);
    var w = det[0].map(function (h, i) { return i === 2 || i === 3 || i === 4 || i === det[0].length - 1 ? 38 : Math.max(11, Math.min(26, String(h).length + 4)); });
    var f = (title || A.appName).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\-]+/g, '_') + '_' + A.today() + '.xlsx';
    XLSXLite.download(f, [
      { name: 'Resumo', rows: sum, widths: [30, 10, 12, 20, 16, 30, 14, 18] },
      { name: 'Tarefas', rows: det, widths: w },
      { name: 'Pausas', rows: A.pausesTable(tasks, now), widths: [12, 38, 20, 18, 18, 14, 26, 34] }
    ]);
    return f;
  };
  A.exportCsv = function (tasks, fields) {
    var rows = A.detailTable(tasks, fields, Date.now());
    var csv = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(';'); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })), a = document.createElement('a');
    a.href = url; a.download = A.appName.replace(/\W+/g, '_') + '_' + A.today() + '.csv'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };
})();
