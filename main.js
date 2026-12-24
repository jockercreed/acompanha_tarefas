/* Aplicação: login, dados, eventos, formulários, avisos e exemplos. */
(function () {
  'use strict';
  var A = window.A, S = A.S, $ = A.$, esc = A.esc, ic = A.ic;
  var unsub = null, started = false, prefsLoaded = false, seeding = false, saveT = null;

  /* ================= Utilitários de interface ================= */
  function toast(msg, cls) {
    var el = document.createElement('div'); el.className = 'toast ' + (cls || ''); el.textContent = msg;
    var box = $('#toasts'); el.addEventListener('click', function () { el.remove(); }); while (box.children.length >= (S.mArmed === undefined || !document.body.classList.contains('modal-open') ? 3 : 1)) box.firstChild.remove();
    box.appendChild(el); setTimeout(function () { el.remove(); }, cls === 'bad' ? 6000 : 3800);
  }
  function modal(html, cls) {
    S.mDirty = false; S.mArmed = false;
    $('#modal-root').innerHTML = '<div class="overlay"><div class="modal ' + (cls || '') + '" role="dialog" aria-modal="true"><div class="m-bar"><button type="button" class="m-back" data-act="m-close" aria-label="Voltar">' + ic('back') + '<span>Voltar</span></button></div><div class="m-body">' + html + '</div></div></div>';
    document.body.classList.add('modal-open');
    var touch = window.matchMedia && matchMedia('(pointer: coarse)').matches;
    var f = $('#modal-root input:not([type=hidden]),#modal-root select,#modal-root textarea'); if (f && !touch) setTimeout(function () { f.focus(); }, 30);
  }
  function closeModal() { S.detail = null; $('#modal-root').innerHTML = ''; document.body.classList.remove('modal-open'); S.mDirty = false; S.mArmed = false; }
  /* Voltar/Cancelar/Esc: se já digitou algo, pede um segundo toque antes de descartar */
  function askClose() {
    if (S.mDirty && !S.mArmed) { S.mArmed = true; toast('Há alterações não salvas. Toque em Voltar de novo para descartar.', 'warn'); return; }
    closeModal();
  }
  /* Confirmação antes de qualquer alteração (desligável em Configurações) */
  function ask(msg, fn, o) {
    o = o || {};
    if (A.prefs.confirm === false && !o.force) { fn(); return; }
    var ov = document.createElement('div'); ov.className = 'cf-ov'; ov.id = 'cf';
    ov.innerHTML = '<div class="cf-box" role="alertdialog" aria-modal="true"><h3>' + esc(o.title || 'Confirmar ação') + '</h3><p>' + esc(msg) + '</p><div class="foot"><button type="button" class="btn" data-cf="no">Cancelar</button><button type="button" class="btn ' + (o.danger ? 'danger solid' : 'primary') + '" data-cf="yes">' + esc(o.ok || 'Confirmar') + '</button></div></div>';
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(false); } }
    function close(go) { ov.remove(); document.removeEventListener('keydown', key, true); if (go) fn(); else if (o.cancel) o.cancel(); }
    ov.addEventListener('click', function (e) { var b = e.target.closest('[data-cf]'); if (b) close(b.getAttribute('data-cf') === 'yes'); else if (e.target === ov) close(false); });
    document.addEventListener('keydown', key, true); document.body.appendChild(ov); ov.querySelector('[data-cf=no]').focus();
  }
  /* Exclusão: pede a senha de exclusão quando o gestor definiu uma */
  function pwDialog(title, msg, run) {
    var ov = document.createElement('div'); ov.className = 'cf-ov'; ov.id = 'cf';
    ov.innerHTML = '<form class="cf-box" role="alertdialog" aria-modal="true" novalidate><h3>' + esc(title) + '</h3><p>' + esc(msg) + '</p><div class="pw-row"><input type="password" id="cf-pw" autocomplete="off" placeholder="Senha de exclusão" aria-label="Senha de exclusão"><button type="button" class="icon-btn" data-eye aria-label="Mostrar ou ocultar a senha">' + ic('eye') + '</button></div><p class="err" id="cf-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-cf="no">Cancelar</button><button type="submit" class="btn danger solid">Excluir</button></div></form>';
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    function close() { ov.remove(); document.removeEventListener('keydown', key, true); }
    ov.addEventListener('click', function (e) {
      if (e.target.closest('[data-cf=no]') || e.target === ov) close();
      var eye = e.target.closest('[data-eye]'); if (eye) { var i = ov.querySelector('#cf-pw'); i.type = i.type === 'password' ? 'text' : 'password'; i.focus(); }
    });
    ov.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault(); var pw = ov.querySelector('#cf-pw').value, er = ov.querySelector('#cf-err');
      if (!pw) { er.textContent = 'Digite a senha de exclusão.'; return; }
      Promise.resolve(run(pw)).then(close, function (x) { er.textContent = friendly(x); ov.querySelector('#cf-pw').select(); });
    });
    document.addEventListener('keydown', key, true); document.body.appendChild(ov); ov.querySelector('#cf-pw').focus();
  }
  /* Ao excluir alguém que tem tarefas: manter (sem responsável) ou apagar também */
  function ownerChoice(name, n, go) {
    var ov = document.createElement('div'); ov.className = 'cf-ov'; ov.id = 'cf';
    ov.innerHTML = '<form class="cf-box" role="dialog" aria-modal="true"><h3>O que fazer com as tarefas?</h3><p>' + esc(name) + ' tem ' + n + ' tarefa' + (n > 1 ? 's' : '') + '. Escolha:</p>' +
      '<label class="opt"><input type="radio" name="om" value="keep" checked><span><b>Manter as tarefas</b><small>Ficam sem responsável, com o nome marcado “(excluído)”. Você pode apagá-las depois.</small></span></label>' +
      '<label class="opt"><input type="radio" name="om" value="delete"><span><b>Excluir as tarefas também</b><small>Apaga as tarefas dele com comentários e fotos. Não dá para desfazer.</small></span></label>' +
      '<div class="foot"><button type="button" class="btn" data-cf="no">Cancelar</button><button type="submit" class="btn primary">Continuar</button></div></form>';
    function key(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }
    function close() { ov.remove(); document.removeEventListener('keydown', key, true); }
    ov.addEventListener('click', function (e) { if (e.target.closest('[data-cf=no]') || e.target === ov) close(); });
    ov.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var m = ov.querySelector('input[name=om]:checked').value; close(); go(m); });
    document.addEventListener('keydown', key, true); document.body.appendChild(ov); ov.querySelector('[data-cf=no]').focus();
  }
  function delGuard(title, run, o) {
    o = o || {};
    if (A.rules().delLock) return pwDialog(title, o.msg || 'Digite a senha de exclusão para continuar.', run);
    var go = function () { Promise.resolve(run('')).catch(fail); };
    if (o.confirm) ask(o.confirm, go, { title: title, ok: 'Excluir', danger: true, force: true }); else go();
  }
  var lastLock = null;
  function loadDel(n) { n = n || 0; Promise.resolve(DB.delInfo(S.wid)).then(function (i) { S.del = i; if (S.view === 'config') render(true); }).catch(function () { if (n < 4) setTimeout(function () { if (S.wid) loadDel(n + 1); }, 1200); }); }

  /* Tela "processando" (ícone do Acompanha se desenhando) e aviso de sucesso */
  var bz = 0, bzAt = 0, bzT = null, quiet = 0, flashing = false;
  function busy(d, txt) {
    var el = $('#loader'); if (!el) return; bz += d;
    clearTimeout(bzT);
    if (bz > 0) { if (!flashing) { $('#ld-txt').textContent = txt || 'Processando…'; if (!el.classList.contains('on')) { el.classList.add('on'); bzAt = Date.now(); } } }
    else { bz = 0; bzT = setTimeout(function () { if (bz === 0 && !flashing) el.classList.remove('on'); }, Math.max(0, 600 - (Date.now() - bzAt))); }
  }
  function flash(msg) {
    var el = $('#loader'); if (!el) return; flashing = true; el.classList.add('good', 'on'); $('#ld-txt').textContent = msg;
    setTimeout(function () { flashing = false; el.classList.remove('good'); if (bz === 0) el.classList.remove('on'); $('#ld-txt').textContent = 'Processando…'; }, 1500);
  }
  ['save', 'create', 'remove', 'saveWs', 'addMember', 'removeInvite', 'setRole', 'removeMember', 'addAtt', 'delAtt', 'signIn', 'signUp', 'reset', 'updatePassword'].forEach(function (k) {
    var o = DB[k]; if (!o) return;
    DB[k] = function () {
      var q = quiet > 0; if (!q) busy(1, k === 'signIn' ? 'Entrando…' : 'Processando…');
      var done = function () { if (!q) busy(-1); }, r;
      try { r = o.apply(DB, arguments); } catch (e) { done(); throw e; }
      return Promise.resolve(r).then(function (v) { done(); return v; }, function (e) { done(); throw e; });
    };
  });
  function friendly(e) { return e && e.pt && e.message ? e.message : (window.A_SUPPORT_MSG || 'Algo deu errado. Entre em contato com o suporte: (71) 98475-6524.'); }
  A.friendly = friendly;
  function fail(e) { toast(friendly(e), 'bad'); }
  var lastGErr = 0;
  function gErr(x) { try { console.debug('[erro técnico]', x); } catch (z) { } if (Date.now() - lastGErr > 15000) { lastGErr = Date.now(); toast(window.A_SUPPORT_MSG, 'bad'); } }
  window.addEventListener('error', function (ev) { if (ev && ev.message && /script error|resizeobserver/i.test(ev.message)) return; gErr(ev && ev.error || ev); });
  window.addEventListener('unhandledrejection', function (ev) { gErr(ev && ev.reason); });
  function hintBtn(id, text) { return '<button type="button" class="info-btn" data-act="hint" aria-label="Ajuda" title="Ajuda">' + ic('info') + '</button>'; }
  function lab(forId, text, hint, req) {
    return '<label class="lab" for="' + forId + '">' + esc(text) + (req ? ' <span class="req">*</span>' : '') + (hint ? hintBtn() : '') + '</label>' + (hint ? '<p class="hint" hidden>' + esc(hint) + '</p>' : '');
  }
  var beep = (function () {
    var ctx;
    return function () {
      try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(.0001, ctx.currentTime); g.gain.exponentialRampToValueAtTime(.2, ctx.currentTime + .02); g.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + .45);
        o.start(); o.stop(ctx.currentTime + .5);
      } catch (e) { }
    };
  })();

  /* ================= Dados ================= */
  function byId(id) { return S.tasks.filter(function (t) { return t.id === id; })[0]; }
  function fById(id) { return S.fields.filter(function (f) { return f.id === id; })[0]; }
  /* Avisos push para colegas (só funciona quando o push está ativado na instalação) */
  A.pn = pn; A.managersOf = managersOf; A.pushToggle = pushToggle; A.pushRefresh = pushRefresh;
  function pn(uids, title, body) {
    if (!DB.pushReady) return;
    var seen = {}; uids = (uids || []).filter(function (u) { if (!u || u === S.me.uid || seen[u]) return false; seen[u] = 1; return true; });
    if (uids.length) DB.pushNotify(uids, title, body, '#tarefas');
  }
  /* Aviso por tarefa: vai para o sino de quem recebeu (só o responsável) e também como push */
  var knownN = {};
  A.tnote = function (t, title, body, to) {
    if (!t || !S.me) return;
    var ty = /atribu|Nova tarefa/i.test(title) ? 'n_atrib' : /comentou/i.test(title) ? 'n_coment' : /checklist/i.test(title) ? 'n_check' : 'n_outros';
    var seen = {}, uids = (to || (t.assignedTo ? [t.assignedTo] : [])).filter(function (u) { if (!u || u === S.me.uid || seen[u]) return false; var mb = S.members.filter(function (m) { return m.uid === u; })[0]; if (!mb || (mb.prefs && mb.prefs[ty] === false)) return false; seen[u] = 1; return true; });
    if (!uids.length) return;
    DB.notifAdd(S.wid, uids, { id: A.newId(), taskId: t.id, title: t.title, text: String(title + (body ? ' — ' + body : '')).slice(0, 220), by: S.me.name, at: now(), read: false });
    pn(uids, title, t.title + (body ? ' — ' + body : ''));
  };
  A.unreadN = function () { return (S.notifs || []).filter(function (n) { return !n.read; }).length; };
  function markNotifs(ids, del) {
    var list = (S.notifs || []).filter(function (n) { return ids.indexOf(n.id) >= 0; });
    if (!list.length) return;
    if (del) DB.notifDel(S.wid, list.map(function (n) { return n.id; }));
    else DB.notifSave(S.wid, list.filter(function (n) { return !n.read; }).map(function (n) { return Object.assign({}, n, { read: true }); }));
  }
  function managersOf(t) { return S.members.filter(function (m) { return m.role === 'gestor' || (m.role === 'supervisor' && t.deptId && m.dept === t.deptId); }).map(function (m) { return m.uid; }); }
  function pushKey() { var k = window.PUSH_PUBLIC_KEY, b = atob((k + '='.repeat((4 - k.length % 4) % 4)).replace(/-/g, '+').replace(/_/g, '/')), a = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; }
  function tmo(pr, ms) { return Promise.race([pr, new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); })]); }
  function pushRefresh() {
    var tx = $('#push-txt'), bt = $('#push-btn'); if (!tx || !bt) return;
    if (!('PushManager' in window) || !window.Notification) { tx.textContent = 'Este navegador não suporta. No iPhone, abra o app instalado na tela de início.'; bt.hidden = true; return; }
    if (Notification.permission === 'denied') { tx.textContent = 'Bloqueado nas permissões do navegador. Libere para ativar.'; bt.disabled = true; bt.textContent = 'Ativar'; return; }
    tmo(navigator.serviceWorker.ready, 6000).then(function (r) { return r.pushManager.getSubscription(); }).then(function (sub) {
      var on = !!sub && Notification.permission === 'granted';
      tx.textContent = on ? 'Ligado neste aparelho: avisa de tarefas novas, aprovações e prazos, mesmo com o app fechado.' : 'Desligado. Ative para receber avisos mesmo com o app fechado.';
      bt.textContent = on ? 'Desligar' : 'Ativar'; bt.disabled = false; bt.setAttribute('data-on', on ? '1' : '');
    }).catch(function () { tx.textContent = 'Não foi possível verificar agora.'; });
  }
  function pushToggle() {
    var bt = $('#push-btn'); if (!bt || bt.disabled) return; bt.disabled = true;
    tmo(navigator.serviceWorker.ready, 6000).then(function (reg) {
      if (bt.getAttribute('data-on')) {
        return reg.pushManager.getSubscription().then(function (sub) { if (!sub) return; var ep = sub.endpoint; return sub.unsubscribe().then(function () { return DB.pushDel(ep); }); }).then(function () { toast('Avisos do celular desligados'); });
      }
      return Notification.requestPermission().then(function (perm) {
        if (perm !== 'granted') { toast('Permissão não concedida.', 'warn'); return; }
        var tz = new Date().getTimezoneOffset();
        var go = function () { return tmo(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: pushKey() }), 20000).then(function (sub) { return DB.pushSave(S.wid, S.me.uid, sub, tz); }); };
        return reg.pushManager.getSubscription().then(function (old) {
          if (!old) return go();
          return DB.pushSave(S.wid, S.me.uid, old, tz).catch(function () { return old.unsubscribe().then(go); }); // aparelho já era de outra conta
        }).then(function () { toast('Avisos do celular ligados'); });
      });
    }).catch(function () { toast('Não foi possível ativar os avisos agora.', 'bad'); }).then(function () { bt.disabled = false; pushRefresh(); });
  }
  setInterval(function () { var e = document.getElementById('sc-t1'); if (!e) return; var p = e.textContent.split(':').map(Number), s = p[0] * 3600 + p[1] * 60 + p[2] + 1; e.textContent = [Math.floor(s / 3600) % 100, Math.floor(s % 3600 / 60), s % 60].map(function (n) { return ('0' + n).slice(-2); }).join(':'); }, 1000);
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'tf-ck-new') { e.preventDefault(); tfCkAdd(); } });
  function selT(ok) { return S.tasks.filter(function (t) { return S.sel && S.sel[t.id] && (!ok || ok(t)); }); }
  function saveTask(t) { return DB.save(S.wid, 'tasks', t).catch(fail); }
  function saveField(f) { return DB.save(S.wid, 'fields', f).catch(fail); }

  var DEFAULT_FIELDS = [
    { name: 'Tipo de serviço', type: 'list', options: ['Instalação', 'Manutenção', 'Suporte técnico', 'Troca de equipamento', 'Vistoria'], hint: 'O tipo de atividade que será feita.', required: false },
    { name: 'Prioridade', type: 'list', options: ['Baixa', 'Normal', 'Alta', 'Urgente'], hint: 'Quão urgente é.', required: false }
  ];
  var nicheAsked = false;
  function nicheModal(first) {
    var cur = (S.ws.rules && S.ws.rules.niche) || (first ? 'geral' : '');
    modal('<h2>' + (first ? 'Que tipo de negócio é o seu?' : 'Tipo de negócio') + '</h2><p class="sub">' + (first ? 'Vamos deixar o sistema pronto para o seu dia a dia: campos, motivos de pausa e rotinas sugeridas. Você pode mudar tudo depois.' : 'Aplicar um tipo adiciona os campos que faltam, troca os motivos de pausa e cria rotinas sugeridas (desativadas, para você revisar).') + '</p><form id="niche-form" data-first="' + (first ? '1' : '') + '" novalidate>' + A.nicheOptionsHtml(cur) + '<p class="err" id="nc-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="niche-skip">' + (first ? 'Começar do zero' : 'Cancelar') + '</button><button class="btn primary" type="submit">' + (first ? 'Começar' : 'Aplicar') + '</button></div></form>');
  }
  function applyNiche(id, first) {
    var n = A.nicheById(id); if (!n) return Promise.resolve();
    var have = S.fields.map(function (f) { return f.name.toLowerCase(); }), ord = S.fields.length, jobs = [];
    n.fields.forEach(function (f) { if (have.indexOf(f.name.toLowerCase()) < 0) jobs.push(DB.save(S.wid, 'fields', Object.assign({ id: A.newId(), order: ord++ }, f))); });
    var r = Object.assign({}, S.ws.rules || {}); r.niche = id;
    jobs.push(DB.saveWs(S.wid, { pauseReasons: n.reasons.slice(), rules: r, seeded: true }));
    if (!first || true) n.routines.forEach(function (x) {
      if (S.recurring.some(function (y) { return (y.title || '').toLowerCase() === x.title.toLowerCase(); })) return;
      jobs.push(Promise.resolve(DB.save(S.wid, 'recurring', { id: A.newId(), title: x.title, why: '', how: '', checklist: x.checklist.slice(), assignedTo: '', assignedName: '', teamId: '', teamName: '', deptId: '', deptName: '', pStart: x.pStart, pEnd: x.pEnd, freq: x.freq, days: x.days.slice(), dom: 1, active: false, createdBy: S.me.uid })).catch(function () { }));
    });
    return Promise.all(jobs);
  }
  function seedDefaults() {
    if (seeding || !A.isGestor() || S.ws.seeded || S.fields.length) { if (A.isGestor() && !S.ws.seeded && S.fields.length) DB.saveWs(S.wid, { seeded: true }); return; }
    if (!(S.ws.rules && S.ws.rules.niche) && localStorage.getItem('ft_newkind') === 'personal') {
      if (nicheAsked) return; nicheAsked = true; try { localStorage.removeItem('ft_newkind'); } catch (e) { }
      applyNiche('geral', true).then(function () { setMode('comum', true); }).catch(fail); return;
    }
    if (!(S.ws.rules && S.ws.rules.niche)) { if (!nicheAsked && S.ready.ws && S.ready.fields) { nicheAsked = true; setTimeout(function () { nicheModal(true); }, 500); } return; }
    seeding = true;
    Promise.all(DEFAULT_FIELDS.map(function (f, i) { return DB.save(S.wid, 'fields', Object.assign({ id: A.newId(), order: i }, f)); }))
      .then(function () { return DB.saveWs(S.wid, { seeded: true }); }).catch(fail);
  }

  function start(user, p) {
    if (started && S.me && S.me.uid === user.uid) return;
    teardown();
    try { if (localStorage.getItem('ft_prefs_uid') !== user.uid) { var keepTheme = { theme: A.prefs.theme, accent: A.prefs.accent, confirm: A.prefs.confirm }; Object.keys(A.prefs).forEach(function (k) { delete A.prefs[k]; }); Object.assign(A.prefs, A.DEFAULT_PREFS, keepTheme); localStorage.setItem('ft_prefs', JSON.stringify(A.prefs)); localStorage.setItem('ft_prefs_uid', user.uid); A.applyTheme(); } } catch (e) { }
    S.me = { uid: user.uid, name: p.name, email: p.email || user.email, role: p.role, dept: p.dept || '' }; S.wid = p.wid; S.ready = {}; prefsLoaded = false;
    var done = function (k) { return function (v) { S[k] = v; S.ready[k] = 1; changed(); }; };
    unsub = DB.listen(p.wid, {
      ws: function (w) { S.ws = w || {}; S.ready.ws = 1; try { if (S.ws.name || S.ws.logo) localStorage.setItem('ft_brand', JSON.stringify({ name: S.ws.name || '', logo: S.ws.logo || '' })); } catch (e) { } changed(); },
      tasks: function (v) { S.rawTasks = v; S.ready.tasks = 1; changed(); }, teams: done('teams'), people: done('people'),
      departments: function (v) { S.departments = v; changed(); },
      comments: function (v) { S.comments = v; changed(); },
      notifs: function (v) {
        v.sort(function (a, b) { return (b.at || 0) - (a.at || 0); });
        var first = !S.ready.notifs; S.ready.notifs = 1;
        var fresh = v.filter(function (n) { return !n.read && !knownN[n.id]; }); v.forEach(function (n) { knownN[n.id] = 1; });
        S.notifs = v;
        if (!first && fresh.length && shown) { toast('🔔 ' + fresh[0].text + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ')' : ''), 'warn'); if (A.prefs.sound) beep(); }
        if (shown) renderChrome(); else changed();
      },
      recurring: function (v) { S.recurring = v; changed(); },
      invites: function (v) { S.invites = v; if (shown) render(); },
      fields: function (v) { v.sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); S.fields = v; S.ready.fields = 1; changed(); },
      members: function (v) {
        S.members = v; S.ready.members = 1;
        var m = v.filter(function (x) { return x.uid === S.me.uid; })[0];
        if (m) { S.me.role = m.role || S.me.role; S.me.dept = m.dept || ''; S.me.name = m.name || S.me.name; if (!prefsLoaded && m.prefs && Object.keys(m.prefs).length) { A.savePrefs(m.prefs, true); prefsLoaded = true; } }
        changed();
      },
      error: function (e) { toast(friendly(e), 'bad'); }
    });
    started = true;
  }
  function teardown() { nicheAsked = false; if (unsub) { unsub(); unsub = null; } started = false; S.me = null; S.wid = null; S.tasks = []; S.rawTasks = []; S.fields = []; S.members = []; S.teams = []; S.people = []; S.departments = []; S.comments = []; S.notifs = []; knownN = {}; S.recurring = []; S.del = null; lastLock = null; S.invites = []; S.ws = {}; S.ready = {}; }

  var shown = false;
  function changed() {
    S.tasks = (S.rawTasks || []).filter(A.canSee);
    if (!(S.ready.ws && S.ready.tasks && S.ready.fields && S.ready.members && S.ready.teams && S.ready.people)) return;
    var lk = !!(S.ws.rules && S.ws.rules.delLock); if (S.ready.ws && lk !== lastLock) { lastLock = lk; loadDel(); }
    if (!shown) {
      shown = true; $('#boot').hidden = true; $('#auth').hidden = true; $('#app').hidden = false;
      seedDefaults(); route(true); checkAlerts(true); checkUpdate(); return;
    }
    seedDefaults(); render(); checkAlerts(); refreshDetail(); genRoutines();
  }

  A.onPrefsSaved = function () {
    clearTimeout(saveT);
    prefsDirty = true;
    saveT = setTimeout(flushPrefs, 900);
  };
  var prefsDirty = false;
  function flushPrefs() { clearTimeout(saveT); if (!prefsDirty) return; prefsDirty = false; if (S.wid && S.me) DB.saveMember(S.wid, S.me.uid, { prefs: A.prefs }).catch(function () { }); }
  window.addEventListener('pagehide', flushPrefs);

  /* ================= Login ================= */
  function showAuth(msg) {
    if (A.helpUnmount) A.helpUnmount();
    shown = false; $('#boot').hidden = true; $('#app').hidden = true; closeModal(); $('#notif-root').innerHTML = '';
    var a = $('#auth'); a.hidden = false; a.innerHTML = A.authHtml(msg);
  }
  function onAuthSubmit() {
    var mode = S.authMode, err = $('#a-err'), btn = $('#auth-form button[type=submit]');
    function v(id) { var e = $('#' + id); return e ? e.value : ''; }
    var email = v('a-email').trim(), pw = v('a-pw');
    err.textContent = '';
    if (!email) { err.textContent = 'Digite seu e-mail.'; return; }
    if (mode !== 'reset' && !pw) { err.textContent = 'Digite sua senha.'; return; }
    btn.disabled = true; var old = btn.textContent; btn.textContent = 'Aguarde…';
    var p;
    if (mode === 'up') {
      var kind = S.authType || 'company', comp = kind === 'personal' ? (v('a-name').trim() ? 'Pessoal de ' + v('a-name').trim() : '') : kind === 'invited' ? '' : v('a-company');
      if (kind === 'company' && !comp.trim()) { err.textContent = 'Digite o nome da empresa.'; btn.disabled = false; btn.textContent = old; return; }
      try { if (kind === 'invited') localStorage.removeItem('ft_newkind'); else localStorage.setItem('ft_newkind', kind); } catch (e) { }
      p = DB.signUp({ company: comp, name: v('a-name'), email: email, pw: pw });
    }
    else if (mode === 'reset') p = Promise.resolve().then(function () { return DB.reset(email); }).then(function () { err.style.color = 'var(--ok)'; err.textContent = 'Pronto! Veja seu e-mail para redefinir a senha.'; });
    else {
      var fl = {}; try { fl = JSON.parse(localStorage.getItem('ft_fail') || '{}'); } catch (e) { }
      if (fl.n >= 5 && Date.now() < (fl.t || 0) + 60000 * Math.min(10, fl.n - 4)) { var wt = Math.ceil(((fl.t || 0) + 60000 * Math.min(10, fl.n - 4) - Date.now()) / 1000); err.textContent = 'Muitas tentativas. Aguarde ' + wt + 's e tente de novo (ou use “Esqueci a senha”).'; btn.disabled = false; btn.textContent = old; return; }
      p = Promise.resolve(DB.signIn(email, pw)).then(function (r) { try { localStorage.removeItem('ft_fail'); } catch (e) { } return r; }, function (e) { try { localStorage.setItem('ft_fail', JSON.stringify({ n: (fl.n || 0) + 1, t: Date.now() })); } catch (x) { } throw e; });
    }
    Promise.resolve(p).then(function (r) { if (r !== 'confirm') { try { sessionStorage.removeItem('ft_frase'); } catch (e) { } } if (r !== 'confirm' && mode === 'in') flash('Logado com sucesso!'); else if (r !== 'confirm' && mode === 'up') flash('Conta criada com sucesso!'); if (r === 'confirm') { err.style.color = 'var(--ok)'; err.textContent = 'Conta criada! Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, volte aqui e entre.'; } }).catch(function (e) { err.style.color = ''; err.textContent = friendly(e); })
      .then(function () { var b = $('#auth-form button[type=submit]'); if (b) { b.disabled = false; b.textContent = old; } });
  }

  A.confetti = function () {
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var box = document.createElement('div'); box.className = 'confetti'; var cs = ['#0A7C86', '#10a9b2', '#f5b301', '#ea580c', '#db2777', '#7c3aed', '#16a34a'];
    for (var i = 0; i < 44; i++) { var s = document.createElement('i'); s.style.left = (Math.random() * 100) + '%'; s.style.background = cs[i % cs.length]; s.style.animationDelay = (Math.random() * .25) + 's'; s.style.animationDuration = (1.1 + Math.random() * .9) + 's'; s.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); s.style.setProperty('--rot', (Math.random() * 720 - 360) + 'deg'); box.appendChild(s); }
    document.body.appendChild(box); setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, 2400);
  };
  /* ================= Render ================= */
  function now() { return Date.now(); }
  function renderChrome() {
    var c = A.chromeHtml(), al = A.alerts(now());
    var setH = function (el, h) { if (el && el._h !== h) { el.innerHTML = h; el._h = h; } };
    setH($('#tabs'), c.tabs); setH($('#bottom'), c.bottom); setH($('#brand'), c.brand); setH($('#menu-root'), A.menuHtml()); setH($('#upd-root'), A.updBannerHtml());
    var nLate = al.late.length, nSoon = al.soon.length, n = nLate + nSoon + A.pending().length + A.unreadN();
    setH($('#bell-btn'), ic('bell') + (n ? '<span class="badge' + (nLate ? '' : ' soft') + '">' + (n > 99 ? '99+' : n) + '</span>' : ''));
    $('#bell-btn').setAttribute('aria-label', 'Notificações' + (n ? ' (' + n + ' pendentes)' : ''));
    setH($('#theme-btn'), ic(A.isDark() ? 'sun' : 'moon'));
    var ph = A.photoOf(S.me.uid); setH($('#me-btn'), ph ? '<img src="' + esc(A.safeImg(ph)) + '" alt="">' : esc((S.me.name || '?').charAt(0).toUpperCase()));
    document.title = (S.ws.name || A.appName) + ' · ' + A.appName; if (A.helpMount) A.helpMount();
    $('#install-btn').hidden = !S.installEvt;
    if (S.notifOpen) $('#notif-root').innerHTML = A.notifHtml(now());
  }
  function openDetails() { return A.$$('details.hist[open]').map(function (d) { var a = d.closest('article'); return a && a.id; }).filter(Boolean); }
  function reopenDetails(ids) { ids.forEach(function (id) { var d = $('#' + id + ' details.hist'); if (d) d.open = true; }); }
  function render(full) {
    if (!S.me || !shown) return;
    renderChrome();
    var main = $('#main'), t = now(), ae = document.activeElement, fid = ae && ae.id, ss = ae && ae.selectionStart;
    if (S.view === 'tarefas' && !full && $('#t-list')) {
      var od = openDetails(), lh = A.tasksListHtml(t); if ($('#t-list')._h !== lh) { $('#t-list').innerHTML = lh; $('#t-list')._h = lh; } main._h = null; reopenDetails(od); return;
    }
    var od2 = openDetails(), html, agb = $('#ag-body'), ags = agb ? agb.scrollTop : null;
    if (S.view === 'tarefas') html = A.tasksHtml(t);
    else if (S.view === 'hoje') html = A.hojeHtml(t);
    else if (S.view === 'agenda') html = A.agendaHtml(t);
    else if (S.view === 'novidades') html = A.novHtml();
    else if (S.view === 'dashboard') html = A.canView('dashboard') ? A.dashHtml(t) : '<div class="empty"><h3>Sem acesso ao Dashboard</h3></div>';
    else if (S.view === 'relatorios') html = A.canView('relatorios') ? A.reportHtml(t) : '<div class="empty"><h3>Sem acesso aos Relatórios</h3></div>';
    else if (S.view === 'rotinas') html = A.canView('rotinas') ? A.routinesHtml() : '<div class="empty"><h3>Só gestor e supervisor editam rotinas</h3></div>';
    else if (S.view === 'equipes') html = A.canView('equipes') ? A.teamsHtml() : '<div class="empty"><h3>Só o gestor edita equipes e pessoas</h3></div>';
    else if (S.view === 'campos') html = A.isGestor() ? A.fieldsHtml() : '<div class="empty"><h3>Só o gestor edita os campos</h3></div>';
    else html = A.settingsHtml();
    if (S.view === 'hoje' || S.view === 'tarefas') html = A.saudacaoHtml() + html;
    if (main._h !== html || main._v !== S.view) { var sy = window.scrollY, same = main._v === S.view; var chg = main._v && main._v !== S.view; main.innerHTML = html; main._h = html; main._v = S.view; if (chg) { main.classList.remove('vt'); void main.offsetWidth; main.classList.add('vt'); } if (same && !full) window.scrollTo(0, sy); }
    reopenDetails(od2);
    try { var dn = S.tasks.filter(function (x) { return x.status === 'done' && x.assignedTo === S.me.uid; }).length; if (S._dn != null && dn > S._dn && A.prefs.celebrate !== false) A.confetti(); S._dn = dn; } catch (e) { }
    if (S.view === 'agenda') { var nb = $('#ag-body'); if (nb) { if (ags != null && main._ag) nb.scrollTop = ags; else { var nn = new Date(); nb.scrollTop = Math.max(0, (S.ag.mode !== 'month' ? (nn.getHours() - 1) * 56 : 0)); } main._ag = 1; } } else main._ag = 0;
    if (S.view === 'config' && DB.pushReady) A.pushRefresh();
    try { var sl = window.getSelection(); if (sl && sl.isCollapsed && !/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || '')) sl.removeAllRanges(); } catch (e) { } // some navegadores mostram um cursor “|” solto no texto
    if (fid && $('#' + fid) && ae.tagName !== 'BODY') { var n = $('#' + fid); n.focus(); try { if (ss != null) n.setSelectionRange(ss, ss); } catch (e) { } }
    var li = $('#install-btn2'); if (li) li.hidden = !S.installEvt;
  }
  /* ---- Atualizações: confere se saiu versão nova (changelog.json no site) ---- */
  function checkUpdate(manual) {
    if (navigator.onLine === false) { if (manual) toast('Sem internet para verificar agora'); return Promise.resolve(); }
    try { navigator.serviceWorker && navigator.serviceWorker.getRegistration().then(function (r) { r && r.update(); }).catch(function () { }); } catch (x) { }
    return fetch('changelog.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (list) {
      if (!Array.isArray(list)) return; list = list.filter(function (v) { return v && v.version; }).sort(function (a, b) { return A.vcmp(b.version, a.version); });
      var was = A.updAvailable(); S.changelog = list; renderChrome();
      if (S.view === 'novidades') render(true);
      if (manual) toast(A.updAvailable() ? 'Há uma versão nova disponível' : 'Você já está na versão mais recente');
      else if (!was && A.updAvailable()) { /* banner já aparece via renderChrome */ }
    }).catch(function () { if (manual) toast('Não foi possível verificar agora. Tente de novo em instantes.', 'warn'); });
  }
  A.checkUpdate = checkUpdate;
  /* Tela de carregamento enquanto atualiza (mantém a versão atual até a pessoa aceitar) */
  function updOverlay(v) {
    var o = document.getElementById('upd-ov'); if (!o) { o = document.createElement('div'); o.id = 'upd-ov'; document.body.appendChild(o); }
    o.innerHTML = '<div class="upd-box"><div class="upd-spin"></div><b>Atualizando o Acompanha…</b><span>' + (v ? 'Indo para a versão v' + esc(v) + '. ' : '') + 'Não feche esta tela. Seus dados estão salvos.</span></div>';
  }
  A.applyUpdate = function () {
    if (S.updating) return; S.updating = 1;
    var nv = S.changelog && S.changelog[0] ? S.changelog[0].version : ''; updOverlay(nv);
    var gone = false, go = function () { if (gone) return; gone = true; setTimeout(function () { location.reload(); }, 900); };
    var hard = function () {
      if (gone) return;
      Promise.resolve().then(function () { return navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : 0; })
        .then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : 0; }).then(go, go);
    };
    if (!navigator.serviceWorker) return hard();
    setTimeout(hard, 25000);
    navigator.serviceWorker.getRegistration().then(function (reg) {
      if (!reg) return hard();
      var ask = function () {
        var sw = reg.active; if (!sw) return hard();
        var ch = new MessageChannel(); ch.port1.onmessage = function () { go(); };
        sw.postMessage({ type: 'usar-nova' }, [ch.port2]); setTimeout(function () { if (!gone) hard(); }, 10000);
      };
      reg.update().catch(function () { }).then(function () {
        var w = reg.installing || reg.waiting;
        if (!w || w.state === 'activated') return ask();
        w.addEventListener('statechange', function () { if (w.state === 'activated') ask(); });
      });
    }).catch(hard);
  };
  setInterval(function () { if (S.me && document.visibilityState === 'visible') checkUpdate(); }, 10 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (S.me && document.visibilityState === 'visible') checkUpdate(); });
  function route(full) {
    var h = (location.hash || '').slice(1), ok = A.navItems().map(function (n) { return n[0]; }); if (A.canView('rotinas')) ok.push('rotinas');
    if (ok.indexOf(h) < 0) h = ok.indexOf(A.prefs.startView) >= 0 ? A.prefs.startView : 'tarefas';
    S.view = h; S.confirmDel = null; S.menuOpen = false; if (h === 'novidades') { try { localStorage.setItem('ft_nov_seen', A.VERSION); } catch (e) { } } render(true); if (full !== 'keep') window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function () { if (S.me && shown) route(); });

  /* ================= Avisos (sino + navegador) ================= */
  var FK = 'ft_fired';
  function fired() { try { return JSON.parse(localStorage.getItem(FK) || '{}'); } catch (e) { return {}; } }
  function checkAlerts(first) {
    if (!S.me) return;
    var t = now(), al = A.alerts(t), F = fired(), news = [], changedF = false;
    Object.keys(F).forEach(function (k) { if (t - F[k] > 3 * 86400000) { delete F[k]; changedF = true; } });
    [['late', al.late], ['soon', al.soon]].forEach(function (g) {
      g[1].forEach(function (x) {
        var key = x[0].id + ':' + x[1].k;
        if (!F[key]) { F[key] = t; changedF = true; news.push(x); }
      });
    });
    if (changedF) { try { localStorage.setItem(FK, JSON.stringify(F)); } catch (e) { } }
    if (news.length) {
      if (news.length <= 3) news.forEach(function (x) { toast((x[1].k === 'soon' ? '⏰ ' : '⚠️ ') + x[0].title + ' — ' + x[1].label, x[1].cls === 'bad' ? 'bad' : 'warn'); });
      else toast('⚠️ ' + news.length + ' tarefas precisam de atenção — veja o sino.', 'warn');
      if (A.prefs.sound && !first) beep(); else if (A.prefs.sound) beep();
      if (A.prefs.browserNotify && window.Notification && Notification.permission === 'granted') {
        news.slice(0, 3).forEach(function (x) { try { new Notification(x[1].k === 'soon' ? 'Tarefa vencendo' : 'Tarefa fora do prazo', { body: x[0].title + ' — ' + x[1].label, icon: 'icons/icon-192.png', tag: x[0].id }); } catch (e) { } });
      }
    }
    renderChrome();
  }
  setInterval(function () { if (S.me && shown) checkAlerts(); }, 20000);

  /* ================= Relógio ao vivo ================= */
  var tick = 0;
  setInterval(function () {
    if (!S.me || !shown) return;
    var t = now(); tick++;
    A.$$('[data-live]').forEach(function (el) {
      var task = byId(el.getAttribute('data-id')); if (!task) return;
      el.textContent = el.getAttribute('data-live') === 'w' ? A.fmtClock(A.worked(task, t)) : A.fmtDur(A.paused(task, t) - A.pausedBefore(task, t));
    });
    if (tick % 30 === 0 && !$('#modal-root').firstChild && (S.view === 'tarefas' || S.view === 'dashboard' || S.view === 'hoje' || S.view === 'agenda')) render();
  }, 1000);

  /* ================= Ações de tarefa ================= */
  function closeSeg(t, tt) { var g = t.segs[t.segs.length - 1]; if (g && !g.e) g.e = tt; }
  function doStart(t) { t.segs = [{ k: 'w', s: now(), e: null }]; t.status = 'running'; A.logT(t, 'iniciou a tarefa'); saveTask(t); toast('Tarefa iniciada'); }
  function doResume(t) { var tt = now(); closeSeg(t, tt); t.segs.push({ k: 'w', s: tt, e: null }); t.status = 'running'; delete t.returned; A.logT(t, 'retomou a tarefa'); saveTask(t); }
  function noteModal(kind, t) {
    var ret = kind === 'return';
    modal('<h2>' + (ret ? 'Devolver para ajuste' : 'Recusar tarefa') + '</h2><p class="sub">' + esc(t.title) + '</p><form id="' + kind + '-form" data-id="' + esc(t.id) + '" novalidate style="margin-top:12px"><div class="fld"><label class="lab" for="nt-text">' + (ret ? 'O que precisa ser ajustado?' : 'Motivo da recusa') + ' <span class="req">*</span></label><textarea id="nt-text" rows="3" maxlength="300"></textarea></div><p class="err" id="nt-err" role="alert"></p>' +
      '<div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn ' + (ret ? 'warn' : 'danger solid') + '" type="submit">' + (ret ? 'Devolver' : 'Recusar') + '</button></div></form>', 'sm');
  }
  function pauseModal(t) {
    var R = A.pauseReasons();
    modal('<h2>Pausar tarefa</h2><p class="sub">' + esc(t.title) + '</p><form id="pause-form" data-id="' + esc(t.id) + '" novalidate style="margin-top:12px">' +
      '<div class="fld"><label class="lab" for="p-reason">Motivo da pausa</label><select id="p-reason">' + R.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join('') + '<option value="__other">Outro motivo…</option></select>' +
      '<input type="text" id="p-other" maxlength="80" placeholder="Qual o motivo?" ' + (R.length ? 'hidden ' : '') + 'style="margin-top:6px"></div>' +
      '<div class="fld" style="margin-top:10px"><label class="lab" for="p-note">Observação (opcional)</label><input type="text" id="p-note" maxlength="140" placeholder="Ex.: cliente pediu para voltar às 15h"></div>' +
      '<p class="err" id="p-err" role="alert"></p>' +
      '<div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn warn" type="submit">' + ic('pause', 'fill') + 'Pausar</button></div></form>', 'sm');
    if (!R.length) $('#p-reason').value = '__other';
  }
  function finishModal(t) {
    var rv = A.needsReview(t);
    modal('<h2>' + (rv ? 'Enviar para conferência' : 'Concluir tarefa') + '</h2><p class="sub">' + (rv ? 'Seu gestor ou supervisor vai conferir antes de a tarefa ser concluída.<br>' : '') + esc(t.title) + '</p><form id="finish-form" data-id="' + esc(t.id) + '" style="margin-top:12px"><div class="fld">' + lab('f-result', 'Resultado / observação (opcional)', 'Registre o que foi feito de fato, o que ficou pendente ou qualquer detalhe útil para o relatório.') + '<textarea id="f-result" placeholder="O que foi feito?"></textarea></div>' +
      '<div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn good" type="submit">' + ic('check') + (rv ? 'Enviar' : 'Concluir') + '</button></div></form>', 'sm');
  }

  /* ---------- Equipes e pessoas ---------- */
  function byTeam(id) { return id ? S.teams.filter(function (x) { return x.id === id; })[0] : null; }
  function byPerson(id) { return S.people.filter(function (x) { return x.id === id; })[0]; }
  function ownCount() { var n = A.$$('#tf-owners [data-ow]:checked').length, e = $('#tf-owners-n'); if (e) e.textContent = n > 1 ? n + ' responsáveis: serão criadas ' + n + ' tarefas.' : ''; }
  function ownerList(teamId, selected) {
    var tm = byTeam(teamId), list = A.roster();
    if (tm && (tm.memberIds || []).length) list = A.teamMembers(tm);
    if (!A.isGestor() && A.isSup() && A.myDept()) list = list.filter(function (r) { return r.dept === A.myDept() || r.id === S.me.uid || selected.indexOf(r.id) >= 0; });
    if (!A.isGestor() && A.isSup() && !list.some(function (r) { return r.id === S.me.uid; })) list.unshift({ id: S.me.uid, name: S.me.name, login: true });
    return list;
  }
  function ownersHtml(teamId, selected) {
    var list = ownerList(teamId, selected), n = list.filter(function (r) { return selected.indexOf(r.id) >= 0; }).length;
    return '<label class="pick-i ow-all"><input type="checkbox" data-ow-all' + (list.length && n === list.length ? ' checked' : '') + '> <b>Todos (' + list.length + ')</b></label>' + list.map(function (r) {
      return '<label class="pick-i"><input type="checkbox" data-ow="' + esc(r.id) + '"' + (selected.indexOf(r.id) >= 0 ? ' checked' : '') + '> <span>' + esc(r.name) + (r.login ? '' : ' (sem login)') + '</span></label>';
    }).join('') || '<span class="sub">Ninguém para escolher. Cadastre pessoas na aba Equipes.</span>';
  }
  function ownerOptions(teamId, selected, fallbackName) {
    var tm = byTeam(teamId), list = A.roster();
    if (tm && (tm.memberIds || []).length) list = A.teamMembers(tm);
    var gest = A.isGestor();
    if (!gest && A.isSup() && A.myDept()) list = list.filter(function (r) { return r.dept === A.myDept() || r.id === S.me.uid || r.id === selected; });
    else if (!gest) { // funcionário só atribui a si mesmo
      list = list.filter(function (r) { return r.id === S.me.uid || r.id === selected; });
      if (!list.some(function (r) { return r.id === S.me.uid; })) list.unshift({ id: S.me.uid, name: S.me.name, login: true });
    }
    var h = gest || A.isSup() ? '<option value="">— Sem responsável —</option>' : '', found = false;
    if (!gest && A.isSup() && !list.some(function (r) { return r.id === S.me.uid; })) list.unshift({ id: S.me.uid, name: S.me.name, login: true });
    var opt = function (r) { if (r.id === selected) found = true; return '<option value="' + esc(r.id) + '"' + (r.id === selected ? ' selected' : '') + '>' + esc(r.name) + (r.login ? '' : ' (sem login)') + '</option>'; };
    list.forEach(function (r) { h += opt(r); });
    if (tm && (tm.memberIds || []).length && (gest || A.isSup())) { // quem está fora da equipe também pode ser escolhido (tarefas antigas, trocas)
      var inList = {}; list.forEach(function (r) { inList[r.id] = 1; });
      var rest = A.roster().filter(function (r) { return !inList[r.id] && (gest || !A.myDept() || r.dept === A.myDept() || r.id === selected); });
      if (rest.length) h += '<optgroup label="Fora desta equipe">' + rest.map(opt).join('') + '</optgroup>';
    }
    if (selected && !found) h += '<option value="' + esc(selected) + '" selected>' + esc(fallbackName || 'Responsável atual') + '</option>';
    return h;
  }
  function personForm(p) {
    modal('<h2>' + (p ? 'Editar pessoa' : 'Nova pessoa') + '</h2><p class="sub">Pessoa sem login: aparece na lista de responsáveis, mas não acessa o sistema. Para quem precisa entrar, use Configurações &gt; Usuários.</p><form id="person-form" data-id="' + (p ? esc(p.id) : '') + '" novalidate style="margin-top:10px"><div class="grid2">' +
      '<div class="fld span2"><label class="lab" for="pp-name">Nome <span class="req">*</span></label><input type="text" id="pp-name" maxlength="60" value="' + esc(p ? p.name : '') + '"></div>' +
      '<div class="fld"><label class="lab" for="pp-job">Função (opcional)</label><input type="text" id="pp-job" maxlength="50" placeholder="Ex.: Técnico de campo" value="' + esc(p ? p.job || '' : '') + '"></div>' +
      '<div class="fld"><label class="lab" for="pp-phone">Telefone (opcional)</label><input type="text" id="pp-phone" maxlength="30" inputmode="tel" value="' + esc(p ? p.phone || '' : '') + '"></div>' + (A.deptsOn() ? '<div class="fld span2"><label class="lab" for="pp-dept">Departamento</label><select id="pp-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === (p && p.deptId) ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
      '<p class="err" id="pp-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form>', 'sm');
  }
  function teamForm(tm) {
    var ids = tm ? tm.memberIds || [] : [], R = A.roster();
    modal('<h2>' + (tm ? 'Editar equipe' : 'Nova equipe') + '</h2><form id="team-form" data-id="' + (tm ? esc(tm.id) : '') + '" novalidate style="margin-top:10px">' +
      '<div class="fld"><label class="lab" for="tm-name">Nome da equipe <span class="req">*</span></label><input type="text" id="tm-name" maxlength="60" placeholder="Ex.: Equipe Instalação" value="' + esc(tm ? tm.name : '') + '"></div>' + (A.deptsOn() ? '<div class="fld span2"><label class="lab" for="tm-dept">Departamento</label><select id="tm-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === (tm && tm.deptId) ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '') + 
      '<div class="lab" style="margin-top:12px">Membros</div>' +
      (R.length ? '<div class="pick">' + R.map(function (r) { return '<label class="pick-i"><input type="checkbox" data-member="' + esc(r.id) + '"' + (ids.indexOf(r.id) >= 0 ? ' checked' : '') + '> <span>' + esc(r.name) + '</span> <em>' + (r.login ? 'com login' : 'sem login') + '</em></label>'; }).join('') + '</div>' : '<p class="sub">Cadastre pessoas primeiro (botão “Nova pessoa”).</p>') +
      '<p class="err" id="tm-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar equipe</button></div></form>');
  }
  // mantém o nome gravado nas tarefas em dia quando alguém renomeia pessoa/equipe
  function renameInTasks(kind, id, name) {
    S.tasks.forEach(function (t) {
      if (kind === 'person' && t.assignedTo === id && t.assignedName !== name) { t.assignedName = name; saveTask(t); }
      if (kind === 'dept' && t.deptId === id && t.deptName !== name) { t.deptName = name; saveTask(t); }
      if (kind === 'team' && t.teamId === id && t.teamName !== name) { t.teamName = name; saveTask(t); }
    });
  }

  /* ---------- Formulário da tarefa ---------- */
  function cfInput(f, t) {
    var id = 'cf-' + f.id, v = t && t.cf ? t.cf[f.id] : '', h = '<div class="fld">' + lab(id, f.name, f.hint, f.required);
    if (f.type === 'list') {
      var opts = (f.options || []).slice(); if (v && opts.indexOf(v) < 0) opts.push(v);
      h += '<select id="' + id + '" data-cf="' + esc(f.id) + '"><option value="">—</option>' + opts.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + (A.isGestor() ? '<option value="__new">＋ Nova opção…</option>' : '') + '</select><input type="text" data-cfnew="' + esc(f.id) + '" placeholder="Nome da nova opção" hidden style="margin-top:6px">';
    } else if (f.type === 'bool') h += '<label style="display:flex;gap:8px;align-items:center;min-height:40px"><input type="checkbox" id="' + id + '" data-cf="' + esc(f.id) + '"' + (v ? ' checked' : '') + '> Sim</label>';
    else h += '<input type="' + (f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text') + '" id="' + id + '" data-cf="' + esc(f.id) + '" value="' + esc(v == null ? '' : v) + '"' + (f.type === 'number' ? ' step="any" inputmode="decimal"' : '') + '>';
    return h + '</div>';
  }
  function taskForm(t, mode, pre) {
    var edit = mode === 'edit', title = edit ? 'Editar tarefa' : mode === 'dup' ? 'Duplicar tarefa' : 'Nova tarefa';
    var date = edit ? t.date : (pre && /^\d{4}-\d\d-\d\d$/.test(pre.date || '') ? pre.date : A.today());
    var owner = t ? t.assignedTo : S.me.uid, teamId = t ? t.teamId || '' : '';
    var h = '<h2>' + title + '</h2><form id="task-form" data-mode="' + mode + '" data-id="' + (edit ? esc(t.id) : '') + '" data-orig="' + (edit ? esc([t.date, t.dateEnd || t.date, t.pStart || '', t.pEnd || ''].join('|')) : '') + '" novalidate style="margin-top:10px">' + tfTabsHtml() + '<div class="grid2" data-tp="g">';
    tfCk = (t && (edit || mode === 'dup') ? t.checklist || [] : []).map(function (x) { return { id: edit ? x.id : A.newId(), text: x.text, done: edit ? !!x.done : false }; }); tfFiles = [];
    var dEnd = t && edit && t.dateEnd ? t.dateEnd : date, FC = A.formCfg(), B = {};
    function L(k, d) { var it = A.formItem(k); return it.label || d; }
    function RQ(k) { var it = A.formItem(k); return !!it.req && !(edit && (k === 'ps' || k === 'de' || k === 'pe')); }
    function dAttr() { var it = A.formItem('date'), a = ''; if (!it.allowPast && !edit) a += ' min="' + A.today() + '"'; if (+it.maxDays > 0) { var d0 = new Date(); d0.setDate(d0.getDate() + (+it.maxDays)); a += ' max="' + A.ymd(d0) + '"'; } return a; }
    B.title = function () { return '<div class="fld span2">' + lab('tf-title', L('title', 'O quê (título da tarefa)'), 'Diga de forma curta o que será feito. Ex.: “Instalação de fibra – Rua das Flores, 120”.', RQ('title')) + '<input type="text" id="tf-title" maxlength="140" value="' + esc(t ? t.title : '') + '"></div>'; };
    B.why = function () { return '<div class="fld span2">' + lab('tf-why', L('why', 'Por quê (objetivo)'), 'A razão da tarefa: o problema que resolve ou o resultado esperado. Aparece nos cartões e nos relatórios.', RQ('why')) + '<textarea id="tf-why" rows="2">' + esc(t ? t.why || '' : '') + '</textarea></div>'; };
    B.how = function () { return '<div class="fld span2">' + lab('tf-how', L('how', 'Como (método / passos)'), 'Como a tarefa será feita: ferramentas, etapas ou combinados. Ajuda quem for continuar depois.', RQ('how')) + '<textarea id="tf-how" rows="2">' + esc(t ? t.how || '' : '') + '</textarea></div>'; };
    B.team = function () { return '<div class="fld">' + lab('tf-team', L('team', 'Equipe'), 'Time responsável pela tarefa. Ao escolher uma equipe, a lista de responsáveis mostra só os membros dela. Cadastre equipes na aba Equipes.', RQ('team')) + '<select id="tf-team"><option value="">— Sem equipe —</option>' + S.teams.filter(function (x) { return A.isGestor() || x.id === teamId || (A.isSup() && A.myDept() && x.deptId === A.myDept()) || (x.memberIds || []).indexOf(S.me.uid) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === teamId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + (t && teamId && !byTeam(teamId) ? '<option value="' + esc(teamId) + '" selected>' + esc(t.teamName) + '</option>' : '') + '</select></div>'; };
    B.owner = function () {
      if (!edit && (A.isGestor() || A.isSup())) return '<div class="fld span2">' + lab('tf-owners', L('owner', 'Responsáveis'), 'Escolha uma ou mais pessoas, ou marque “Todos”. O sistema cria uma tarefa para cada pessoa, cada uma com o seu próprio andamento, tempo e aceite.', RQ('owner')) + '<div class="pick owners" id="tf-owners" style="display:flex;flex-wrap:wrap;gap:6px;max-height:190px;overflow:auto">' + ownersHtml(teamId, owner ? [owner] : []) + '</div><p class="sub" id="tf-owners-n" style="margin:4px 0 0"></p></div>';
      return '<div class="fld">' + lab('tf-owner', L('owner', 'Responsável'), 'Pessoa que vai executar. Pode ser alguém com login ou uma pessoa cadastrada sem login (aba Equipes).', RQ('owner')) + '<select id="tf-owner">' + ownerOptions(teamId, owner, t && t.assignedName) + '</select></div>';
    };
    B.date = function () { return '<div class="fld">' + lab('tf-date', L('date', 'Data de início'), 'Dia em que a atividade começa. Os relatórios usam esta data para agrupar por dia e mês.', RQ('date')) + '<input type="date" id="tf-date" value="' + date + '"' + dAttr() + '></div>'; };
    B.ps = function () { return '<div class="fld">' + lab('tf-ps', L('ps', 'Início previsto'), 'Horário em que deveria começar. Se passar disso sem iniciar, a tarefa aparece como “início atrasado”.', RQ('ps')) + '<input type="time" id="tf-ps" value="' + esc(t ? t.pStart || '' : pre && pre.ps || '') + '"></div>'; };
    B.de = function () { return '<div class="fld">' + lab('tf-de', L('de', 'Data do prazo'), 'Dia em que a tarefa precisa estar pronta. Se a tarefa termina no mesmo dia em que começa, deixe igual à data de início.', RQ('de')) + '<input type="date" id="tf-de" value="' + dEnd + '" min="' + date + '" data-auto="' + (dEnd === date ? '1' : '0') + '"></div>'; };
    B.pe = function () { return '<div class="fld">' + lab('tf-pe', L('pe', 'Término previsto (hora)'), 'Horário limite no dia do prazo. Depois dele, a tarefa entra em “fora do prazo” e avisa no sino.', RQ('pe')) + '<input type="time" id="tf-pe" value="' + esc(t ? t.pEnd || '' : pre && pre.pe || '') + '"></div>'; };
    B.dept = function () { if (!(A.isGestor() && A.deptsOn())) return ''; var dsel = t ? t.deptId || '' : ''; return '<div class="fld span2">' + lab('tf-dept', L('dept', 'Departamento'), 'Setor ao qual a tarefa pertence. Quem é supervisor desse departamento acompanha a tarefa. Pode ficar vazio.', RQ('dept')) + '<select id="tf-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === dsel ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>'; };
    FC.order.forEach(function (k) {
      var f = fById(k);
      if (f) { h += cfInput(f, t).replace('<div class="fld">', '<div class="fld' + (f.type === 'text' ? ' span2' : '') + '">'); return; }
      var it = A.formItem(k); if (it.hide && !it.lock) return; if (B[k]) h += B[k]();
      if (k === 'pe' || (k === 'de' && FC.order.indexOf('pe') < 0)) { /* justificativa logo depois dos prazos */ }
    });
    if (edit ? A.canManage(t) : (A.isGestor() || A.isSup())) h += '<div class="fld span2"><label class="fm-ck"><input type="checkbox" id="tf-lock"' + (t && t.lockEmp ? '' : ' checked') + '> O funcionário pode editar esta tarefa</label><p class="sub" style="margin:2px 0 0">Desmarque para só você e os supervisores alterarem (o funcionário continua podendo iniciar, pausar e concluir).</p></div>';
    if (edit && !A.canManage(t) && A.rules().dateJustify) h += '<div class="fld span2" id="tf-just-row" hidden><label class="lab" for="tf-just">Justificativa da mudança de prazo <span class="req">*</span></label><input type="text" id="tf-just" maxlength="140" placeholder="Por que o prazo mudou?"></div>';
    h += '</div>' + tfPanelsHtml(edit) + '<p class="err" id="tf-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">' + (edit ? 'Salvar' : 'Criar tarefa') + '</button></div></form>';
    modal(h); tfRender();
  }
  /* Abas da tarefa: Geral · Checklist · Anexos (sem sair da tela) */
  var tfCk = [], tfFiles = [];
  function tfTabsHtml() { return '<div class="seg tf-tabs" role="group" aria-label="Partes da tarefa"><button type="button" data-act="tf-tab" data-v="g" aria-pressed="true">Geral</button><button type="button" data-act="tf-tab" data-v="c" aria-pressed="false" id="tf-tab-c">Checklist</button><button type="button" data-act="tf-tab" data-v="a" aria-pressed="false" id="tf-tab-a">Anexos</button></div>'; }
  function tfPanelsHtml(edit) {
    return '<div data-tp="c" hidden><p class="sub" style="margin:0 0 8px">Liste o que precisa ser feito. Quem receber a tarefa já vê a lista e vai marcando.</p><div id="tf-ck-list"></div>' +
      '<div class="add-opt"><input type="text" id="tf-ck-new" maxlength="120" placeholder="Novo item… ex.: Testar o sinal" aria-label="Novo item do checklist"><button type="button" class="btn sm" data-act="tf-ck-add">' + ic('plus') + 'Adicionar</button></div></div>' +
      '<div data-tp="a" hidden><p class="sub" style="margin:0 0 8px">Fotos e arquivos (PDF, Excel, Word…, até 5 MB cada). Vão junto com a tarefa' + (edit ? '. Os já anexados continuam em Detalhes.' : '.') + '</p><div id="tf-files"></div>' +
      '<div class="row"><label class="btn sm" for="tf-photo" style="cursor:pointer">' + ic('camera') + 'Foto</label><input type="file" id="tf-photo" accept="image/*" multiple class="sr"><label class="btn sm" for="tf-doc" style="cursor:pointer">' + ic('plus') + 'Arquivo</label><input type="file" id="tf-doc" accept=".pdf,.xls,.xlsx,.xlsm,.csv,.doc,.docx,.ppt,.pptx,.txt,.rtf,.odt,.ods,.zip" multiple class="sr"></div></div>';
  }
  function tfRender() {
    var l = $('#tf-ck-list'); if (l) l.innerHTML = tfCk.length ? '<ul class="ck-stage">' + tfCk.map(function (x, i) { return '<li><span>' + esc(x.text) + '</span><button type="button" class="icon-btn" data-act="tf-ck-del" data-i="' + i + '" aria-label="Remover item">' + ic('x') + '</button></li>'; }).join('') + '</ul>' : '<p class="sub">Nenhum item ainda.</p>';
    var f = $('#tf-files'); if (f) f.innerHTML = tfFiles.length ? '<ul class="files">' + tfFiles.map(function (x, i) { return '<li><span class="fi">' + esc(x.photo ? 'FOTO' : (A.fileExt(x.f.name) || 'arq').slice(0, 4).toUpperCase()) + '</span><span class="fn"><b>' + esc(x.f.name) + '</b><small>' + A.fmtSize(x.f.size) + '</small></span><button type="button" class="icon-btn" data-act="tf-file-del" data-i="' + i + '" aria-label="Remover anexo">' + ic('x') + '</button></li>'; }).join('') + '</ul>' : '<p class="sub">Nenhum anexo ainda.</p>';
    var tc = $('#tf-tab-c'), ta = $('#tf-tab-a'); if (tc) tc.textContent = 'Checklist' + (tfCk.length ? ' (' + tfCk.length + ')' : ''); if (ta) ta.textContent = 'Anexos' + (tfFiles.length ? ' (' + tfFiles.length + ')' : '');
  }
  function tfTab(v) {
    A.$$('#task-form [data-tp]').forEach(function (p) { p.hidden = p.getAttribute('data-tp') !== v; });
    A.$$('#task-form .tf-tabs button').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === v ? 'true' : 'false'); });
  }
  function tfCkAdd() { var i = $('#tf-ck-new'); if (!i) return; var v = i.value.trim(); if (!v) return; tfCk.push({ id: A.newId(), text: v.slice(0, 120), done: false }); i.value = ''; S.mDirty = true; tfRender(); i.focus(); }
  function tfAddFiles(files, photo) {
    var bad = '';
    Array.prototype.forEach.call(files, function (f) {
      if (photo) { if (!/^image\//.test(f.type)) { bad = '“' + f.name + '” não é uma imagem.'; return; } }
      else { var e = fileCheck(f); if (e) { bad = e; return; } }
      if (tfFiles.length >= 20) { bad = 'No máximo 20 anexos na criação.'; return; }
      tfFiles.push({ f: f, photo: !!photo });
    });
    if (bad) toast(bad, 'warn'); S.mDirty = true; tfRender();
  }
  function sendPhoto(taskId, f) {
    return Promise.all([imgResize(f, 240, .7), imgResize(f, 1280, .72)]).then(function (r) { return DB.addAtt(S.wid, { id: A.newId(), taskId: taskId, name: (f.name || 'foto').slice(0, 80), thumb: r[0], full: r[1], byUid: S.me.uid, byName: S.me.name, at: now() }); });
  }
  function uploadStaged(taskId, list) { return list.reduce(function (p, x) { return p.then(function () { return x.photo ? sendPhoto(taskId, x.f) : sendFile(taskId, x.f); }); }, Promise.resolve()); }
  function submitTask(form) {
    var err = $('#tf-err'), mode = form.getAttribute('data-mode'), id = form.getAttribute('data-id'), stagedFiles = tfFiles.slice(), stagedCk = tfCk.map(function (x) { return { id: x.id, text: x.text, done: x.done }; });
    tfTab('g');
    function gv(i, d) { var e = $('#' + i); return e ? e.value : (d === undefined ? '' : d); }
    var title = $('#tf-title').value.trim(), date = $('#tf-date').value, ps = gv('tf-ps'), pe = gv('tf-pe'), de = gv('tf-de') || date;
    if (!title) { err.textContent = 'Dê um título para a tarefa.'; $('#tf-title').focus(); return; }
    if (!date) { err.textContent = 'Escolha a data.'; return; }
    if (de < date) { err.textContent = 'A data do prazo não pode ser antes da data de início.'; if ($('#tf-de')) $('#tf-de').focus(); return; }
    var dI = A.formItem('date');
    if (mode !== 'edit' && !dI.allowPast && date < A.today()) { err.textContent = 'Não é permitido escolher uma data que já passou.'; $('#tf-date').focus(); return; }
    if (+dI.maxDays > 0) { var lim = new Date(); lim.setDate(lim.getDate() + (+dI.maxDays)); if (date > A.ymd(lim)) { err.textContent = 'A data pode ser no máximo ' + dI.maxDays + ' dia(s) à frente.'; $('#tf-date').focus(); return; } }
    var reqKeys = ['why', 'how', 'team', 'owner', 'dept', 'ps', 'de', 'pe'];
    for (var rk = 0; rk < reqKeys.length; rk++) {
      var ri = A.formItem(reqKeys[rk]), rel = $('#tf-' + (reqKeys[rk] === 'ps' || reqKeys[rk] === 'de' || reqKeys[rk] === 'pe' ? reqKeys[rk] : reqKeys[rk]));
      if (reqKeys[rk] === 'owner' && $('#tf-owners') && ri.req) { if (!$('#tf-owners [data-ow]:checked')) { err.textContent = 'Escolha ao menos um responsável.'; return; } continue; }
      if (!rel || !ri.req || (mode === 'edit' && (reqKeys[rk] === 'ps' || reqKeys[rk] === 'de' || reqKeys[rk] === 'pe'))) continue;
      if (!String(rel.value || '').trim()) { err.textContent = 'Preencha o campo “' + (ri.label || ri.def) + '”.'; rel.focus(); return; }
    }
    if (de === date && ps && pe && pe <= ps) { err.textContent = 'O término previsto precisa ser depois do início previsto.'; return; }
    var cf = {}, newOpts = [];
    for (var i = 0; i < S.fields.length; i++) {
      var f = S.fields[i], el = $('[data-cf="' + f.id + '"]'); if (!el) continue;
      var v = f.type === 'bool' ? el.checked : el.value.trim();
      if (f.type === 'list' && v === '__new') {
        var nv = ($('[data-cfnew="' + f.id + '"]').value || '').trim(); v = nv;
        if (nv && (f.options || []).indexOf(nv) < 0) newOpts.push([f, nv]);
      }
      if (f.type === 'number' && v !== '') v = +v;
      if (f.required && (v === '' || v === null)) { err.textContent = 'Preencha o campo “' + f.name + '”.'; el.focus(); return; }
      if (v !== '' && v !== false) cf[f.id] = v;
    }
    newOpts.forEach(function (x) { x[0].options = (x[0].options || []).concat([x[1]]); saveField(x[0]); });
    var oldT = id ? byId(id) : null;
    var ownerIds = $('#tf-owners') ? A.$$('#tf-owners [data-ow]:checked').map(function (c) { return c.getAttribute('data-ow'); }) : null;
    var ownerId = ownerIds ? (ownerIds[0] || '') : gv('tf-owner', t0owner()), om = A.roster().filter(function (r) { return r.id === ownerId; })[0], teamId = gv('tf-team', t0team()), tm = byTeam(teamId);
    function t0f(k) { return oldT ? oldT[k] || '' : ''; }
    function t0owner() { return oldT ? oldT.assignedTo || '' : S.me.uid; }
    function t0team() { return oldT ? oldT.teamId || '' : ''; }
    if (oldT && !A.canManage(oldT) && A.rules().dateJustify && form.getAttribute('data-orig') !== [date, de, ps, pe].join('|') && !($('#tf-just') && $('#tf-just').value.trim())) {
      $('#tf-just-row').hidden = false; err.textContent = 'Explique por que o prazo mudou.'; $('#tf-just').focus(); return;
    }
    var deptId = $('#tf-dept') ? $('#tf-dept').value : A.isSup() ? A.myDept() : oldT ? oldT.deptId || '' : A.myDept();
    var base = { lockEmp: $('#tf-lock') ? !$('#tf-lock').checked : (oldT ? !!oldT.lockEmp : false), title: title, why: gv('tf-why', t0f('why')).trim(), how: gv('tf-how', t0f('how')).trim(), assignedTo: ownerId, assignedName: om ? om.name : (oldT && oldT.assignedTo === ownerId ? oldT.assignedName : ''), teamId: teamId, teamName: tm ? tm.name : (oldT && oldT.teamId === teamId ? oldT.teamName || '' : ''), deptId: deptId, deptName: A.deptName(deptId) || (oldT && oldT.deptId === deptId ? oldT.deptName || '' : ''), date: date, dateEnd: de === date ? '' : de, pStart: ps, pEnd: pe, cf: cf };
    function acceptFor(prevOwner) { return ownerId && ownerId !== S.me.uid && A.rules().requireAccept ? (prevOwner === ownerId && oldT && oldT.accept ? oldT.accept : 'pending') : ''; }
    ask(id ? 'Salvar as alterações de “' + title + '”?' : 'Criar a tarefa “' + title + '”?', function () {
    if (id) {
      var t = byId(id); if (!t) { closeModal(); return; }
      var ch = [];
      if (t.title !== title) ch.push('título');
      if (t.assignedTo !== ownerId) ch.push('responsável: ' + (t.assignedName || 'ninguém') + ' → ' + (base.assignedName || 'ninguém'));
      if (form.getAttribute('data-orig') !== [date, de, ps, pe].join('|')) ch.push('prazo: ' + (form.getAttribute('data-orig') || '').split('|').join(' ') + ' → ' + [date, de, ps, pe].join(' ') + ($('#tf-just') && $('#tf-just').value.trim() ? ' (justificativa: ' + $('#tf-just').value.trim() + ')' : ''));
      if ((t.deptId || '') !== deptId) ch.push('departamento: ' + (t.deptName || 'nenhum') + ' → ' + (base.deptName || 'nenhum'));
      var prev = t.assignedTo; Object.assign(t, base);
      if (prev !== ownerId) { t.accept = acceptFor(prev); t.refuseReason = ''; }
      else if (t.accept === 'refused' && ownerId) { t.accept = acceptFor(''); }
      var oldCk = JSON.stringify((t.checklist || []).map(function (x) { return [x.id, x.text, !!x.done]; }));
      t.checklist = stagedCk; if (JSON.stringify(stagedCk.map(function (x) { return [x.id, x.text, !!x.done]; })) !== oldCk) ch.push('checklist');
      if (stagedFiles.length) ch.push(stagedFiles.length + ' anexo(s)');
      if (prev !== ownerId) A.noNote = true; A.logT(t, 'editou a tarefa', ch.join('; ')); A.noNote = false; saveTask(t).then(function () { if (stagedFiles.length) { busy(1, 'Enviando anexos…'); return uploadStaged(t.id, stagedFiles).catch(fail).then(function () { busy(-1); toast('Anexos enviados'); }); } }); toast('Tarefa atualizada'); if (prev !== ownerId) A.tnote(t, 'Tarefa atribuída a você', 'por ' + S.me.name, [ownerId]);
    } else {
      var batch = A.newId();
      var targets = ownerIds && ownerIds.length ? ownerIds : [ownerId], made = 0;
      targets.forEach(function (oid) {
        var rr = A.roster().filter(function (r) { return r.id === oid; })[0], nm = rr ? rr.name : (oid === S.me.uid ? S.me.name : '');
        var b2 = JSON.parse(JSON.stringify(base)); b2.assignedTo = oid; b2.assignedName = ownerIds ? nm : base.assignedName;
        var acc = oid && oid !== S.me.uid && A.rules().requireAccept ? 'pending' : '';
        var nt = Object.assign({ id: A.newId(), status: 'todo', segs: [], doneAt: null, result: '', createdAt: now(), createdBy: S.me.uid, accept: acc, log: [], checklist: [] }, b2);
        if (targets.length > 1) nt.batchId = batch;
        nt.checklist = stagedCk.map(function (x) { return { id: A.newId(), text: x.text, done: false }; });
        A.logT(nt, 'criou a tarefa', nt.assignedName ? 'responsável: ' + nt.assignedName + (targets.length > 1 ? ' (junto com mais ' + (targets.length - 1) + ')' : '') : ''); saveTask(nt).then(function () { if (stagedFiles.length) { busy(1, 'Enviando anexos…'); return uploadStaged(nt.id, stagedFiles).catch(fail).then(function () { busy(-1); }); } }); made++; A.tnote(nt, 'Nova tarefa para você', 'de ' + S.me.name, [oid]);
      });
      toast(made > 1 ? made + ' tarefas criadas (uma para cada responsável)' : 'Tarefa criada');
    }
      closeModal();
    }, { title: id ? 'Salvar alterações' : 'Criar tarefa', ok: id ? 'Salvar' : 'Criar' });
  }

  /* ---------- Formulário de campo ---------- */
  function fieldForm(f) {
    var isNew = !f;
    modal('<h2>' + (isNew ? 'Novo campo' : 'Editar campo') + '</h2><form id="field-form" data-id="' + (f ? esc(f.id) : '') + '" novalidate style="margin-top:10px"><div class="grid2">' +
      '<div class="fld span2">' + lab('ff-name', 'Nome do campo', 'É o nome da coluna, como numa planilha. Ex.: “Tipo de serviço”.', true) + '<input type="text" id="ff-name" maxlength="50" value="' + esc(f ? f.name : '') + '"></div>' +
      '<div class="fld">' + lab('ff-type', 'Tipo', 'Lista: você cria as opções uma vez e escolhe na hora de criar a tarefa. Texto/Número/Data: digitado livremente.') + '<select id="ff-type">' + Object.keys(A.FTYPES).map(function (k) { return '<option value="' + k + '"' + (f && f.type === k ? ' selected' : '') + '>' + A.FTYPES[k] + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><span class="lab">Obrigatório?</span><label style="display:flex;gap:8px;align-items:center;min-height:40px"><input type="checkbox" id="ff-req"' + (f && f.required ? ' checked' : '') + '> Exigir ao criar tarefa</label></div>' +
      '<div class="fld span2" id="ff-opts-row"' + (f && f.type !== 'list' ? ' hidden' : '') + '>' + lab('ff-opts', 'Opções (uma por linha)', 'Cada linha vira uma opção da lista. Dá para adicionar mais depois, direto no cartão do campo.') + '<textarea id="ff-opts" rows="5" placeholder="Instalação&#10;Manutenção&#10;Suporte">' + esc(f ? (f.options || []).join('\n') : '') + '</textarea></div>' +
      '<div class="fld span2">' + lab('ff-hint', 'Texto de ajuda (opcional)', 'Aparece no ícone (i) do campo, no formulário da tarefa.') + '<input type="text" id="ff-hint" maxlength="140" value="' + esc(f ? f.hint || '' : '') + '"></div></div>' +
      '<p class="err" id="ff-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar campo</button></div></form>');
  }
  function submitField(form) {
    var id = form.getAttribute('data-id'), name = $('#ff-name').value.trim(), type = $('#ff-type').value, err = $('#ff-err');
    if (!name) { err.textContent = 'Dê um nome ao campo.'; return; }
    if (S.fields.some(function (x) { return x.id !== id && x.name.toLowerCase() === name.toLowerCase(); })) { err.textContent = 'Já existe um campo com esse nome.'; return; }
    var opts = type === 'list' ? $('#ff-opts').value.split('\n').map(function (s) { return s.trim(); }).filter(function (s, i, a) { return s && a.indexOf(s) === i; }) : [];
    var f = id ? fById(id) : { id: A.newId(), order: S.fields.length };
    Object.assign(f, { name: name, type: type, options: opts, required: $('#ff-req').checked, hint: $('#ff-hint').value.trim() });
    ask('Salvar o campo “' + name + '”?', function () { saveField(f); closeModal(); toast('Campo salvo'); }, { title: 'Salvar campo', ok: 'Salvar' });
  }
  function saveForm(mut) {
    var r = Object.assign({}, S.ws.rules || {}), f = JSON.parse(JSON.stringify(r.form || {}));
    f.items = f.items || {}; f.order = A.formCfg().order; mut(f); r.form = f;
    return DB.saveWs(S.wid, { rules: r }).catch(fail);
  }
  function moveForm(k, dir) { saveForm(function (f) { var i = f.order.indexOf(k), j = i + dir; if (i < 0 || j < 0 || j >= f.order.length) return; f.order.splice(j, 0, f.order.splice(i, 1)[0]); }); }
  function moveField(id, dir) {
    var i = S.fields.map(function (f) { return f.id; }).indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= S.fields.length) return;
    var a = S.fields[i], b = S.fields[j], t = a.order; a.order = b.order; b.order = t;
    if (a.order === b.order) { a.order = j; b.order = i; }
    saveField(a); saveField(b);
  }

  /* ---------- Usuário ---------- */
  /* Acesso gerado: e-mail + senha provisória para repassar */
  function credsModal(name, email, pw) {
    var txt = 'Acesso ao ' + A.appName + (S.ws.name ? ' (' + S.ws.name + ')' : '') + '\nSite: ' + location.origin + location.pathname + '\nE-mail: ' + email + '\nSenha provisória: ' + pw;
    modal('<h2>Acesso de ' + esc(name) + '</h2><p class="sub">Passe estes dados à pessoa. No primeiro login ela cria a própria senha.</p><div class="creds"><div><span>E-mail</span><b>' + esc(email) + '</b></div><div><span>Senha provisória</span><b class="mono">' + esc(pw) + '</b></div></div><div class="foot"><button type="button" class="btn" data-act="m-close">Fechar</button><button type="button" class="btn primary" data-act="creds-copy" data-txt="' + esc(txt) + '">Copiar acesso</button></div>', 'sm');
  }
  function mustPwModal() {
    modal('<h2>Crie a sua senha</h2><p class="sub">Você entrou com uma senha provisória. Escolha agora uma senha só sua.</p><form id="recovery-form" novalidate style="margin-top:10px"><div class="fld"><label class="lab" for="rc-pw">Nova senha</label><input type="password" id="rc-pw" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></div><p class="err" id="rc-err" role="alert"></p><div class="foot"><button class="btn primary" type="submit">Salvar senha</button></div></form>', 'sm');
  }
  function userForm() {
    var inv = DB.mode === 'supabase';
    var uh = ('<h2>' + 'Cadastrar usuário' + '</h2><p class="sub">' + 'O sistema gera uma senha provisória. A pessoa entra com o e-mail e essa senha e, no primeiro acesso, cria a própria senha.' + '</p><form id="user-form" novalidate style="margin-top:10px"><div class="grid2"><div class="fld span2"><label class="lab" for="u-name">Nome</label><input type="text" id="u-name" autocomplete="off"></div>' +
      '<div class="fld span2"><label class="lab" for="u-email">E-mail</label><input type="email" id="u-email" autocomplete="off"></div>' + '' +
      '<div class="fld span2"><label class="lab" for="u-role">Perfil</label><select id="u-role"><option value="tecnico">Funcionário</option>' + (A.adv() ? '<option value="supervisor">Supervisor</option>' : '') + '<option value="gestor">Gestor</option></select></div>' + (A.deptsOn() ? '<div class="fld span2"><label class="lab" for="u-dept">Departamento</label><select id="u-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === '' ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '') + '</div><p class="err" id="u-err" role="alert"></p>' +
      '<div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">' + 'Cadastrar</button></div></form>');
    if (!A.isGestor()) uh = uh.replace(/<div class="fld[^>]*><label class="lab" for="u-role">[\s\S]*?<\/select><\/div>/, '<input type="hidden" id="u-role" value="tecnico"><p class="sub span2">Entra como Funcionário no seu departamento.</p>').replace(/<div class="fld span2"><label class="lab" for="u-dept">[\s\S]*?<\/select><\/div>/, '<input type="hidden" id="u-dept" value="' + esc(A.myDept()) + '">');
    modal(uh, 'sm');
  }

  /* ================= Rotinas (tarefas recorrentes) ================= */
  function routineForm(r) {
    var teamId = r ? r.teamId || '' : '', fr = r ? r.freq : 'weekly', days = r && r.days ? r.days : [1];
    var deptSelH = A.isGestor() && A.deptsOn() ? '<div class="fld span2"><label class="lab" for="rt-dept">Departamento</label><select id="rt-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (r && r.deptId === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '';
    modal('<h2>' + (r ? 'Editar rotina' : 'Nova rotina') + '</h2><form id="routine-form" data-id="' + (r ? esc(r.id) : '') + '" novalidate style="margin-top:10px"><div class="grid2">' +
      '<div class="fld span2"><label class="lab" for="rt-title">O quê (título) <span class="req">*</span></label><input type="text" id="rt-title" maxlength="140" value="' + esc(r ? r.title : '') + '"></div>' +
      '<div class="fld span2"><label class="lab" for="rt-why">Por quê</label><textarea id="rt-why" rows="2">' + esc(r ? r.why || '' : '') + '</textarea></div>' +
      '<div class="fld span2"><label class="lab" for="rt-how">Como</label><textarea id="rt-how" rows="2">' + esc(r ? r.how || '' : '') + '</textarea></div>' +
      '<div class="fld span2"><label class="lab" for="rt-check">Checklist (um item por linha)</label><textarea id="rt-check" rows="3" placeholder="Conferir energia&#10;Limpar conectores">' + esc(r ? (r.checklist || []).join('\n') : '') + '</textarea></div>' +
      deptSelH +
      '<div class="fld"><label class="lab" for="rt-team">Equipe</label><select id="rt-team"><option value="">— Sem equipe —</option>' + S.teams.filter(function (x) { return A.isGestor() || (A.isSup() && A.myDept() && x.deptId === A.myDept()) || x.id === teamId; }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === teamId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label class="lab" for="rt-owner">Responsável</label><select id="rt-owner">' + ownerOptions(teamId, r ? r.assignedTo : '', r && r.assignedName) + '</select></div>' +
      '<div class="fld"><label class="lab" for="rt-ps">Início previsto</label><input type="time" id="rt-ps" value="' + esc(r ? r.pStart || '' : '') + '"></div>' +
      '<div class="fld"><label class="lab" for="rt-pe">Término previsto (hora)</label><input type="time" id="rt-pe" value="' + esc(r ? r.pEnd || '' : '') + '"></div>' +
      '<div class="fld span2"><label class="lab" for="rt-freq">Repetir</label><select id="rt-freq">' + [['daily', 'Todo dia'], ['weekdays', 'Segunda a sexta'], ['weekly', 'Em dias da semana'], ['monthly', 'Uma vez por mês']].map(function (o) { return '<option value="' + o[0] + '"' + (fr === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld span2" id="rt-weekly"' + (fr === 'weekly' ? '' : ' hidden') + '><span class="lab">Dias</span><div class="pick" style="display:flex;flex-wrap:wrap;gap:6px">' + ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(function (n, i) { return '<label class="pick-i"><input type="checkbox" data-wd="' + i + '"' + (days.indexOf(i) >= 0 ? ' checked' : '') + '> <span>' + n + '</span></label>'; }).join('') + '</div></div>' +
      '<div class="fld span2" id="rt-monthly"' + (fr === 'monthly' ? '' : ' hidden') + '><label class="lab" for="rt-dom">Dia do mês</label><input type="number" id="rt-dom" min="1" max="31" value="' + (r && r.dom ? r.dom : 1) + '"></div>' +
      '</div><p class="err" id="rt-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar rotina</button></div></form>');
  }
  function submitRoutine(form) {
    var err = $('#rt-err'), id = form.getAttribute('data-id'), title = $('#rt-title').value.trim(), freq = $('#rt-freq').value;
    if (!title) { err.textContent = 'Dê um título à rotina.'; return; }
    var days = A.$$('[data-wd]:checked').map(function (c) { return +c.getAttribute('data-wd'); });
    if (freq === 'weekly' && !days.length) { err.textContent = 'Escolha ao menos um dia da semana.'; return; }
    var ps = $('#rt-ps').value, pe = $('#rt-pe').value; if (ps && pe && pe <= ps) { err.textContent = 'O término precisa ser depois do início.'; return; }
    var ownerId = $('#rt-owner').value, om = A.roster().filter(function (x) { return x.id === ownerId; })[0], teamId = $('#rt-team').value, tm = byTeam(teamId);
    var deptId = $('#rt-dept') ? $('#rt-dept').value : A.isSup() ? A.myDept() : '';
    var r = id ? S.recurring.filter(function (x) { return x.id === id; })[0] : { id: A.newId(), active: true, createdBy: S.me.uid };
    if (!r) return closeModal();
    Object.assign(r, { title: title, why: $('#rt-why').value.trim(), how: $('#rt-how').value.trim(), checklist: $('#rt-check').value.split('\n').map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 30),
      assignedTo: ownerId, assignedName: om ? om.name : '', teamId: teamId, teamName: tm ? tm.name : '', deptId: deptId, deptName: A.deptName(deptId), pStart: ps, pEnd: pe, freq: freq, days: freq === 'weekly' ? days : [], dom: Math.min(31, Math.max(1, +$('#rt-dom').value || 1)) });
    ask('Salvar a rotina “' + title + '”?', function () { DB.save(S.wid, 'recurring', r).then(function () { toast('Rotina salva'); genRoutines(); }).catch(fail); closeModal(); }, { title: 'Salvar rotina', ok: 'Salvar' });
  }
  function routineDue(r, day) {
    var p = day.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), wd = d.getDay();
    if (r.freq === 'daily') return true;
    if (r.freq === 'weekdays') return wd >= 1 && wd <= 5;
    if (r.freq === 'weekly') return (r.days || []).indexOf(wd) >= 0;
    var last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    return d.getDate() === Math.min(r.dom || 1, last);
  }
  var genBusy = false;
  function genRoutines() {
    if (genBusy || !A.adv() || !S.me || !(A.isGestor() || A.isSup()) || !S.ready.tasks || !S.recurring.length) return;
    var td = A.today(), todo = S.recurring.filter(function (r) { return r.active !== false && r.lastGen !== td && routineDue(r, td) && (A.isGestor() || (r.deptId && r.deptId === A.myDept())); });
    if (!todo.length) return;
    genBusy = true; quiet++;
    todo.reduce(function (p, r) {
      return p.then(function () {
        var t = { id: 'r' + r.id + '-' + td, title: r.title, why: r.why || '', how: r.how || '', assignedTo: r.assignedTo || '', assignedName: r.assignedName || '', teamId: r.teamId || '', teamName: r.teamName || '', deptId: r.deptId || '', deptName: r.deptName || '',
          date: td, dateEnd: '', pStart: r.pStart || '', pEnd: r.pEnd || '', cf: {}, status: 'todo', segs: [], doneAt: null, result: '', createdAt: now(), createdBy: S.me.uid, routineId: r.id,
          accept: r.assignedTo && r.assignedTo !== S.me.uid && A.rules().requireAccept ? 'pending' : '', log: [], checklist: (r.checklist || []).map(function (x) { return { id: A.newId(), text: x, done: false }; }) };
        A.logT(t, 'criada pela rotina', A.freqText(r));
        return DB.create(S.wid, 'tasks', t).then(function () { r.lastGen = td; return DB.save(S.wid, 'recurring', r); });
      });
    }, Promise.resolve()).catch(function () { }).then(function () { genBusy = false; quiet = Math.max(0, quiet - 1); });
  }

  /* ================= Exemplos ================= */
  function seedTeams() {
    var meR = { id: S.me.uid, name: S.me.name };
    if (S.teams.length) return S.teams.map(function (t) { var l = A.teamMembers(t); return { id: t.id, name: t.name, mem: l.length ? l : [meR] }; });
    function mk(n, job) { var p = { id: A.newId(), name: n, job: job, phone: '' }; DB.save(S.wid, 'people', p).catch(fail); return { id: p.id, name: p.name }; }
    var c = mk('Carlos Souza', 'Técnico de campo'), ma = mk('Marcos Lima', 'Técnico de campo'), j = mk('Juliana Reis', 'Suporte');
    var a = { id: A.newId(), name: 'Equipe Instalação', memberIds: [meR.id, c.id] }, b = { id: A.newId(), name: 'Equipe Suporte', memberIds: [ma.id, j.id] };
    DB.save(S.wid, 'teams', a).catch(fail); DB.save(S.wid, 'teams', b).catch(fail);
    return [{ id: a.id, name: a.name, mem: [meR, c] }, { id: b.id, name: b.name, mem: [ma, j] }];
  }
  function seedExamples() {
    var n = now(), td = A.today(), mem = S.members.length ? S.members : [S.me], TM = seedTeams();
    function fid(name) { var f = S.fields.filter(function (x) { return x.name === name; })[0]; return f && f.id; }
    var FT = fid('Tipo de serviço'), FE = fid('Equipe responsável'), FP = fid('Prioridade');
    function hm(ms) { var d = new Date(ms); if (A.dateStr(d) !== td) return ms > n ? '23:59' : '00:00'; return A.pad(d.getHours()) + ':' + A.pad(d.getMinutes()); }
    var k = 0, min = 60000;
    function add(day, title, why, how, ps, pe, st, o) {
      o = o || {}; var tm = TM[k % TM.length], m = tm.mem[Math.floor(k / TM.length) % tm.mem.length], date = A.addDays(td, day), segs = [], doneAt = null, s0 = A.ts(date, ps) + (o.delay || 0) * min;
      if (st === 'done') {
        var w = o.work || 60, pz = o.pauses || [], t0 = s0, half = Math.round(w / (pz.length + 1));
        pz.forEach(function (pp, i) { segs.push({ k: 'w', s: t0, e: t0 + half * min }); t0 += half * min; segs.push({ k: 'p', s: t0, e: t0 + pp[0] * min, r: pp[1] }); t0 += pp[0] * min; });
        segs.push({ k: 'w', s: t0, e: t0 + (w - half * pz.length) * min }); doneAt = t0 + (w - half * pz.length) * min;
      } else if (st === 'running') { segs.push({ k: 'w', s: n - (o.ago || 40) * min, e: null }); }
      else if (st === 'paused') { segs.push({ k: 'w', s: n - 80 * min, e: n - 35 * min }); segs.push({ k: 'p', s: n - 35 * min, e: null, r: o.reason || 'Aguardando cliente' }); }
      var cf = {}; if (FT) cf[FT] = o.type; if (FP) cf[FP] = o.prio || 'Normal';
      Object.keys(cf).forEach(function (x) { if (!cf[x]) delete cf[x]; });
      saveTask({ id: A.newId(), title: title, why: why, how: how, assignedTo: m.id, assignedName: m.name, teamId: tm.id, teamName: tm.name, date: date, pStart: ps, pEnd: pe, status: st, segs: segs, doneAt: doneAt, result: o.result || '', createdAt: n - 86400000, createdBy: S.me.uid, cf: cf });
      k++;
    }
    add(-6, 'Instalação de fibra – Rua das Flores, 120', 'Cliente novo contratou o plano de 500 Mega.', 'Passar cabo drop, fusionar, configurar ONU e testar velocidade.', '08:00', '10:00', 'done', { type: 'Instalação', work: 105, delay: 5, result: 'Instalado e testado: 480 Mega.' });
    add(-6, 'Manutenção preventiva – Torre Centro', 'Prevenir quedas no fim de semana.', 'Checar energia, limpeza e conectores.', '10:30', '12:00', 'done', { type: 'Manutenção', work: 80, pauses: [[15, 'Deslocamento']] });
    add(-5, 'Suporte: cliente sem conexão (Sr. Almeida)', 'Cliente sem internet há 2 dias.', 'Verificar sinal da ONU e trocar conector.', '09:00', '10:00', 'done', { type: 'Suporte técnico', work: 85, delay: 10, prio: 'Alta', result: 'Conector danificado, trocado.' });
    add(-4, 'Troca de roteador – Bairro Jardim', 'Roteador antigo não suporta Wi-Fi 5.', 'Levar o novo, migrar configuração e testar.', '14:00', '15:00', 'done', { type: 'Troca de equipamento', work: 50 });
    add(-3, 'Vistoria de poste – Av. Brasil', 'Reclamação de cabo solto.', 'Inspecionar e fotografar o trecho.', '08:30', '09:30', 'done', { type: 'Vistoria', work: 55, pauses: [[10, 'Falta de material']] });
    add(-3, 'Instalação de fibra – Rua Sete, 45', 'Mudança de endereço de cliente.', 'Mesma rotina de instalação.', '13:00', '15:00', 'done', { type: 'Instalação', work: 170, delay: 20, prio: 'Alta', result: 'Atrasou por falta de acesso ao forro.' });
    add(-2, 'Manutenção corretiva – Caixa de emenda 12', 'Perda de sinal em 8 clientes.', 'Refazer emenda e medir potência.', '09:00', '11:00', 'done', { type: 'Manutenção', work: 95, prio: 'Urgente', pauses: [[20, 'Aguardando energia']] });
    add(-1, 'Suporte: lentidão (Padaria Pão Quente)', 'Cliente comercial reclama de lentidão.', 'Testes de velocidade e troca de canal Wi-Fi.', '10:00', '11:00', 'done', { type: 'Suporte técnico', work: 40 });
    add(-1, 'Troca de ONU – Rua Alegria, 300', 'ONU com defeito.', 'Substituir e ativar.', '15:00', '16:00', 'done', { type: 'Troca de equipamento', work: 90, delay: 15 });
    add(0, 'Instalação de fibra – Av. Central, 800', 'Cliente corporativo — instalação prioritária.', 'Lançar cabo, fusão, ONU e Wi-Fi.', hm(n - 90 * min), hm(n + 60 * min), 'running', { type: 'Instalação', ago: 45, prio: 'Alta' });
    add(0, 'Suporte: roteador reiniciando (D. Marta)', 'Cliente relata quedas frequentes.', 'Testar fonte e trocar se necessário.', hm(n - 120 * min), hm(n + 90 * min), 'paused', { type: 'Suporte técnico' });
    add(0, 'Vistoria pós-obra – Condomínio Sol', 'Garantir qualidade da obra concluída ontem.', 'Checar caixas e identificação.', hm(n - 150 * min), hm(n - 20 * min), 'todo', { type: 'Vistoria', prio: 'Urgente' });
    add(0, 'Troca de conector – Rua das Acácias', 'Sinal baixo reportado.', 'Substituir conector APC.', hm(n - 20 * min), hm(n + 10 * min), 'todo', { type: 'Suporte técnico', prio: 'Alta' });
    add(0, 'Manutenção preventiva – Torre Norte', 'Rotina mensal.', 'Checklist padrão da torre.', hm(n + 60 * min), hm(n + 180 * min), 'todo', { type: 'Manutenção', prio: 'Baixa' });
    add(0, 'Instalação de fibra – Rua do Sol, 12', 'Cliente residencial.', 'Instalação padrão.', hm(n - 300 * min), hm(n - 240 * min), 'done', { type: 'Instalação', work: 95, prio: 'Normal', result: 'Concluída com um pouco de atraso.' });
    toast('Exemplos carregados');
  }

  function setMode(m, quiet) {
    var raw = Object.assign({}, S.ws.rules || {}), r = Object.assign({}, raw);
    if (m === 'comum') { r.prev = { requireApproval: A.rules().requireApproval, requireAccept: A.rules().requireAccept, dateJustify: A.rules().dateJustify }; r.requireApproval = false; r.requireAccept = false; r.dateJustify = false; r.empCreate = true; r.mode = 'comum'; }
    else { var pv = raw.prev || {}; r.requireApproval = pv.requireApproval !== undefined ? pv.requireApproval : true; r.requireAccept = pv.requireAccept !== undefined ? pv.requireAccept : true; r.dateJustify = pv.dateJustify !== undefined ? pv.dateJustify : true; r.mode = 'avancado'; }
    DB.saveWs(S.wid, { rules: r }).then(function () { if (!quiet) { toast('Modo ' + (m === 'comum' ? 'Comum' : 'Avançado') + ' ativado'); gotoView('tarefas'); } }).catch(fail);
  }

  /* ================= Detalhes: checklist, fotos, comentários ================= */
  var attList = [];
  function imgResize(file, max, q) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () {
        var im = new Image();
        im.onload = function () {
          var k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', q));
        };
        im.onerror = function () { rej(new Error('Não consegui ler essa imagem.')); }; im.src = r.result;
      };
      r.onerror = function () { rej(new Error('Não consegui ler o arquivo.')); }; r.readAsDataURL(file);
    });
  }
  function loadAtt(t) {
    return Promise.resolve(DB.listAtt(S.wid, t.id)).then(function (l) {
      if (S.detail !== t.id) return; attList = l.sort(function (a, b) { return (a.at || 0) - (b.at || 0); });
      var g = $('#d-att-grid'); if (g) g.innerHTML = A.attGridHtml(t, attList);
    }).catch(function () { var g = $('#d-att-grid'); if (g) g.innerHTML = '<p class="sub">Não foi possível carregar as fotos agora. Tente de novo em instantes.</p>'; });
  }
  function openDetail(t) {
    modal(A.detailHtml(t), 'detail'); S.detail = t.id; attList = []; loadAtt(t);
  }
  function refreshDetail() {
    if (!S.detail) return;
    var t = byId(S.detail); if (!t) { closeModal(); return; }
    var a = $('#d-check-list'), b = $('#d-com-list'), c = $('#d-log-list');
    if (a) a.innerHTML = A.checkListHtml(t); if (b) b.innerHTML = A.comListHtml(t); if (c) c.innerHTML = A.logListHtml(t);
  }
  function addPhotos(t, files) {
    var left = 8 - attList.length, list = Array.prototype.slice.call(files, 0, Math.max(0, left));
    if (!list.length) { toast('Limite de 8 fotos por tarefa.', 'warn'); return; }
    if (files.length > list.length) toast('Só cabem mais ' + left + ' foto(s); as demais foram ignoradas.', 'warn');
    var g = $('#d-att-grid'); if (g) g.insertAdjacentHTML('beforeend', '<p class="sub" id="att-busy">Enviando…</p>');
    list.reduce(function (p, f) {
      return p.then(function () {
        return Promise.all([imgResize(f, 240, .7), imgResize(f, 1280, .72)]).then(function (r) {
          return DB.addAtt(S.wid, { id: A.newId(), taskId: t.id, name: (f.name || 'foto').slice(0, 80), thumb: r[0], full: r[1], byUid: S.me.uid, byName: S.me.name, at: now() });
        });
      });
    }, Promise.resolve()).then(function () { A.logT(t, 'adicionou foto(s)', list.length + ''); saveTask(t); }).catch(fail).then(function () { var bz = $('#att-busy'); if (bz) bz.remove(); loadAtt(t); });
  }
  /* Arquivos (PDF, Excel, Word…): lê, valida tipo/tamanho e guarda na tarefa */
  function readData(file) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(new Error('Não consegui ler o arquivo.')); }; r.readAsDataURL(file); }); }
  function fileCheck(f) { if (!A.fileOk(f.name)) return '“' + f.name + '”: tipo não permitido (aceitos: PDF, Excel, Word, PowerPoint, CSV, TXT, ZIP).'; if (f.size > A.FILE_MAX) return '“' + f.name + '”: passa de 5 MB.'; return ''; }
  function sendFile(taskId, f) {
    return readData(f).then(function (data) {
      return DB.addAtt(S.wid, { id: A.newId(), taskId: taskId, name: f.name.replace(/[\\/<>:"|?*\u0000-\u001f]/g, '_').slice(0, 80), thumb: '', full: data, mime: A.FILE_TYPES[A.fileExt(f.name)], size: f.size, byUid: S.me.uid, byName: S.me.name, at: now() });
    });
  }
  function addFiles(t, files) {
    var have = attList.filter(function (a) { return a.mime; }).length, list = [], bad = [];
    Array.prototype.forEach.call(files, function (f) { var e = fileCheck(f); if (e) bad.push(e); else if (have + list.length < A.FILE_COUNT) list.push(f); });
    if (bad.length) toast(bad[0], 'warn'); if (!list.length) return;
    var g = $('#d-att-grid'); if (g) g.insertAdjacentHTML('beforeend', '<p class="sub" id="att-busy">Enviando…</p>');
    list.reduce(function (p, f) { return p.then(function () { return sendFile(t.id, f); }); }, Promise.resolve())
      .then(function () { A.logT(t, 'anexou arquivo(s)', list.map(function (f) { return f.name; }).join(', ').slice(0, 100)); saveTask(t); if (t.assignedTo === S.me.uid) A.pn([t.createdBy], 'Novo anexo na tarefa', t.title); })
      .catch(fail).then(function () { var bz = $('#att-busy'); if (bz) bz.remove(); loadAtt(t); });
  }
  function downloadData(src, name, mime) {
    var m = /^data:[^;,]*;base64,(.*)$/.exec(src || ''); if (!m) { toast('Arquivo indisponível.', 'bad'); return; }
    var bin = atob(m[1]), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    var url = URL.createObjectURL(new Blob([u], { type: mime || 'application/octet-stream' })), a = document.createElement('a');
    a.href = url; a.download = name || 'arquivo'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }
  function lightbox(src) {
    var d = document.createElement('div'); d.id = 'lb'; d.className = 'lightbox'; d.innerHTML = '<button type="button" class="lb-x" aria-label="Fechar">' + ic('x') + '</button>';
    var im = document.createElement('img'); im.alt = 'Foto da tarefa'; im.src = A.safeImg(src); d.appendChild(im);
    d.addEventListener('click', function () { d.remove(); }); document.body.appendChild(d);
  }

  /* ================= Eventos ================= */
  /* Ajuste de foto: arraste para posicionar e use o zoom para cortar */
  function cropPhoto(file, o, done) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onerror = function () { toast('Não consegui ler essa imagem.', 'bad'); };
      im.onload = function () {
        var V = 260, st = { z: 1, x: 0, y: 0 }, base = Math.max(V / im.width, V / im.height);
        modal('<h2>' + esc(o.title) + '</h2><p class="sub">Arraste a imagem para posicionar e use o zoom para ajustar o corte.</p><div class="crop-wrap"><canvas id="cr-cv" width="' + V + '" height="' + V + '" class="crop-cv' + (o.round ? ' round' : '') + '" aria-label="Pré-visualização do corte"></canvas></div><div class="fld"><label class="lab" for="cr-z">Zoom</label><input type="range" id="cr-z" min="1" max="4" step="0.02" value="1"></div><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button type="button" class="btn primary" id="cr-ok">Salvar</button></div>', 'sm');
        var cv = $('#cr-cv'), cx = cv.getContext('2d');
        function clamp() { var w = im.width * base * st.z, h = im.height * base * st.z; st.x = Math.min(0, Math.max(V - w, st.x)); st.y = Math.min(0, Math.max(V - h, st.y)); }
        function draw() { clamp(); cx.fillStyle = '#fff'; cx.fillRect(0, 0, V, V); cx.drawImage(im, st.x, st.y, im.width * base * st.z, im.height * base * st.z); }
        st.x = (V - im.width * base) / 2; st.y = (V - im.height * base) / 2; draw();
        var drag = null;
        cv.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, sx: st.x, sy: st.y }; cv.setPointerCapture(e.pointerId); });
        cv.addEventListener('pointermove', function (e) { if (!drag) return; var k = V / cv.getBoundingClientRect().width; st.x = drag.sx + (e.clientX - drag.x) * k; st.y = drag.sy + (e.clientY - drag.y) * k; draw(); });
        cv.addEventListener('pointerup', function () { drag = null; });
        $('#cr-z').addEventListener('input', function (e) { var nz = +e.target.value, cxm = V / 2, r = nz / st.z; st.x = cxm - (cxm - st.x) * r; st.y = cxm - (cxm - st.y) * r; st.z = nz; draw(); });
        $('#cr-ok').addEventListener('click', function () {
          var out = document.createElement('canvas'); out.width = out.height = o.size; var ox = out.getContext('2d');
          ox.drawImage(cv, 0, 0, V, V, 0, 0, o.size, o.size);
          closeModal(); done(out.toDataURL(o.type, 0.85));
        });
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  }
  function logoFromFile(file) {
    cropPhoto(file, { title: 'Ajustar logo da empresa', size: 384, type: 'image/png' }, function (u) { DB.saveWs(S.wid, { logo: u }).then(function () { toast('Logo atualizada'); }).catch(fail); });
  }
  function logoFromFileOld(file) {
    var r = new FileReader();
    r.onload = function () {
      var im = new Image();
      im.onload = function () {
        var c = document.createElement('canvas'), s = 160; c.width = c.height = s; var x = c.getContext('2d'), m = Math.min(im.width, im.height);
        x.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, 0, 0, s, s);
        DB.saveWs(S.wid, { logo: c.toDataURL('image/png') }).then(function () { toast('Logo atualizada'); }).catch(fail);
      };
      im.onerror = function () { toast('Não consegui ler essa imagem.', 'bad'); };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  }
  function gotoView(v) { if (location.hash === '#' + v) route(); else location.hash = '#' + v; }
  function setNotif(open) { S.notifOpen = open; $('#notif-root').innerHTML = open ? A.notifHtml(now()) : ''; }
  function askPerm() {
    if (!window.Notification) { toast('Este navegador não oferece avisos.', 'bad'); return; }
    if (A.prefs.browserNotify && Notification.permission === 'granted') { A.savePrefs({ browserNotify: false }); toast('Avisos do navegador desligados'); render(); setNotif(S.notifOpen); return; }
    if (Notification.permission === 'denied') { toast('Os avisos estão bloqueados. Libere nas permissões do site.', 'bad'); return; }
    Notification.requestPermission().then(function (p) {
      if (p === 'granted') { A.savePrefs({ browserNotify: true }); toast('Avisos do navegador ligados'); try { new Notification('Avisos ativados', { body: 'Você será avisado quando uma tarefa atrasar.', icon: 'icons/icon-192.png' }); } catch (e) { } }
      else toast('Permissão não concedida.', 'warn');
      render(); setNotif(S.notifOpen);
    });
  }

  document.addEventListener('click', function (e) {
    if (S.notifOpen && !e.target.closest('.notif') && !e.target.closest('#bell-btn')) setNotif(false);
    var el = e.target.closest('[data-act]'); if (!el) return;
    var a = el.getAttribute('data-act'), id = el.getAttribute('data-id'), t = id && byId(id);
    switch (a) {
      case 'm-close': askClose(); break;
      case 'tf-tab': tfTab(el.getAttribute('data-v')); break;
      case 'tf-ck-add': tfCkAdd(); break;
      case 'tf-ck-del': tfCk.splice(+el.getAttribute('data-i'), 1); S.mDirty = true; tfRender(); break;
      case 'tf-file-del': tfFiles.splice(+el.getAttribute('data-i'), 1); tfRender(); break;
      case 'hint': { var lb = el.closest('label'); var hp = lb && lb.nextElementSibling; if (hp && hp.classList.contains('hint')) hp.hidden = !hp.hidden; break; }
      case 'pw-eye': { var pw = $('#a-pw'); pw.type = pw.type === 'password' ? 'text' : 'password'; break; }
      case 'auth-mode': S.authMode = el.getAttribute('data-m'); S.authType = null; showAuth(); break;
      case 'auth-type': S.authType = el.getAttribute('data-t') || null; showAuth(); break;
      case 'theme': A.savePrefs({ theme: A.isDark() ? 'light' : 'dark' }); render(); break;
      case 'menu': S.menuOpen = !S.menuOpen; if (S.menuOpen) setNotif(false); renderChrome(); break;
      case 'menu-close': S.menuOpen = false; renderChrome(); break;
      case 'bell': S.menuOpen = false; setNotif(!S.notifOpen); break;
      case 'n-tab': S.notifTab = el.getAttribute('data-t'); setNotif(true); break;
      case 'n-perm': askPerm(); break;
      case 'push-toggle': A.pushToggle(); break;
      case 'sel-toggle': S.selMode = !S.selMode; S.sel = {}; render(true); break;
      case 'sel-all': (S.visIds || []).forEach(function (i) { S.sel[i] = 1; }); render(); break;
      case 'sel-none': S.sel = {}; render(); break;
      case 'bk-owner': { var bo = selT(A.canManage); if (!bo.length) { toast('Você não pode alterar essas tarefas.', 'warn'); break; }
        modal('<h2>Mudar responsável</h2><p class="sub">' + bo.length + ' tarefa(s) serão atribuídas à pessoa escolhida.</p><form data-form="bk-owner-form" novalidate><div class="fld"><label class="lab" for="bk-who">Novo responsável</label><select id="bk-who">' + A.roster().map(function (r) { return '<option value="' + esc(r.id) + '">' + esc(r.name) + '</option>'; }).join('') + '</select></div><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button type="submit" class="btn primary">Aplicar</button></div></form>'); break; }
      case 'bk-date': { var bd = selT(A.canManage); if (!bd.length) { toast('Você não pode alterar essas tarefas.', 'warn'); break; }
        modal('<h2>Mudar a data</h2><p class="sub">' + bd.length + ' tarefa(s) passam para o dia escolhido (os horários continuam).</p><form data-form="bk-date-form" novalidate><div class="fld"><label class="lab" for="bk-day">Nova data</label><input type="date" id="bk-day" value="' + esc(A.today()) + '"></div><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button type="submit" class="btn primary">Aplicar</button></div></form>'); break; }
      case 'bk-done': { var bn = selT(function (t) { return A.canManage(t) && t.status !== 'done'; }); if (!bn.length) { toast('Nenhuma tarefa selecionada pode ser concluída.', 'warn'); break; }
        ask('Concluir ' + bn.length + ' tarefa(s)?', function () { var tt = now(); bn.forEach(function (t) { closeSeg(t, tt); t.status = 'done'; t.doneAt = tt; delete t.returned; A.logT(t, 'concluiu a tarefa', '(em lote)'); saveTask(t); }); S.sel = {}; render(true); toast(bn.length + ' tarefa(s) concluída(s)'); }, { title: 'Concluir em lote', ok: 'Concluir' }); break; }
      case 'bk-del': { var bx = selT(A.canDelete); if (!bx.length) { toast('Você não pode excluir essas tarefas.', 'warn'); break; }
        delGuard('Excluir tarefas', function (pw) { return Promise.all(bx.map(function (t) { return DB.remove(S.wid, 'tasks', t.id, pw); })).then(function () { S.sel = {}; render(true); toast(bx.length + ' tarefa(s) excluída(s)'); }); }, { confirm: 'Excluir ' + bx.length + ' tarefa(s)? Não dá para desfazer.' }); break; }
      case 'upd-now': A.applyUpdate(); break;
      case 'upd-see': location.hash = '#novidades'; break;
      case 'upd-later': S.updHide = S.changelog && S.changelog[0] ? S.changelog[0].version : null; renderChrome(); break;
      case 'upd-check': checkUpdate(true); break;
      case 'ag-mode': S.ag.mode = el.getAttribute('data-v'); render(true); break;
      case 'ag-prev': A.agShift(-1); render(true); break;
      case 'ag-next': A.agShift(1); render(true); break;
      case 'ag-today': S.ag.day = A.today(); render(true); break;
      case 'ag-mine': S.ag.mine = el.getAttribute('data-v') === '1'; render(true); break;
      case 'ag-go-day': S.ag.day = el.getAttribute('data-date'); S.ag.mode = 'day'; render(true); break;
      case 'ag-new': { if (!S.me || !A.canCreate()) break; var agd = el.getAttribute('data-date'), agh = el.getAttribute('data-h'), pre = { date: agd };
        if (agh != null && agh !== '') { var hh = +agh; pre.ps = ('0' + hh).slice(-2) + ':00'; pre.pe = ('0' + Math.min(23, hh + 1)).slice(-2) + (hh >= 23 ? ':59' : ':00'); }
        taskForm(null, 'new', pre); break; }
      case 'h-scope': S.hojeAll = el.getAttribute('data-v') === 'all'; render(true); break;
      case 'h-more': S.hojeMore = !S.hojeMore; render(true); break;
      case 'n-readall': markNotifs((S.notifs || []).map(function (n) { return n.id; })); break;
      case 'n-clear': markNotifs((S.notifs || []).filter(function (n) { return n.read; }).map(function (n) { return n.id; }), true); break;
      case 'n-note': markNotifs((el.getAttribute('data-ids') || '').split(','));
      /* cai para abrir a tarefa */
      case 'n-open': setNotif(false); S.f.status = []; S.f.who = []; S.f.team = []; S.f.dept = []; S.f.cf = {}; S.f.period = 'all'; S.f.q = ''; S.focus = id; if (S.view === 'tarefas') render(true); else gotoView('tarefas');
        setTimeout(function () { var c = $('#t-' + id); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); setTimeout(function () { S.focus = null; render(); }, 3500); break;
      case 'goto-settings': setNotif(false); gotoView('config'); break;
      case 'install': if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; render(); } break;
      case 'logout': ask('Deseja sair da sua conta?', function () { DB.signOut(); }, { title: 'Sair', ok: 'Sair' }); break;
      case 'new': if (A.canCreate()) taskForm(null, 'new'); break;
      case 'edit': if (t && A.canEditTask(t)) taskForm(t, 'edit'); else if (t) toast('Você não tem permissão para editar esta tarefa.', 'warn'); break;
      case 'dup': if (t && A.canDup(t)) taskForm(t, 'dup'); break;
      case 'start': if (t) ask('Iniciar “' + t.title + '”?\nO cronômetro começa agora.', function () { doStart(t); }, { title: 'Iniciar tarefa', ok: 'Iniciar' }); break;
      case 'resume': if (t) ask('Retomar “' + t.title + '”?\nO tempo de pausa termina agora.', function () { doResume(t); }, { title: 'Retomar tarefa', ok: 'Retomar' }); break;
      case 'pause': if (t) pauseModal(t); break;
      case 'finish': if (t) finishModal(t); break;
      case 'reopen': if (t && A.canManage(t)) ask('Reabrir “' + t.title + '”?\nEla volta como pausada.', function () { var tt = now(); t.doneAt = null; delete t.approvedBy; t.status = 'paused'; t.segs.push({ k: 'p', s: tt, e: null, r: 'Reaberta' }); A.logT(t, 'reabriu a tarefa'); saveTask(t); }, { title: 'Reabrir tarefa', ok: 'Reabrir' }); break;
      case 'accept': if (t) ask('Aceitar “' + t.title + '”?\nDepois disso você poderá iniciá-la.', function () { t.accept = 'accepted'; t.refuseReason = ''; A.logT(t, 'aceitou a tarefa'); saveTask(t); toast('Tarefa aceita'); A.pn([t.createdBy], S.me.name + ' aceitou a tarefa', t.title); }, { title: 'Aceitar tarefa', ok: 'Aceitar' }); break;
      case 'refuse': if (t) noteModal('refuse', t); break;
      case 'return': if (t) noteModal('return', t); break;
      case 'approve': if (t && A.canManage(t)) ask('Aprovar “' + t.title + '”?\nEla passa para Concluída.', function () { t.status = 'done'; t.approvedBy = S.me.name; delete t.returned; A.logT(t, 'aprovou a tarefa'); saveTask(t); toast('Tarefa aprovada'); }, { title: 'Aprovar tarefa', ok: 'Aprovar' }); break;
      case 'detail': if (t) openDetail(t); break;
      case 'ck-del': { var dt = byId(S.detail); if (dt) { dt.checklist = (dt.checklist || []).filter(function (x) { return x.id !== el.getAttribute('data-i'); }); saveTask(dt); } break; }
      case 'cm-del': delGuard('Apagar comentário', function (pw) { return DB.remove(S.wid, 'comments', id, pw); }, { confirm: 'Apagar este comentário?' }); break;
      case 'att-dl': { var fa = attList.filter(function (x) { return x.id === id; })[0]; el.classList.add('busy'); Promise.resolve(DB.getAtt(S.wid, id)).then(function (src) { el.classList.remove('busy'); downloadData(src, fa && fa.name, fa && fa.mime); }).catch(function (e) { el.classList.remove('busy'); fail(e); }); break; }
      case 'att-open': { var ob = $('#d-att-grid'); el.classList.add('busy'); Promise.resolve(DB.getAtt(S.wid, id)).then(function (src) { el.classList.remove('busy'); if (src) lightbox(src); }).catch(fail); break; }
      case 'att-del': { var at = byId(S.detail); delGuard('Apagar foto', function (pw) { return Promise.resolve(DB.delAtt(S.wid, id, pw)).then(function () { if (at) loadAtt(at); toast('Foto apagada'); }); }, { confirm: 'Apagar esta foto?' }); break; }
      case 'dp-edit': { var dd = S.departments.filter(function (x) { return x.id === id; })[0]; if (dd) modal('<h2>Editar departamento</h2><form id="dept-form" data-id="' + esc(dd.id) + '" novalidate style="margin-top:10px"><div class="fld"><label class="lab" for="dp-name">Nome</label><input type="text" id="dp-name" maxlength="50" value="' + esc(dd.name) + '"></div>' +
        '<div class="fld" style="margin-top:12px"><span class="lab">O que cada um vê</span><label class="pick-i"><input type="checkbox" id="dp-share"' + (dd.share ? ' checked' : '') + '> <span>Todos os funcionários do departamento veem as tarefas dele</span></label><p class="sub">Desmarcado: cada funcionário vê só o que criou ou recebeu. O supervisor sempre vê o departamento inteiro e o gestor vê tudo.</p></div>' +
        '<p class="err" id="dp-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form>', 'sm'); break; }
      case 'dp-del': S.confirmDel = 'd' + id; render(); break;
      case 'dp-del-yes': S.confirmDel = null; delGuard('Excluir', function (pw) { return DB.remove(S.wid, 'departments', id, pw).then(function () { toast('Departamento excluído (as tarefas mantêm o nome)'); }); }); break;
      case 'pr-del': { var rl = A.pauseReasons().slice(), rj = +el.getAttribute('data-j'), rn = rl[rj]; rl.splice(rj, 1); delGuard('Remover motivo', function (pw) { return DB.checkDel(pw, S.wid).then(function (ok) { if (!ok) throw new Error('Senha de exclusão incorreta.'); return DB.saveWs(S.wid, { pauseReasons: rl }); }); }, { confirm: 'Remover o motivo “' + rn + '”?' }); break; }
      case 'pr-reset': ask('Voltar para a lista padrão de motivos de pausa?\nOs motivos que você criou serão perdidos.', function () { DB.saveWs(S.wid, { pauseReasons: null }).then(function () { toast('Lista padrão restaurada'); }).catch(fail); }, { title: 'Restaurar lista', ok: 'Restaurar' }); break;
      case 'rep-del': { var rt0 = byId(id); if (!rt0) break;
        ask('Excluir a tarefa “' + rt0.title + '”' + (rt0.assignedName ? ' (' + rt0.assignedName + ')' : '') + '? Não dá para desfazer.', function () { delGuard('Excluir', function (pw) { return DB.remove(S.wid, 'tasks', id, pw).then(function () { toast('Tarefa excluída'); }); }); }, { title: 'Excluir tarefa', ok: 'Excluir' }); break; }
      case 'del': S.confirmDel = id; render(); break;
      case 'del-no': S.confirmDel = null; render(); break;
      case 'del-yes': S.confirmDel = null; delGuard('Excluir', function (pw) { return DB.remove(S.wid, 'tasks', id, pw).then(function () { toast('Tarefa excluída'); }); }); break;
      case 'dpw-eye': { var di = $('#dpw-input'); if (di) di.type = di.type === 'password' ? 'text' : 'password'; break; }
      case 'dpw-save': {
        var np = ($('#dpw-input').value || '').trim(), vs = A.$$('[data-dv]:checked').map(function (c) { return c.getAttribute('data-dv'); });
        if (np && np.length < 4) { toast('A senha precisa ter ao menos 4 caracteres.', 'warn'); break; }
        ask(np ? 'Salvar a senha de exclusão e liberar a visualização para ' + vs.length + ' pessoa(s)?' : 'Salvar sem senha? As exclusões deixam de pedir senha.', function () { DB.setDelPass(S.wid, np, vs).then(function () { toast('Senha de exclusão salva'); loadDel(); }).catch(fail); }, { title: 'Senha de exclusão', ok: 'Salvar' }); break; }
      case 'dpw-off': ask('Remover a senha de exclusão? Qualquer pessoa com permissão voltará a excluir sem senha.', function () { DB.setDelPass(S.wid, '', []).then(function () { toast('Senha removida'); loadDel(); }).catch(fail); }, { title: 'Remover senha', ok: 'Remover', danger: true }); break;
      case 'mode': { var mv = el.getAttribute('data-v'); if ((mv === 'comum') === !A.adv()) break;
        ask(mv === 'comum' ? 'Mudar para o modo Comum?\nDepartamentos, supervisor, aceite, conferência, rotinas e quadro ficam ocultos (os dados são mantidos).' : 'Mudar para o modo Avançado?\nDepartamentos, supervisor, aceite, conferência, rotinas e quadro voltam a aparecer.', function () { setMode(mv); }, { title: 'Mudar modo de uso', ok: 'Mudar' }); break; }
      case 'lay': A.savePrefs({ layout: el.getAttribute('data-v') }); render(true); break;
      case 'r-new': routineForm(null); break;
      case 'r-edit': routineForm(S.recurring.filter(function (x) { return x.id === id; })[0]); break;
      case 'r-toggle': { var rr = S.recurring.filter(function (x) { return x.id === id; })[0]; if (rr) ask((rr.active === false ? 'Reativar' : 'Pausar') + ' a rotina “' + rr.title + '”?', function () { rr.active = rr.active === false; DB.save(S.wid, 'recurring', rr).catch(fail); }, { title: rr.active === false ? 'Reativar rotina' : 'Pausar rotina' }); break; }
      case 'r-del': S.confirmDel = 'r' + id; render(); break;
      case 'r-del-yes': S.confirmDel = null; delGuard('Excluir', function (pw) { return DB.remove(S.wid, 'recurring', id, pw).then(function () { toast('Rotina excluída (as tarefas já criadas ficam)'); }); }); break;
      case 't-status': { var sv = el.getAttribute('data-s'); if (sv === 'all') S.f.status = []; else { var ix = S.f.status.indexOf(sv); if (ix >= 0) S.f.status.splice(ix, 1); else S.f.status.push(sv); } render(); break; }
      case 'look-preset': { var lk = A.LOOKS[+el.getAttribute('data-i')]; A.savePrefs({ accent: lk.c, bgPreset: lk.bg, bgImg: '', bgDim: 30, bgBlur: 0, cardColor: '', barColor: '', pageColor: '', glass: lk.bg ? 90 : 100 }); render(true); break; }
      case 'bg-set': A.savePrefs({ bgImg: '', bgPreset: el.getAttribute('data-v') || '', glass: el.getAttribute('data-v') ? 90 : 100 }); render(true); break;
      case 'look-reset': { var kk = el.getAttribute('data-k'); if (kk === 'all') A.savePrefs({ accent: '#0A7C86', bgPreset: '', bgImg: '', bgDim: 30, bgBlur: 0, cardColor: '', barColor: '', pageColor: '', glass: 100, radius: 14 }); else { var ro = {}; ro[kk] = ''; A.savePrefs(ro); } render(true); break; }
      case 'layout': A.savePrefs({ layout: el.getAttribute('data-v') }); A.applyTheme(); render(true); break;
      case 'logo-style': A.savePrefs({ logoStyle: el.getAttribute('data-v') }); A.applyTheme(); render(true); break;
      case 'greet-cover-del': A.savePrefs({ greetCover: '' }); render(true); break;
      case 'frase-nova': A.fraseNova(); render(true); break;
      case 'nav-mode': A.savePrefs({ navMode: el.getAttribute('data-v') }); A.applyTheme(); render(true); break;
      case 'rep-show': S.rep.show = el.getAttribute('data-v'); render(true); break;
      case 'fl-close': if (el.getAttribute('data-sc') === 'rep') S.repFOpen = false; else S.fOpen = false; render(true); break;
      case 'fl-open': if (el.getAttribute('data-sc') === 'rep') S.repFOpen = !S.repFOpen; else S.fOpen = !S.fOpen; render(true); break;
      case 'fl-tog': case 'fl-add': { var F = el.getAttribute('data-sc') === 'rep' ? S.rep.f : S.f, k = el.getAttribute('data-k'), v = el.getAttribute('data-v'), arr;
        if (k.indexOf('cf:') === 0) { F.cf = F.cf || {}; arr = F.cf[k.slice(3)] = F.cf[k.slice(3)] || []; } else arr = F[k] = F[k] || [];
        var pos = arr.indexOf(v); if (pos >= 0) { if (a === 'fl-tog') arr.splice(pos, 1); } else arr.push(v);
        if (a === 'fl-add') { toast('Filtrando por “' + (el.textContent || '').trim().replace(/^[^:]*:\s*/, '') + '” (toque em Filtros para ajustar)'); window.scrollTo(0, 0); }
        render(true); break; }
      case 'fl-clear': { var F2 = el.getAttribute('data-sc') === 'rep' ? S.rep.f : S.f; F2.who = []; F2.team = []; F2.dept = []; F2.cf = {}; F2.status = []; render(true); break; }
      case 't-per': S.f.period = el.getAttribute('data-p'); render(true); break;
      case 'd-per': S.dash.period = el.getAttribute('data-p'); render(true); break;
      case 'xlsx': toast('Arquivo gerado: ' + A.exportXlsx(A.repTasks(), S.fields, S.rep.group, S.ws.name)); break;
      case 'mail-task': if (t) { location.href = A.mailHref('Tarefa: ' + t.title, A.mailTaskText(t)); } break;
      case 'mail-rep': { var rt = A.repTasks(), cnt = {}; rt.forEach(function (x) { cnt[A.STATUS[x.status]] = (cnt[A.STATUS[x.status]] || 0) + 1; });
        var tot = rt.reduce(function (a, x) { return a + A.worked(x, now()); }, 0), lines = ['Relatório — ' + (S.ws.name || A.appName), 'Tarefas: ' + rt.length + ' · Tempo trabalhado: ' + A.fmtDur(tot), Object.keys(cnt).map(function (k) { return k + ': ' + cnt[k]; }).join(' · '), ''];
        rt.slice(0, 25).forEach(function (x) { lines.push('• ' + A.fmtDate(x.date) + ' — ' + x.title + ' (' + (x.assignedName || 'sem responsável') + ', ' + A.STATUS[x.status] + ')'); }); if (rt.length > 25) lines.push('… e mais ' + (rt.length - 25) + ' (veja o Excel).');
        location.href = A.mailHref('Relatório ' + (S.ws.name || A.appName), lines.join('\n').replace(/\u00A0/g, ' ')); break; }
      case 'xlsx-all': toast('Arquivo gerado: ' + A.exportXlsx(S.tasks, S.fields, 'owner', S.ws.name)); break;
      case 'csv': A.exportCsv(A.repTasks(), S.fields); break;
      case 'seed': ask('Criar tarefas de exemplo para conhecer o sistema?', function () { seedExamples(); }, { title: 'Carregar exemplos', ok: 'Carregar' }); break;
      case 'pref': A.savePrefs((function () { var o = {}; o[el.getAttribute('data-k')] = el.getAttribute('data-v'); return o; })()); render(); break;
      case 'ws-save': { var wn = ($('#ws-name').value || '').trim() || S.ws.name; ask('Salvar o nome “' + wn + '”?', function () { DB.saveWs(S.wid, { name: wn }).then(function () { toast('Nome salvo'); }).catch(fail); }, { title: 'Salvar nome', ok: 'Salvar' }); break; }
      case 'me-photo-del': ask('Remover a sua foto?', function () { A.savePrefs({ photo: '' }); render(true); }, { title: 'Remover foto', ok: 'Remover', danger: true }); break;
      case 'ws-logo-del': ask('Remover a logo da empresa?', function () { DB.saveWs(S.wid, { logo: '' }).catch(fail); }, { title: 'Remover logo', ok: 'Remover', danger: true }); break;
      case 'p-new': personForm(null); break;
      case 'p-edit': personForm(byPerson(id)); break;
      case 'p-del': S.confirmDel = 'p' + id; render(); break;
      case 'p-del-yes': { S.confirmDel = null; render(true); var pp = S.people.filter(function (x) { return x.id === id; })[0], pn0 = S.tasks.filter(function (x) { return x.assignedTo === id; }).length;
        var pdo = function (mode) { delGuard('Remover pessoa', function (pw) { return DB.remove(S.wid, 'people', id, pw, mode).then(function () { toast(mode === 'delete' ? 'Pessoa e tarefas removidas' : 'Pessoa removida (as tarefas ficaram sem responsável)'); }); }); };
        if (pn0) ownerChoice(pp ? pp.name : 'Esta pessoa', pn0, pdo); else pdo('keep'); break; }
      case 'tm-new': teamForm(null); break;
      case 'tm-edit': teamForm(byTeam(id)); break;
      case 'tm-del': S.confirmDel = 'm' + id; render(); break;
      case 'tm-del-yes': S.confirmDel = null; delGuard('Excluir', function (pw) { return DB.remove(S.wid, 'teams', id, pw).then(function () { toast('Equipe excluída (as tarefas mantêm o nome)'); }); }); break;
      case 'f-new': fieldForm(null); break;
      case 'f-edit': fieldForm(fById(id)); break;
      case 'fm-up': moveForm(id, -1); break;
      case 'fm-down': moveForm(id, 1); break;
      case 'fm-reset': ask('Voltar o formulário da tarefa ao padrão (ordem, nomes, obrigatórios e regras de data)?', function () { saveForm(function (f) { f.order = []; f.items = {}; }); }, { title: 'Restaurar formulário', ok: 'Restaurar' }); break;
      case 'f-up': moveField(id, -1); break;
      case 'f-down': moveField(id, 1); break;
      case 'f-del': S.confirmDel = 'f' + id; render(); break;
      case 'f-del-yes': S.confirmDel = null; delGuard('Excluir', function (pw) { return DB.remove(S.wid, 'fields', id, pw).then(function () { toast('Campo excluído (os valores antigos continuam nas tarefas, ocultos)'); }); }); break;
      case 'f-optdel': { var f = fById(id); if (f) { f.options.splice(+el.getAttribute('data-j'), 1); saveField(f); } break; }
      case 'u-new': userForm(); break;
      case 'niche-open': nicheModal(false); break;
      case 'niche-skip': { var wasFirst = !!$('#niche-form[data-first="1"]'); closeModal(); if (wasFirst) applyNiche('geral', true).catch(fail); break; }
      case 'tour-start': if (A.startTour) A.startTour(); break;
      case 'help-open': if (A.openHelp) A.openHelp(); break;
      case 'creds-copy': { var ct = el.getAttribute('data-txt'); (navigator.clipboard ? navigator.clipboard.writeText(ct) : Promise.reject()).then(function () { toast('Acesso copiado'); }, function () { toast('Não consegui copiar. Selecione e copie o texto manualmente.', 'warn'); }); break; }
      case 'inv-copy': { var iv = S.invites.filter(function (x) { return x.id === id; })[0]; if (iv && iv.tmp) credsModal(iv.name || iv.email, iv.email, iv.tmp); else toast('Este convite não tem senha provisória. Cancele e convide de novo.', 'warn'); break; }
      case 'u-del': S.confirmDel = 'u' + id; render(); break;
      case 'inv-del': S.confirmDel = 'i' + id; render(); break;
      case 'inv-del-yes': S.confirmDel = null; delGuard('Excluir', function (pw) { return DB.removeInvite(S.wid, id, pw).then(function () { toast('Convite cancelado'); }); }); break;
      case 'u-del-yes': { S.confirmDel = null; render(true); var um = S.members.filter(function (x) { return x.uid === id; })[0], un0 = S.tasks.filter(function (x) { return x.assignedTo === id; }).length;
        var udo = function (mode) { delGuard('Excluir', function (pw) { return DB.removeMember(S.wid, id, pw, mode).then(function () { toast(mode === 'delete' ? 'Usuário e tarefas removidos' : 'Usuário removido (as tarefas ficaram sem responsável)'); }); }); };
        if (un0) ownerChoice(um ? um.name : 'Este usuário', un0, udo); else udo('keep'); break; }
      case 'orph-check': { var ob = $('#orph-out'); if (ob) ob.textContent = 'Verificando…';
        Promise.resolve(DB.orphansInfo(S.wid)).then(function (r) {
          if (!ob) return; if (!r || !r.allowed) { ob.textContent = 'Só o gestor pode verificar.'; return; }
          var tot = (r.tasks || 0) + (r.comments || 0) + (r.photos || 0) + (r.teamRefs || 0);
          if (!tot) { ob.innerHTML = '<b style="color:var(--ok)">Tudo certo!</b> Não há nada solto nos dados.'; return; }
          ob.innerHTML = '<p style="margin:0 0 8px">Encontrado: <b>' + (r.tasks || 0) + '</b> tarefa(s) de pessoas que não existem mais' + ((r.names || []).length ? ' (' + (r.names || []).map(esc).join(', ') + ')' : '') + ', <b>' + (r.comments || 0) + '</b> comentário(s) e <b>' + (r.photos || 0) + '</b> foto(s) sem tarefa, <b>' + (r.teamRefs || 0) + '</b> vínculo(s) de equipe quebrados.</p>' +
            '<div class="row"><button type="button" class="btn sm primary" data-act="orph-fix" data-m="keep">Limpar e manter as tarefas (sem responsável)</button><button type="button" class="btn sm danger" data-act="orph-fix" data-m="delete">Limpar e excluir essas tarefas</button></div>';
        }).catch(fail); break; }
      case 'orph-fix': { var om = el.getAttribute('data-m');
        delGuard('Limpar dados', function (pw) { return Promise.resolve(DB.orphansFix(S.wid, om, pw)).then(function (r) { toast('Dados limpos' + (r && r.tasks ? ' · ' + r.tasks + ' tarefa(s) ' + (om === 'delete' ? 'excluída(s)' : 'sem responsável') : '')); var ob = $('#orph-out'); if (ob) ob.innerHTML = '<b style="color:var(--ok)">Pronto!</b> Dados organizados.'; }); },
          om === 'delete' ? { confirm: 'Excluir as tarefas de pessoas que não existem mais? Não dá para desfazer.' } : { confirm: 'Limpar os dados soltos e manter as tarefas sem responsável?' }); break; }
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault();
    var id = f.id || f.getAttribute('data-form');
    if (id === 'auth-form') onAuthSubmit();
    else if (id === 'task-form') submitTask(f);
    else if (id === 'bk-owner-form') {
      var wv = $('#bk-who').value, who = A.roster().filter(function (r) { return r.id === wv; })[0]; if (!who) return;
      var lst = selT(A.canManage); closeModal();
      lst.forEach(function (t) { var old = t.assignedName || 'ninguém'; t.assignedTo = who.id; t.assignedName = who.name; t.accept = who.id !== S.me.uid && A.rules().requireAccept ? 'pending' : ''; t.refuseReason = ''; A.noNote = true; A.logT(t, 'editou a tarefa', 'responsável: ' + old + ' → ' + who.name + ' (em lote)'); A.noNote = false; saveTask(t); A.tnote(t, 'Tarefa atribuída a você', 'por ' + S.me.name, [who.id]); });
      S.sel = {}; render(true); toast(lst.length + ' tarefa(s) atribuída(s) a ' + who.name);
    }
    else if (id === 'bk-date-form') {
      var dv = $('#bk-day').value; if (!dv) { toast('Escolha a data.', 'warn'); return; }
      var ld = selT(A.canManage); closeModal();
      ld.forEach(function (t) { var old = t.date; t.date = dv; if (t.dateEnd && t.dateEnd < dv) t.dateEnd = dv; A.logT(t, 'editou a tarefa', 'prazo: ' + A.fmtDate(old) + ' → ' + A.fmtDate(dv) + ' (em lote)'); saveTask(t); });
      S.sel = {}; render(true); toast(ld.length + ' tarefa(s) com nova data');
    }
    else if (id === 'field-form') submitField(f);
    else if (id === 'person-form') {
      var pid = f.getAttribute('data-id'), pn = $('#pp-name').value.trim(), pe2 = $('#pp-err');
      if (!pn) { pe2.textContent = 'Informe o nome.'; return; }
      if (A.roster().some(function (r) { return r.id !== pid && r.name.toLowerCase() === pn.toLowerCase(); })) { pe2.textContent = 'Já existe alguém com esse nome.'; return; }
      var pp = pid ? byPerson(pid) : { id: A.newId() };
      Object.assign(pp, { name: pn, job: $('#pp-job').value.trim(), phone: $('#pp-phone').value.trim(), deptId: A.isGestor() ? ($('#pp-dept') ? $('#pp-dept').value : (pp.deptId || '')) : A.myDept() });
      ask('Salvar a pessoa “' + pn + '”?', function () { DB.save(S.wid, 'people', pp).then(function () { if (pid) renameInTasks('person', pid, pn); toast('Pessoa salva'); }).catch(fail); closeModal(); }, { title: 'Salvar pessoa', ok: 'Salvar' });
    } else if (id === 'team-form') {
      var tid = f.getAttribute('data-id'), tn = $('#tm-name').value.trim(), te = $('#tm-err');
      if (!tn) { te.textContent = 'Dê um nome à equipe.'; return; }
      if (S.teams.some(function (x) { return x.id !== tid && x.name.toLowerCase() === tn.toLowerCase(); })) { te.textContent = 'Já existe uma equipe com esse nome.'; return; }
      var tt = tid ? byTeam(tid) : { id: A.newId() };
      tt.name = tn; tt.deptId = A.isGestor() ? ($('#tm-dept') ? $('#tm-dept').value : (tt.deptId || '')) : A.myDept(); tt.memberIds = A.$$('[data-member]:checked').map(function (c) { return c.getAttribute('data-member'); });
      ask('Salvar a equipe “' + tn + '”?', function () { DB.save(S.wid, 'teams', tt).then(function () { if (tid) renameInTasks('team', tid, tn); toast('Equipe salva'); }).catch(fail); closeModal(); }, { title: 'Salvar equipe', ok: 'Salvar' });
    }
    else if (id === 'routine-form') submitRoutine(f);
    else if (id === 'dp-add') {
      var di = f.querySelector('input'), dv = di.value.trim();
      if (dv && !S.departments.some(function (x) { return x.name.toLowerCase() === dv.toLowerCase(); })) (function () { var nd = { id: A.newId(), name: dv, share: false }; S.departments = S.departments.concat([nd]); render(); DB.save(S.wid, 'departments', nd).then(function () { toast('Departamento criado'); }).catch(fail); })();
      else if (dv) toast('Já existe esse departamento.', 'warn');
      di.value = '';
    } else if (id === 'dept-form') {
      var did = f.getAttribute('data-id'), dn = $('#dp-name').value.trim(), dd2 = S.departments.filter(function (x) { return x.id === did; })[0];
      if (!dn) { $('#dp-err').textContent = 'Informe o nome.'; return; }
      if (S.departments.some(function (x) { return x.id !== did && x.name.toLowerCase() === dn.toLowerCase(); })) { $('#dp-err').textContent = 'Já existe esse departamento.'; return; }
      ask('Salvar o departamento “' + dn + '”?', function () {       if (dd2) { dd2.name = dn; dd2.share = !!$('#dp-share').checked; DB.save(S.wid, 'departments', dd2).then(function () { renameInTasks('dept', did, dn); toast('Departamento salvo'); }).catch(fail); } closeModal(); }, { title: 'Salvar departamento', ok: 'Salvar' });
    } else if (id === 'ck-add') {
      var ci = f.querySelector('input'), cv = ci.value.trim(), ct = byId(f.getAttribute('data-id'));
      if (cv && ct) { ct.checklist = (ct.checklist || []).concat([{ id: A.newId(), text: cv, done: false }]); saveTask(ct); A.tnote(ct, S.me.name + ' adicionou item no checklist', cv.slice(0, 80)); }
      ci.value = '';
    } else if (id === 'cm-add') {
      var cta = f.querySelector('textarea'), cx = cta.value.trim(), cid = f.getAttribute('data-id');
      if (cx) { DB.save(S.wid, 'comments', { id: A.newId(), taskId: cid, uid: S.me.uid, name: S.me.name, text: cx, at: now() }).catch(fail); A.tnote(byId(cid), S.me.name + ' comentou', cx.slice(0, 100)); cta.value = ''; }
    } else if (id === 'niche-form') {
      var nsel = A.$$('[name=niche]:checked')[0]; if (!nsel) { $('#nc-err').textContent = 'Escolha um tipo de negócio.'; return; }
      var nfirst = f.getAttribute('data-first') === '1', nid = nsel.value, nn = A.nicheById(nid);
      var run = function () { closeModal(); applyNiche(nid, nfirst).then(function () { toast('Tipo “' + nn.name + '” aplicado'); }).catch(fail); };
      if (nfirst) run(); else ask('Aplicar “' + nn.name + '”? Os motivos de pausa serão trocados pelos desse tipo.', run, { title: 'Tipo de negócio', ok: 'Aplicar' });
    } else if (id === 'refuse-form' || id === 'return-form') {
      var rt = byId(f.getAttribute('data-id')), nx = ($('#nt-text').value || '').trim();
      if (!rt) return closeModal();
      if (!nx) { $('#nt-err').textContent = id === 'return-form' ? 'Diga o que precisa ser ajustado.' : 'Informe o motivo da recusa.'; return; }
      if (id === 'refuse-form') { rt.accept = 'refused'; rt.refuseReason = nx; A.logT(rt, 'recusou a tarefa', nx); toast('Tarefa recusada'); A.pn([rt.createdBy], S.me.name + ' recusou a tarefa', rt.title); }
      else { var tr = now(); rt.status = 'paused'; rt.doneAt = null; rt.segs.push({ k: 'p', s: tr, e: null, r: 'Devolvida para ajuste', n: nx }); rt.returned = { by: S.me.name, note: nx, at: tr }; A.logT(rt, 'devolveu para ajuste', nx); toast('Tarefa devolvida'); A.pn([rt.assignedTo], 'Tarefa devolvida para ajuste', rt.title + (nx ? ' — ' + nx : '')); }
      saveTask(rt); closeModal();
    } else if (id === 'pause-form') {
      var t = byId(f.getAttribute('data-id')); if (!t) return closeModal();
      var rs = $('#p-reason').value, why = (rs === '__other' ? $('#p-other').value : rs || '').trim(), note = ($('#p-note').value || '').trim();
      if (!why) { $('#p-err').textContent = 'Informe o motivo da pausa.'; $('#p-other').hidden = false; $('#p-other').focus(); return; }
      var tt = now(); closeSeg(t, tt); var sg = { k: 'p', s: tt, e: null, r: why }; if (note) sg.n = note; t.segs.push(sg); t.status = 'paused'; A.logT(t, 'pausou', why + (note ? ' — ' + note : '')); saveTask(t); closeModal(); toast('Tarefa pausada');
    } else if (id === 'finish-form') {
      var t2 = byId(f.getAttribute('data-id')); if (!t2) return closeModal();
      var t3 = now(), rv2 = A.needsReview(t2); closeSeg(t2, t3); t2.status = rv2 ? 'review' : 'done'; t2.doneAt = t3; t2.result = ($('#f-result').value || '').trim(); delete t2.returned; A.logT(t2, rv2 ? 'enviou para conferência' : 'concluiu a tarefa', t2.result); saveTask(t2); if (rv2) A.pn(A.managersOf(t2), 'Tarefa para conferir', t2.title + ' — ' + S.me.name); closeModal();
      if (rv2) { toast('Enviada para conferência'); return; }
      var d = A.dl(t2, t3); toast(d.k === 'done-late' ? 'Concluída — ' + d.label : 'Tarefa concluída 🎉', d.k === 'done-late' ? 'warn' : '');
    } else if (id === 'recovery-form') {
      DB.updatePassword($('#rc-pw').value).then(function () { closeModal(); toast('Senha atualizada'); }).catch(function (x) { $('#rc-err').textContent = friendly(x); });
    } else if (id === 'user-form') {
      var err = $('#u-err'); err.textContent = '';
      ask('Cadastrar ' + ($('#u-name').value || 'esta pessoa') + '? O sistema gera uma senha provisória para você passar a ela.', function () { var gp = A.genPass(), gn = $('#u-name').value, ge = $('#u-email').value.trim(); DB.addMember(S.wid, { name: gn, email: ge, pw: gp, role: $('#u-role').value, dept: $('#u-dept') ? $('#u-dept').value : '' })
        .then(function () { closeModal(); credsModal(gn, ge, gp); }).catch(function (x) { err.textContent = friendly(x); }); }, { title: 'Novo usuário', ok: 'Cadastrar' });
    } else if (id === 'pr-add') {
      var pi = f.querySelector('input'), pv = pi.value.trim(), cur = A.pauseReasons();
      if (pv && cur.map(function (x) { return x.toLowerCase(); }).indexOf(pv.toLowerCase()) < 0) DB.saveWs(S.wid, { pauseReasons: cur.concat([pv]) }).then(function () { toast('Motivo adicionado'); }).catch(fail);
      pi.value = '';
    } else if (id === 'f-optadd') {
      var inp = f.querySelector('input'), v = inp.value.trim(), fl = fById(f.getAttribute('data-id'));
      if (v && fl && (fl.options || []).indexOf(v) < 0) { fl.options = (fl.options || []).concat([v]); saveField(fl); }
      inp.value = '';
    }
  });

  (function () { var tick = 0; function sc() { if (tick) return; tick = 1; requestAnimationFrame(function () { tick = 0; var tp = document.querySelector('.top'); if (tp) tp.classList.toggle('scrolled', (window.scrollY || 0) > 24); }); } window.addEventListener('scroll', sc, { passive: true }); })();
  document.addEventListener('toggle', function (e) { var d = e.target; if (d && d.classList && d.classList.contains('set-d')) { (S.setOpen = S.setOpen || {})[d.getAttribute('data-k')] = d.open; } }, true);
  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute('data-cf') && el.tagName === 'SELECT') { var ni = $('[data-cfnew="' + el.getAttribute('data-cf') + '"]'); if (ni) { ni.hidden = el.value !== '__new'; if (!ni.hidden) ni.focus(); } }
    if (el.id === 'tf-date') { var de2 = $('#tf-de'); if (de2) { de2.min = el.value; if (de2.getAttribute('data-auto') === '1' || de2.value < el.value) { de2.value = el.value; de2.setAttribute('data-auto', '1'); } } }
    if (el.id === 'tf-de') el.setAttribute('data-auto', el.value === ($('#tf-date') || {}).value ? '1' : '0');
    if (el.id === 'p-reason') { var po = $('#p-other'); po.hidden = el.value !== '__other'; if (!po.hidden) po.focus(); }
    if (el.hasAttribute && el.hasAttribute('data-ow-all')) { A.$$('#tf-owners [data-ow]').forEach(function (c) { c.checked = el.checked; }); ownCount(); }
    else if (el.hasAttribute && el.hasAttribute('data-ow')) { var all = A.$$('#tf-owners [data-ow]'), ca = $('#tf-owners [data-ow-all]'); if (ca) ca.checked = all.length > 0 && all.every(function (c) { return c.checked; }); ownCount(); }
    if (el.id === 'tf-team') { var os = $('#tf-owner'), cur = os ? os.value : ''; if (os) os.innerHTML = ownerOptions(el.value, cur, ''); var ow = $('#tf-owners'); if (ow) { ow.innerHTML = ownersHtml(el.value, A.$$('#tf-owners [data-ow]:checked').map(function (c) { return c.getAttribute('data-ow'); })); ownCount(); } var tmx = byTeam(el.value), dsx = $('#tf-dept'); if (tmx && tmx.deptId && dsx && !dsx.value) dsx.value = tmx.deptId; }
    if (el.hasAttribute('data-sel')) { var sid = el.getAttribute('data-sel'); S.sel = S.sel || {}; if (el.checked) S.sel[sid] = 1; else delete S.sel[sid]; render(); return; }
    if (el.id === 'tf-owner') { var ox = A.roster().filter(function (r) { return r.id === el.value; })[0], dsy = $('#tf-dept'); if (ox && ox.dept && dsy && !dsy.value) dsy.value = ox.dept; }
    if (['tf-date', 'tf-de', 'tf-ps', 'tf-pe'].indexOf(el.id) >= 0) { var jr = $('#tf-just-row'), fm = $('#task-form'); if (jr && fm) jr.hidden = fm.getAttribute('data-orig') === [$('#tf-date').value, ($('#tf-de') || $('#tf-date')).value || $('#tf-date').value, ($('#tf-ps') || {}).value || '', ($('#tf-pe') || {}).value || ''].join('|'); }
    if (el.hasAttribute('data-ck')) { var kt = byId(S.detail); if (kt) { var ki = (kt.checklist || []).filter(function (x) { return x.id === el.getAttribute('data-ck'); })[0]; if (ki) { ki.done = el.checked; saveTask(kt); A.tnote(kt, S.me.name + (el.checked ? ' marcou' : ' desmarcou') + ' item do checklist', ki.text.slice(0, 80)); } } }
    if (el.id === 'tf-photo' && el.files.length) { tfAddFiles(el.files, true); el.value = ''; }
    if (el.id === 'tf-doc' && el.files.length) { tfAddFiles(el.files, false); el.value = ''; }
    if (el.id === 'att-doc' && el.files.length) { var at3 = byId(S.detail); if (at3) addFiles(at3, el.files); el.value = ''; }
    if (el.id === 'att-file' && el.files.length) { var at2 = byId(S.detail); if (at2) addPhotos(at2, el.files); el.value = ''; }
    if (el.hasAttribute('data-fi')) {
      var fk = el.getAttribute('data-fi'), fp = el.getAttribute('data-prop'), fv = el.type === 'checkbox' ? el.checked : el.value;
      saveForm(function (f) {
        var it = f.items[fk] = f.items[fk] || {};
        if (fp === 'show') it.hide = !fv; else if (fp === 'maxDays') it.maxDays = Math.max(0, Math.min(3650, +fv || 0)); else if (fp === 'label') { fv = String(fv).trim(); var d0 = (A.FORM_ITEMS.filter(function (b) { return b.k === fk; })[0] || {}).def; it.label = fv === d0 ? '' : fv; } else it[fp] = fv;
      }).then(function () { toast('Formulário atualizado'); });
      return;
    }
    if (el.hasAttribute('data-rule')) { var ru = {}, rk = el.getAttribute('data-rule'), rv = el.checked, rt = el.closest('.setting').querySelector('b').textContent; ru[rk] = rv; ask((rv ? 'Ligar' : 'Desligar') + ' a regra “' + rt + '”?', function () { DB.saveWs(S.wid, { rules: Object.assign({}, A.rules(), ru) }).then(function () { toast('Regra atualizada'); }).catch(fail); }, { title: 'Mudar regra', cancel: function () { render(); } }); }
    if (el.hasAttribute('data-udept')) {
      var um = S.members.filter(function (x) { return x.uid === el.getAttribute('data-udept'); })[0], dv2 = el.value;
      if (um) ask('Mudar o departamento de ' + um.name + '?', function () { DB.setRole(S.wid, um.uid, um.role, dv2).then(function () { toast('Departamento atualizado'); }).catch(fail); }, { title: 'Mudar departamento', cancel: function () { render(); } });
    }
    if (el.id === 'rt-freq') { var wr = $('#rt-weekly'), mr = $('#rt-monthly'); if (wr) wr.hidden = el.value !== 'weekly'; if (mr) mr.hidden = el.value !== 'monthly'; }
    if (el.id === 'rt-team') { var ro = $('#rt-owner'); ro.innerHTML = ownerOptions(el.value, ro.value, ''); }
    if (el.id === 'ff-type') $('#ff-opts-row').hidden = el.value !== 'list';
    if (el.id === 'ws-logo' && el.files[0]) { logoFromFile(el.files[0]); el.value = ''; }
    if (el.id === 'me-photo' && el.files[0]) { cropPhoto(el.files[0], { title: 'Ajustar a sua foto', size: 128, type: 'image/jpeg', round: true }, function (u) { A.savePrefs({ photo: u }); toast('Foto atualizada'); render(true); }); el.value = ''; }
    if (el.id === 'r-from') { S.rep.from = el.value; render(true); }
    if (el.id === 'r-to') { S.rep.to = el.value; render(true); }
    if (el.id === 'r-group') { S.rep.group = el.value; render(true); }
    if (el.id === 'd-group') { S.dash.group = el.value; render(true); }
    if (el.id === 'greet-cover' && el.files[0]) { busy(1, 'Preparando a imagem…'); imgResize(el.files[0], 1000, 0.75).then(function (u) { busy(-1); A.savePrefs({ greetCover: u }); render(true); toast('Capa salva'); }, function () { busy(-1); toast('Não consegui usar essa imagem.'); }); el.value = ''; }
    if (el.id === 'bg-file' && el.files[0]) { busy(1, 'Preparando a imagem…'); imgResize(el.files[0], 1600, 0.72).then(function (u) { busy(-1); A.savePrefs({ bgImg: u, bgPreset: '', bgDim: 30, glass: 90 }); render(true); toast('Fundo aplicado'); }).catch(function (x) { busy(-1); fail(x); }); el.value = ''; return; }
    if (el.hasAttribute('data-pref')) {
      var k = el.getAttribute('data-pref'), v = el.type === 'checkbox' ? el.checked : el.type === 'color' ? el.value : (k === 'warnMin' || k === 'idleMin' || k === 'syncAskMin' || el.type === 'range' ? parseInt(el.value, 10) : el.value), o = {}; o[k] = v;
      A.savePrefs(o); if (k === 'syncMode' && DB.pending) { DB.syncAuto = v === 'auto'; if (DB.syncAuto && DB.pending()) DB.queueSync(); else scheduleSync(); } if (k === 'syncAskMin') scheduleSync(); render(); if (k === 'warnMin') checkAlerts(); if (k === 'timeFmt') toast('Formato do tempo salvo: ' + ({ clock: 'relógio', full: 'por extenso', both: 'os dois' })[v]);
    }
    if (el.hasAttribute('data-navpick')) {
      var np = (A.prefs.navPick || []).slice(), pos = parseInt(el.getAttribute('data-navpick'), 10);
      var cur = A.chromeHtml ? A.$$('select[data-navpick]').map(function (x) { return x.value; }) : np; cur[pos] = el.value;
      var seen = []; cur.forEach(function (x) { if (seen.indexOf(x) < 0) seen.push(x); });
      A.savePrefs({ navPick: seen }); render(true); return;
    }
    if (el.hasAttribute('data-role')) {
      var uid = el.getAttribute('data-role'), um2 = S.members.filter(function (x) { return x.uid === uid; })[0], nv2 = el.value, lbl = el.options[el.selectedIndex].text;
      ask('Mudar o perfil de ' + (um2 ? um2.name : 'usuário') + ' para ' + lbl + '?', function () { DB.setRole(S.wid, uid, nv2, um2 ? um2.dept || '' : '').then(function () { toast(nv2 === 'supervisor' && !(um2 && um2.dept) ? 'Perfil atualizado. Escolha também o departamento do supervisor.' : 'Perfil atualizado'); }).catch(fail); }, { title: 'Mudar perfil', cancel: function () { render(); } });
    }
  });
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.closest && el.closest('#modal-root') && !el.closest('.modal.detail')) S.mDirty = true;
    if (el.id === 't-q') { S.f.q = el.value; render(); }
    if (el.id === 'nov-q') { S.novQ = el.value; render(true); var nq = $('#nov-q'); if (nq) { nq.focus(); try { nq.setSelectionRange(nq.value.length, nq.value.length); } catch (x) { } } }
    if (el.type === 'range' && el.hasAttribute('data-pref')) { var ro2 = {}, rk2 = el.getAttribute('data-pref'); ro2[rk2] = parseInt(el.value, 10); A.savePrefs(ro2, true); var rv = document.getElementById('rv-' + rk2); if (rv) rv.textContent = el.value + (rk2 === 'bgBlur' || rk2 === 'radius' ? 'px' : '%'); return; }
    if (el.type === 'color' && el.hasAttribute('data-pref')) { var o = {}; o[el.getAttribute('data-pref')] = el.value; A.savePrefs(o); renderChrome(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (S.menuOpen) { S.menuOpen = false; renderChrome(); } else if ($('#lb')) $('#lb').remove(); else if ($('#modal-root').firstChild) askClose(); else if (S.notifOpen) setNotif(false); }
  });
  window.addEventListener('beforeunload', function (e) { if (S.me && S.mDirty && $('#modal-root').firstChild) { e.preventDefault(); e.returnValue = ''; } });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEvt = e; if (S.me) render(); });
  window.addEventListener('appinstalled', function () { S.installEvt = null; if (S.me) render(); });

  /* ================= Início ================= */
  A.applyTheme();
  (function initTry(n) { return DB.init().catch(function (e) { if (n > 0) return new Promise(function (r) { setTimeout(r, 1500); }).then(function () { return initTry(n - 1); }); throw Object.assign(new Error('Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.'), { pt: 1 }); }); })(2).then(function () {
    DB.onRecovery(function () {
      modal('<h2>Nova senha</h2><p class="sub">Escolha uma nova senha para entrar.</p><form id="recovery-form" novalidate style="margin-top:10px"><div class="fld"><label class="lab" for="rc-pw">Nova senha</label><input type="password" id="rc-pw" autocomplete="new-password" placeholder="Mínimo 6 caracteres"></div><p class="err" id="rc-err" role="alert"></p><div class="foot"><button class="btn primary" type="submit">Salvar senha</button></div></form>', 'sm');
    });
    DB.onAuth(function (user) {
      if (!user) { var wasIn = !!S.me; teardown(); if (wasIn) S.authMode = 'in'; showAuth(); return; }
      if (started && S.me && S.me.uid === user.uid) return;
      var tries = 0;
      (function load() {
        DB.loadProfile(user.uid).then(function (p) {
          if (!p) { if (tries++ < 1) return setTimeout(load, 600); toast('Não encontrei um convite para este e-mail. Peça ao gestor para convidar você ou crie a conta informando o nome da empresa.', 'bad'); return DB.signOut(); }
          start(user, p); if (p.mustPw) setTimeout(mustPwModal, 400);
        }).catch(function (e) { fail(e); showAuth(); });
      })();
    });
  }).catch(function (e) { $('#boot').hidden = true; showAuth(friendly(e)); });

  /* ================= Segurança e conforto ================= */
  var idleT = null;
  function idleReset() {
    if (idleT) clearTimeout(idleT); var m = +A.prefs.idleMin || 0; if (!m || !S.me) return;
    idleT = setTimeout(function () { if (!S.me) return; toast('Sessão encerrada por inatividade'); Promise.resolve(DB.signOut()).catch(function () { }); }, m * 60000);
  }
  ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(function (ev) { window.addEventListener(ev, idleReset, { passive: true, capture: true }); });
  setInterval(idleReset, 30000);
  function offlineBar() {
    var b = document.getElementById('offline-bar'), n = DB.pending ? DB.pending() : 0, off = navigator.onLine === false, msg = '';
    if (off) msg = 'Sem internet. ' + (DB.pending ? 'O que você fizer fica guardado neste aparelho e é enviado quando a conexão voltar.' : 'Você pode olhar, mas só salvamos quando a conexão voltar.') + (n ? ' (' + n + ' alteração' + (n > 1 ? 'ões' : '') + ' aguardando)' : '');
    else if (n) msg = syncAuto() ? 'Enviando ' + n + ' alteração' + (n > 1 ? 'ões' : '') + ' guardada' + (n > 1 ? 's' : '') + '…' : n + ' alteração' + (n > 1 ? 'ões' : '') + ' aguardando sincronizar. Toque aqui para decidir.';
    if (msg) { if (!b) { b = document.createElement('div'); b.id = 'offline-bar'; b.setAttribute('role', 'status'); b.addEventListener('click', function () { if (navigator.onLine !== false && DB.pending && DB.pending()) askSync(); }); document.body.appendChild(b); } if (b.textContent !== msg) b.textContent = msg; }
    else if (b) b.remove();
  }
  window.addEventListener('online', function () { offlineBar(); toast('Conexão restabelecida'); }); window.addEventListener('offline', offlineBar); offlineBar();
  /* ---- Sincronizar o que foi feito sem internet: pergunta (ou envia sozinho, conforme Configurações) ---- */
  var syncTimer = null;
  function syncMin() { var m = A.prefs.syncAskMin; return m == null || isNaN(m) ? 0 : Math.max(0, m); }
  function syncAuto() { return A.prefs.syncMode === 'auto'; }
  function scheduleSync(min) {
    clearTimeout(syncTimer); if (!DB.pending || !DB.pending() || syncAuto()) return;
    syncTimer = setTimeout(function () { askSync(); }, Math.max(1500, (min == null ? syncMin() : min) * 60000));
  }
  function askSync() {
    if (!DB.pending || !DB.pending() || navigator.onLine === false || document.getElementById('sync-ov')) return;
    if (document.body.classList.contains('modal-open') || document.getElementById('cf')) { scheduleSync(0.2); return; }
    DB.queueInfo().then(function (items) {
      if (!items.length || document.getElementById('sync-ov')) return;
      var conf = items.filter(function (i) { return i.conflict; }).length, ov = document.createElement('div'); ov.className = 'cf-ov'; ov.id = 'sync-ov';
      ov.innerHTML = '<div class="cf-box" role="dialog" aria-modal="true" aria-labelledby="sync-h"><h3 id="sync-h">Sincronizar alterações?</h3><p>Você fez <b>' + items.length + '</b> alteração' + (items.length > 1 ? 'ões' : '') + ' sem internet. Deseja enviar agora para o sistema?</p>' +
        '<ul class="sync-l">' + items.slice(0, 6).map(function (i) { return '<li>' + esc(i.title) + (i.conflict ? ' <span class="chip bad">mudou no sistema</span>' : '') + '</li>'; }).join('') + (items.length > 6 ? '<li class="muted">… e mais ' + (items.length - 6) + '</li>' : '') + '</ul>' +
        (conf ? '<p class="sub"><b>' + conf + '</b> item' + (conf > 1 ? 's foram' : ' foi') + ' alterado' + (conf > 1 ? 's' : '') + ' por outra pessoa enquanto você estava sem internet. Se sincronizar, a sua versão substitui a de lá.</p>' : '') +
        '<div class="foot"><button class="btn" id="sync-no">Descartar</button><button class="btn" id="sync-later">Depois</button><button class="btn primary" id="sync-yes">Sincronizar</button></div></div>';
      document.body.appendChild(ov);
      var close = function () { ov.remove(); };
      ov.querySelector('#sync-yes').onclick = function () { close(); DB.queueSync(); };
      ov.querySelector('#sync-later').onclick = function () { close(); scheduleSync(Math.max(1, syncMin())); };
      ov.querySelector('#sync-no').onclick = function () { close(); ask('Descartar as ' + items.length + ' alteração(ões) feitas sem internet? Elas serão perdidas e você verá os dados atuais do sistema.', function () { DB.queueDiscard(); toast('Alterações descartadas'); }, { force: true, title: "Descartar alterações?", ok: "Descartar", danger: true }); };
      var b = ov.querySelector('#sync-yes'); if (b) setTimeout(function () { try { b.focus(); } catch (x) { } }, 30);
    });
  }
  A.askSync = askSync;
  window.addEventListener('ft-queue', function (e) {
    var d = e.detail || {}; offlineBar();
    if (d.ask) scheduleSync();
    if (d.sent) toast(d.sent + ' alteração' + (d.sent > 1 ? 'ões enviadas' : ' enviada') + ' com sucesso');
    if (d.failed) toast(d.failed + ' alteração' + (d.failed > 1 ? 'ões' : '') + ' não pôde ser enviada (sem permissão ou item já excluído)', 'warn');
    if (!d.pending) { clearTimeout(syncTimer); var o = document.getElementById('sync-ov'); if (o) o.remove(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || !S.me) return; var t = e.target, tag = (t && t.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag) || (t && t.isContentEditable) || $('#modal-root').firstChild || $('#cf')) return;
    if (e.key === '/') { var q = $('#t-q'); if (q) { e.preventDefault(); q.focus(); } }
    else if (e.key === '?') { e.preventDefault(); modal('<h2>Atalhos do teclado</h2><div class="kbd-list"><div><kbd>N</kbd> Nova tarefa</div><div><kbd>/</kbd> Buscar tarefas</div><div><kbd>S</kbd> Selecionar várias tarefas (gestor/supervisor)</div><div><kbd>G</kbd> depois <kbd>H</kbd> Hoje · <kbd>T</kbd> Tarefas · <kbd>D</kbd> Dashboard · <kbd>R</kbd> Relatórios · <kbd>E</kbd> Equipes · <kbd>C</kbd> Configurações</div><div><kbd>Esc</kbd> Fechar / voltar</div><div><kbd>?</kbd> Esta lista</div></div><div class="foot"><button type="button" class="btn" data-act="m-close">Fechar</button></div>'); }
    else if ((e.key === 's' || e.key === 'S') && S.view === 'tarefas' && (A.isGestor() || A.isSup())) { e.preventDefault(); S.selMode = !S.selMode; S.sel = {}; render(true); }
    else if (e.key === 'g' || e.key === 'G') { S.gKey = Date.now(); }
    else if (S.gKey && Date.now() - S.gKey < 1500 && { h: 'hoje', t: 'tarefas', a: 'agenda', d: 'dashboard', r: 'relatorios', e: 'equipes', c: 'config' }[e.key.toLowerCase()]) { var gv = { h: 'hoje', t: 'tarefas', a: 'agenda', d: 'dashboard', r: 'relatorios', e: 'equipes', c: 'config' }[e.key.toLowerCase()]; S.gKey = 0; if (A.navItems().some(function (n) { return n[0] === gv; })) { e.preventDefault(); gotoView(gv); } }
    else if (e.key === 'n' || e.key === 'N') { var nb = $('.page-h [data-act=new]'); if (nb) { e.preventDefault(); nb.click(); } }
  });
  /* textos que não cabem passam a correr de um lado a outro (sem precisar rolar) */
  var mqT = null;
  function tblLabels() { A.$$('.table-wrap table').forEach(function (t) { if (t.getAttribute('data-lb')) return; var hs = A.$$('thead th', t).map(function (h) { return h.textContent.trim(); }); A.$$('tbody tr', t).forEach(function (r) { A.$$('td', r).forEach(function (c, i) { if (hs[i]) c.setAttribute('data-l', hs[i]); }); }); t.setAttribute('data-lb', '1'); }); }
  var mqBusy = false;
  function mqScan() {
    mqT = null; mqBusy = true; tblLabels(); var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var sel = '.tx b, .tx span, .task .ttl, .task h3, .pill, .chip-btn, .user b, .tab, .look, .brand .nm, .bar-row b, .fg-t, .lab, .pick-i span, .modal h2, .card > h3, .setting b, .notif b, .notif span';
    A.$$(sel).forEach(function (el) {
      if (el.hasAttribute('data-mq') || el.querySelector('input,select,button,textarea')) return;
      var cs = getComputedStyle(el); if (cs.display === 'inline' || cs.overflowX === 'visible' || el.scrollWidth <= el.clientWidth + 2 || el.clientWidth < 30) return;
      el.setAttribute('data-mq', '1'); el.title = el.title || el.textContent.trim();
      if (reduce) return;
      var w = document.createElement('span'); w.className = 'mq-in'; while (el.firstChild) w.appendChild(el.firstChild); el.appendChild(w); el.style.overflow = 'hidden';
      var d = w.scrollWidth - el.clientWidth + 4; w.style.setProperty('--mq-d', (-d) + 'px'); w.style.setProperty('--mq-t', Math.max(4, d / 28 + 3) + 's');
    });
    setTimeout(function () { mqBusy = false; }, 0);
  }
  new MutationObserver(function () { if (!mqBusy && !mqT) mqT = setTimeout(mqScan, 250); }).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('resize', function () { A.$$('[data-mq]').forEach(function (el) { var w = el.querySelector('.mq-in'); if (w) { while (w.firstChild) el.insertBefore(w.firstChild, w); w.remove(); } el.removeAttribute('data-mq'); }); if (!mqT) mqT = setTimeout(mqScan, 300); });
})();
