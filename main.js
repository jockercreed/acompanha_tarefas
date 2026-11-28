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
  function fail(e) { toast((e && e.message) || 'Algo deu errado.', 'bad'); }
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
  function saveTask(t) { return DB.save(S.wid, 'tasks', t).catch(fail); }
  function saveField(f) { return DB.save(S.wid, 'fields', f).catch(fail); }

  var DEFAULT_FIELDS = [
    { name: 'Tipo de serviço', type: 'list', options: ['Instalação', 'Manutenção', 'Suporte técnico', 'Troca de equipamento', 'Vistoria'], hint: 'O tipo de atividade que será feita.', required: false },
    { name: 'Prioridade', type: 'list', options: ['Baixa', 'Normal', 'Alta', 'Urgente'], hint: 'Quão urgente é.', required: false }
  ];
  function seedDefaults() {
    if (seeding || !A.isGestor() || S.ws.seeded || S.fields.length) { if (A.isGestor() && !S.ws.seeded && S.fields.length) DB.saveWs(S.wid, { seeded: true }); return; }
    seeding = true;
    Promise.all(DEFAULT_FIELDS.map(function (f, i) { return DB.save(S.wid, 'fields', Object.assign({ id: A.newId(), order: i }, f)); }))
      .then(function () { return DB.saveWs(S.wid, { seeded: true }); }).catch(fail);
  }

  function start(user, p) {
    if (started && S.me && S.me.uid === user.uid) return;
    teardown();
    S.me = { uid: user.uid, name: p.name, email: p.email || user.email, role: p.role, dept: p.dept || '' }; S.wid = p.wid; S.ready = {}; prefsLoaded = false;
    var done = function (k) { return function (v) { S[k] = v; S.ready[k] = 1; changed(); }; };
    unsub = DB.listen(p.wid, {
      ws: function (w) { S.ws = w || {}; S.ready.ws = 1; changed(); },
      tasks: function (v) { S.rawTasks = v; S.ready.tasks = 1; changed(); }, teams: done('teams'), people: done('people'),
      departments: function (v) { S.departments = v; changed(); },
      comments: function (v) { S.comments = v; changed(); },
      invites: function (v) { S.invites = v; if (shown) render(); },
      fields: function (v) { v.sort(function (a, b) { return (a.order || 0) - (b.order || 0); }); S.fields = v; S.ready.fields = 1; changed(); },
      members: function (v) {
        S.members = v; S.ready.members = 1;
        var m = v.filter(function (x) { return x.uid === S.me.uid; })[0];
        if (m) { S.me.role = m.role || S.me.role; S.me.dept = m.dept || ''; S.me.name = m.name || S.me.name; if (!prefsLoaded && m.prefs && Object.keys(m.prefs).length) { A.savePrefs(m.prefs, true); prefsLoaded = true; } }
        changed();
      },
      error: function (e) { toast('Erro ao carregar dados: ' + (e.message || e), 'bad'); }
    });
    started = true;
  }
  function teardown() { if (unsub) { unsub(); unsub = null; } started = false; S.me = null; S.wid = null; S.tasks = []; S.rawTasks = []; S.fields = []; S.members = []; S.teams = []; S.people = []; S.departments = []; S.comments = []; S.invites = []; S.ws = {}; S.ready = {}; }

  var shown = false;
  function changed() {
    S.tasks = (S.rawTasks || []).filter(A.canSee);
    if (!(S.ready.ws && S.ready.tasks && S.ready.fields && S.ready.members && S.ready.teams && S.ready.people)) return;
    if (!shown) {
      shown = true; $('#boot').hidden = true; $('#auth').hidden = true; $('#app').hidden = false;
      seedDefaults(); route(true); checkAlerts(true); return;
    }
    seedDefaults(); render(); checkAlerts(); refreshDetail();
  }

  A.onPrefsSaved = function () {
    clearTimeout(saveT);
    saveT = setTimeout(function () { if (S.wid && S.me) DB.saveMember(S.wid, S.me.uid, { prefs: A.prefs }).catch(function () { }); }, 900);
  };

  /* ================= Login ================= */
  function showAuth(msg) {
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
    if (mode === 'up') p = DB.signUp({ company: v('a-company'), name: v('a-name'), email: email, pw: pw });
    else if (mode === 'reset') p = Promise.resolve().then(function () { return DB.reset(email); }).then(function () { err.style.color = 'var(--ok)'; err.textContent = 'Pronto! Veja seu e-mail para redefinir a senha.'; });
    else p = DB.signIn(email, pw);
    Promise.resolve(p).then(function (r) { if (r === 'confirm') { err.style.color = 'var(--ok)'; err.textContent = 'Conta criada! Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, volte aqui e entre.'; } }).catch(function (e) { err.style.color = ''; err.textContent = (e && e.message) || 'Não foi possível entrar.'; })
      .then(function () { var b = $('#auth-form button[type=submit]'); if (b) { b.disabled = false; b.textContent = old; } });
  }

  /* ================= Render ================= */
  function now() { return Date.now(); }
  function renderChrome() {
    var c = A.chromeHtml(), al = A.alerts(now());
    $('#tabs').innerHTML = c.tabs; $('#bottom').innerHTML = c.bottom; $('#brand').innerHTML = c.brand;
    var nLate = al.late.length, nSoon = al.soon.length, n = nLate + nSoon + A.pending().length;
    $('#bell-btn').innerHTML = ic('bell') + (n ? '<span class="badge' + (nLate ? '' : ' soft') + '">' + (n > 99 ? '99+' : n) + '</span>' : '');
    $('#bell-btn').setAttribute('aria-label', 'Notificações' + (n ? ' (' + n + ' pendentes)' : ''));
    $('#theme-btn').innerHTML = ic(A.isDark() ? 'sun' : 'moon');
    $('#me-btn').textContent = (S.me.name || '?').charAt(0).toUpperCase();
    document.title = (S.ws.name || A.appName) + ' · ' + A.appName;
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
      var od = openDetails(); $('#t-list').innerHTML = A.tasksListHtml(t); reopenDetails(od); return;
    }
    var od2 = openDetails();
    if (S.view === 'tarefas') main.innerHTML = A.tasksHtml(t);
    else if (S.view === 'dashboard') main.innerHTML = A.dashHtml(t);
    else if (S.view === 'relatorios') main.innerHTML = A.reportHtml(t);
    else if (S.view === 'equipes') main.innerHTML = A.isGestor() ? A.teamsHtml() : '<div class="empty"><h3>Só o gestor edita equipes e pessoas</h3></div>';
    else if (S.view === 'campos') main.innerHTML = A.isGestor() ? A.fieldsHtml() : '<div class="empty"><h3>Só o gestor edita os campos</h3></div>';
    else main.innerHTML = A.settingsHtml();
    reopenDetails(od2);
    if (fid && $('#' + fid) && ae.tagName !== 'BODY') { var n = $('#' + fid); n.focus(); try { if (ss != null) n.setSelectionRange(ss, ss); } catch (e) { } }
    var li = $('#install-btn2'); if (li) li.hidden = !S.installEvt;
  }
  function route(full) {
    var h = (location.hash || '').slice(1), ok = A.navItems().map(function (n) { return n[0]; });
    if (ok.indexOf(h) < 0) h = ok.indexOf(A.prefs.startView) >= 0 ? A.prefs.startView : 'tarefas';
    S.view = h; S.confirmDel = null; render(true); if (full !== 'keep') window.scrollTo(0, 0);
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
    if (tick % 30 === 0 && !$('#modal-root').firstChild && (S.view === 'tarefas' || S.view === 'dashboard')) render();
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
    list.forEach(function (r) { if (r.id === selected) found = true; h += '<option value="' + esc(r.id) + '"' + (r.id === selected ? ' selected' : '') + '>' + esc(r.name) + (r.login ? '' : ' (sem login)') + '</option>'; });
    if (selected && !found && fallbackName && !tm) h += '<option value="' + esc(selected) + '" selected>' + esc(fallbackName) + '</option>';
    return h;
  }
  function personForm(p) {
    modal('<h2>' + (p ? 'Editar pessoa' : 'Nova pessoa') + '</h2><p class="sub">Pessoa sem login: aparece na lista de responsáveis, mas não acessa o sistema. Para quem precisa entrar, use Configurações &gt; Usuários.</p><form id="person-form" data-id="' + (p ? esc(p.id) : '') + '" novalidate style="margin-top:10px"><div class="grid2">' +
      '<div class="fld span2"><label class="lab" for="pp-name">Nome <span class="req">*</span></label><input type="text" id="pp-name" maxlength="60" value="' + esc(p ? p.name : '') + '"></div>' +
      '<div class="fld"><label class="lab" for="pp-job">Função (opcional)</label><input type="text" id="pp-job" maxlength="50" placeholder="Ex.: Técnico de campo" value="' + esc(p ? p.job || '' : '') + '"></div>' +
      '<div class="fld"><label class="lab" for="pp-phone">Telefone (opcional)</label><input type="text" id="pp-phone" maxlength="30" inputmode="tel" value="' + esc(p ? p.phone || '' : '') + '"></div>' + (S.departments.length ? '<div class="fld span2"><label class="lab" for="pp-dept">Departamento</label><select id="pp-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === (p && p.deptId) ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '') + '</div>' +
      '<p class="err" id="pp-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form>', 'sm');
  }
  function teamForm(tm) {
    var ids = tm ? tm.memberIds || [] : [], R = A.roster();
    modal('<h2>' + (tm ? 'Editar equipe' : 'Nova equipe') + '</h2><form id="team-form" data-id="' + (tm ? esc(tm.id) : '') + '" novalidate style="margin-top:10px">' +
      '<div class="fld"><label class="lab" for="tm-name">Nome da equipe <span class="req">*</span></label><input type="text" id="tm-name" maxlength="60" placeholder="Ex.: Equipe Instalação" value="' + esc(tm ? tm.name : '') + '"></div>' + (S.departments.length ? '<div class="fld span2"><label class="lab" for="tm-dept">Departamento</label><select id="tm-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === (tm && tm.deptId) ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '') + 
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
  function taskForm(t, mode) {
    var edit = mode === 'edit', title = edit ? 'Editar tarefa' : mode === 'dup' ? 'Duplicar tarefa' : 'Nova tarefa';
    var date = edit || mode === 'dup' && false ? t.date : (t && mode === 'dup' ? A.today() : A.today());
    var owner = t ? t.assignedTo : S.me.uid, teamId = t ? t.teamId || '' : '';
    var h = '<h2>' + title + '</h2><form id="task-form" data-mode="' + mode + '" data-id="' + (edit ? esc(t.id) : '') + '" data-orig="' + (edit ? esc([t.date, t.dateEnd || t.date, t.pStart || '', t.pEnd || ''].join('|')) : '') + '" novalidate style="margin-top:10px"><div class="grid2">';
    h += '<div class="fld span2">' + lab('tf-title', 'O quê (título da tarefa)', 'Diga de forma curta o que será feito. Ex.: “Instalação de fibra – Rua das Flores, 120”.', true) + '<input type="text" id="tf-title" maxlength="140" value="' + esc(t ? t.title : '') + '"></div>';
    h += '<div class="fld span2">' + lab('tf-why', 'Por quê (objetivo)', 'A razão da tarefa: o problema que resolve ou o resultado esperado. Aparece nos cartões e nos relatórios.') + '<textarea id="tf-why" rows="2">' + esc(t ? t.why || '' : '') + '</textarea></div>';
    h += '<div class="fld span2">' + lab('tf-how', 'Como (método / passos)', 'Como a tarefa será feita: ferramentas, etapas ou combinados. Ajuda quem for continuar depois.') + '<textarea id="tf-how" rows="2">' + esc(t ? t.how || '' : '') + '</textarea></div>';
    h += '<div class="fld">' + lab('tf-team', 'Equipe', 'Time responsável pela tarefa. Ao escolher uma equipe, a lista de responsáveis mostra só os membros dela. Cadastre equipes na aba Equipes.') + '<select id="tf-team"><option value="">— Sem equipe —</option>' + S.teams.filter(function (x) { return A.isGestor() || x.id === teamId || (A.isSup() && A.myDept() && x.deptId === A.myDept()) || (x.memberIds || []).indexOf(S.me.uid) >= 0; }).sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); }).map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === teamId ? ' selected' : '') + '>' + esc(x.name) + '</option>'; }).join('') + (t && teamId && !byTeam(teamId) ? '<option value="' + esc(teamId) + '" selected>' + esc(t.teamName) + '</option>' : '') + '</select></div>';
    if (A.isGestor() && S.departments.length) {
      var dsel = t ? t.deptId || '' : '';
      h += '<div class="fld span2">' + lab('tf-dept', 'Departamento', 'Setor ao qual a tarefa pertence. Quem é supervisor desse departamento acompanha a tarefa. Pode ficar vazio.') + '<select id="tf-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === dsel ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>';
    }
    h += '<div class="fld">' + lab('tf-owner', 'Responsável', 'Pessoa que vai executar. Pode ser alguém com login ou uma pessoa cadastrada sem login (aba Equipes).') + '<select id="tf-owner">' + ownerOptions(teamId, owner, t && t.assignedName) + '</select></div>';
    h += '<div class="fld">' + lab('tf-date', 'Data de início', 'Dia em que a atividade começa. Os relatórios usam esta data para agrupar por dia e mês.', true) + '<input type="date" id="tf-date" value="' + date + '"></div>';
    h += '<div class="fld">' + lab('tf-ps', 'Início previsto', 'Horário em que deveria começar. Se passar disso sem iniciar, a tarefa aparece como “início atrasado”.') + '<input type="time" id="tf-ps" value="' + esc(t ? t.pStart || '' : '') + '"></div>';
    var dEnd = t && edit && t.dateEnd ? t.dateEnd : date;
    h += '<div class="fld">' + lab('tf-de', 'Data do prazo', 'Dia em que a tarefa precisa estar pronta. Se a tarefa termina no mesmo dia em que começa, deixe igual à data de início. Se não colocar horário, o prazo vai até o fim desse dia.') + '<input type="date" id="tf-de" value="' + dEnd + '" min="' + date + '" data-auto="' + (dEnd === date ? '1' : '0') + '"></div>';
    h += '<div class="fld">' + lab('tf-pe', 'Término previsto (hora)', 'Horário limite no dia do prazo. Depois dele, a tarefa entra em “fora do prazo” e avisa no sino.') + '<input type="time" id="tf-pe" value="' + esc(t ? t.pEnd || '' : '') + '"></div>';
    if (edit && !A.canManage(t) && A.rules().dateJustify) h += '<div class="fld span2" id="tf-just-row" hidden><label class="lab" for="tf-just">Justificativa da mudança de prazo <span class="req">*</span></label><input type="text" id="tf-just" maxlength="140" placeholder="Por que o prazo mudou?"></div>';
    S.fields.forEach(function (f) { h += cfInput(f, t).replace('<div class="fld">', '<div class="fld' + (f.type === 'text' ? ' span2' : '') + '">'); });
    h += '</div><p class="err" id="tf-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">' + (edit ? 'Salvar' : 'Criar tarefa') + '</button></div></form>';
    modal(h);
  }
  function submitTask(form) {
    var err = $('#tf-err'), mode = form.getAttribute('data-mode'), id = form.getAttribute('data-id');
    var title = $('#tf-title').value.trim(), date = $('#tf-date').value, ps = $('#tf-ps').value, pe = $('#tf-pe').value, de = $('#tf-de').value || date;
    if (!title) { err.textContent = 'Dê um título para a tarefa.'; $('#tf-title').focus(); return; }
    if (!date) { err.textContent = 'Escolha a data.'; return; }
    if (de < date) { err.textContent = 'A data do prazo não pode ser antes da data de início.'; $('#tf-de').focus(); return; }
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
    var ownerId = $('#tf-owner').value, om = A.roster().filter(function (r) { return r.id === ownerId; })[0], teamId = $('#tf-team').value, tm = byTeam(teamId);
    var oldT = id ? byId(id) : null;
    if (oldT && !A.canManage(oldT) && A.rules().dateJustify && form.getAttribute('data-orig') !== [date, de, ps, pe].join('|') && !($('#tf-just') && $('#tf-just').value.trim())) {
      $('#tf-just-row').hidden = false; err.textContent = 'Explique por que o prazo mudou.'; $('#tf-just').focus(); return;
    }
    var deptId = $('#tf-dept') ? $('#tf-dept').value : A.isSup() ? A.myDept() : oldT ? oldT.deptId || '' : A.myDept();
    var base = { title: title, why: $('#tf-why').value.trim(), how: $('#tf-how').value.trim(), assignedTo: ownerId, assignedName: om ? om.name : (oldT && oldT.assignedTo === ownerId ? oldT.assignedName : ''), teamId: teamId, teamName: tm ? tm.name : (oldT && oldT.teamId === teamId ? oldT.teamName || '' : ''), deptId: deptId, deptName: A.deptName(deptId) || (oldT && oldT.deptId === deptId ? oldT.deptName || '' : ''), date: date, dateEnd: de === date ? '' : de, pStart: ps, pEnd: pe, cf: cf };
    function acceptFor(prevOwner) { return ownerId && ownerId !== S.me.uid && A.rules().requireAccept ? (prevOwner === ownerId && oldT && oldT.accept ? oldT.accept : 'pending') : ''; }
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
      A.logT(t, 'editou a tarefa', ch.join('; ')); saveTask(t); toast('Tarefa atualizada');
    } else {
      var nt = Object.assign({ id: A.newId(), status: 'todo', segs: [], doneAt: null, result: '', createdAt: now(), createdBy: S.me.uid, accept: acceptFor(''), log: [], checklist: [] }, base);
      A.logT(nt, 'criou a tarefa', base.assignedName ? 'responsável: ' + base.assignedName : ''); saveTask(nt); toast('Tarefa criada');
    }
    closeModal();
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
    saveField(f); closeModal(); toast('Campo salvo');
  }
  function moveField(id, dir) {
    var i = S.fields.map(function (f) { return f.id; }).indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= S.fields.length) return;
    var a = S.fields[i], b = S.fields[j], t = a.order; a.order = b.order; b.order = t;
    if (a.order === b.order) { a.order = j; b.order = i; }
    saveField(a); saveField(b);
  }

  /* ---------- Usuário ---------- */
  function userForm() {
    var inv = DB.mode === 'supabase';
    modal('<h2>' + (inv ? 'Convidar usuário' : 'Cadastrar usuário') + '</h2><p class="sub">' + (inv ? 'A pessoa abre o site, toca em “Criar conta”, usa este e-mail e escolhe a própria senha. Ela entra na sua empresa automaticamente.' : 'A pessoa entra com este e-mail e senha.') + '</p><form id="user-form" novalidate style="margin-top:10px"><div class="grid2"><div class="fld span2"><label class="lab" for="u-name">Nome</label><input type="text" id="u-name" autocomplete="off"></div>' +
      '<div class="fld span2"><label class="lab" for="u-email">E-mail</label><input type="email" id="u-email" autocomplete="off"></div>' + (inv ? '' : '<div class="fld"><label class="lab" for="u-pw">Senha inicial</label><input type="text" id="u-pw" autocomplete="off" placeholder="Mín. 6 caracteres"></div>') +
      '<div class="fld' + (inv ? ' span2' : '') + '"><label class="lab" for="u-role">Perfil</label><select id="u-role"><option value="tecnico">Funcionário</option><option value="supervisor">Supervisor</option><option value="gestor">Gestor</option></select></div>' + (S.departments.length ? '<div class="fld span2"><label class="lab" for="u-dept">Departamento</label><select id="u-dept"><option value="">— Nenhum —</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (d.id === '' ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select></div>' : '') + '</div><p class="err" id="u-err" role="alert"></p>' +
      '<div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">' + (inv ? 'Convidar' : 'Cadastrar') + '</button></div></form>', 'sm');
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
    }).catch(function () { var g = $('#d-att-grid'); if (g) g.innerHTML = '<p class="sub">Não foi possível carregar as fotos (o banco já foi atualizado com atualizar-banco.sql?).</p>'; });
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
  function lightbox(src) {
    var d = document.createElement('div'); d.id = 'lb'; d.className = 'lightbox'; d.innerHTML = '<button type="button" class="lb-x" aria-label="Fechar">' + ic('x') + '</button><img alt="Foto da tarefa" src="' + src + '">';
    d.addEventListener('click', function () { d.remove(); }); document.body.appendChild(d);
  }

  /* ================= Eventos ================= */
  function logoFromFile(file) {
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
      case 'hint': { var lb = el.closest('label'); var hp = lb && lb.nextElementSibling; if (hp && hp.classList.contains('hint')) hp.hidden = !hp.hidden; break; }
      case 'pw-eye': { var pw = $('#a-pw'); pw.type = pw.type === 'password' ? 'text' : 'password'; break; }
      case 'auth-mode': S.authMode = el.getAttribute('data-m'); showAuth(); break;
      case 'theme': A.savePrefs({ theme: A.isDark() ? 'light' : 'dark' }); render(); break;
      case 'bell': setNotif(!S.notifOpen); break;
      case 'n-tab': S.notifTab = el.getAttribute('data-t'); setNotif(true); break;
      case 'n-perm': askPerm(); break;
      case 'n-open': setNotif(false); S.f.status = 'all'; S.f.period = 'all'; S.f.q = ''; S.focus = id; if (S.view === 'tarefas') render(true); else gotoView('tarefas');
        setTimeout(function () { var c = $('#t-' + id); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60); setTimeout(function () { S.focus = null; render(); }, 3500); break;
      case 'goto-settings': setNotif(false); gotoView('config'); break;
      case 'install': if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; render(); } break;
      case 'logout': DB.signOut(); break;
      case 'new': if (A.canCreate()) taskForm(null, 'new'); break;
      case 'edit': if (t) taskForm(t, 'edit'); break;
      case 'dup': if (t && A.canCreate()) taskForm(t, 'dup'); break;
      case 'start': if (t) doStart(t); break;
      case 'resume': if (t) doResume(t); break;
      case 'pause': if (t) pauseModal(t); break;
      case 'finish': if (t) finishModal(t); break;
      case 'reopen': if (t && A.canManage(t)) { var tt = now(); t.doneAt = null; delete t.approvedBy; t.status = 'paused'; t.segs.push({ k: 'p', s: tt, e: null, r: 'Reaberta' }); A.logT(t, 'reabriu a tarefa'); saveTask(t); } break;
      case 'accept': if (t) { t.accept = 'accepted'; t.refuseReason = ''; A.logT(t, 'aceitou a tarefa'); saveTask(t); toast('Tarefa aceita'); } break;
      case 'refuse': if (t) noteModal('refuse', t); break;
      case 'return': if (t) noteModal('return', t); break;
      case 'approve': if (t && A.canManage(t)) { t.status = 'done'; t.approvedBy = S.me.name; delete t.returned; A.logT(t, 'aprovou a tarefa'); saveTask(t); toast('Tarefa aprovada'); } break;
      case 'detail': if (t) openDetail(t); break;
      case 'ck-del': { var dt = byId(S.detail); if (dt) { dt.checklist = (dt.checklist || []).filter(function (x) { return x.id !== el.getAttribute('data-i'); }); saveTask(dt); } break; }
      case 'cm-del': DB.remove(S.wid, 'comments', id).catch(fail); break;
      case 'att-open': { var ob = $('#d-att-grid'); el.classList.add('busy'); Promise.resolve(DB.getAtt(S.wid, id)).then(function (src) { el.classList.remove('busy'); if (src) lightbox(src); }).catch(fail); break; }
      case 'att-del': { var at = byId(S.detail); Promise.resolve(DB.delAtt(S.wid, id)).then(function () { if (at) loadAtt(at); toast('Foto apagada'); }).catch(fail); break; }
      case 'dp-edit': { var dd = S.departments.filter(function (x) { return x.id === id; })[0]; if (dd) modal('<h2>Renomear departamento</h2><form id="dept-form" data-id="' + esc(dd.id) + '" novalidate style="margin-top:10px"><div class="fld"><label class="lab" for="dp-name">Nome</label><input type="text" id="dp-name" maxlength="50" value="' + esc(dd.name) + '"></div><p class="err" id="dp-err" role="alert"></p><div class="foot"><button type="button" class="btn" data-act="m-close">Cancelar</button><button class="btn primary" type="submit">Salvar</button></div></form>', 'sm'); break; }
      case 'dp-del': S.confirmDel = 'd' + id; render(); break;
      case 'dp-del-yes': S.confirmDel = null; DB.remove(S.wid, 'departments', id).then(function () { toast('Departamento excluído (as tarefas mantêm o nome)'); }).catch(fail); break;
      case 'pr-del': { var rl = A.pauseReasons().slice(); rl.splice(+el.getAttribute('data-j'), 1); DB.saveWs(S.wid, { pauseReasons: rl }).catch(fail); break; }
      case 'pr-reset': DB.saveWs(S.wid, { pauseReasons: null }).then(function () { toast('Lista padrão restaurada'); }).catch(fail); break;
      case 'del': S.confirmDel = id; render(); break;
      case 'del-no': S.confirmDel = null; render(); break;
      case 'del-yes': S.confirmDel = null; DB.remove(S.wid, 'tasks', id).then(function () { toast('Tarefa excluída'); }).catch(fail); break;
      case 't-status': S.f.status = el.getAttribute('data-s'); render(); break;
      case 't-per': S.f.period = el.getAttribute('data-p'); render(true); break;
      case 'd-per': S.dash.period = el.getAttribute('data-p'); render(true); break;
      case 'xlsx': toast('Arquivo gerado: ' + A.exportXlsx(A.repTasks(), S.fields, S.rep.group, S.ws.name)); break;
      case 'xlsx-all': toast('Arquivo gerado: ' + A.exportXlsx(S.tasks, S.fields, 'owner', S.ws.name)); break;
      case 'csv': A.exportCsv(A.repTasks(), S.fields); break;
      case 'seed': seedExamples(); break;
      case 'pref': A.savePrefs((function () { var o = {}; o[el.getAttribute('data-k')] = el.getAttribute('data-v'); return o; })()); render(); break;
      case 'ws-save': DB.saveWs(S.wid, { name: ($('#ws-name').value || '').trim() || S.ws.name }).then(function () { toast('Nome salvo'); }).catch(fail); break;
      case 'ws-logo-del': DB.saveWs(S.wid, { logo: '' }).catch(fail); break;
      case 'p-new': personForm(null); break;
      case 'p-edit': personForm(byPerson(id)); break;
      case 'p-del': S.confirmDel = 'p' + id; render(); break;
      case 'p-del-yes': S.confirmDel = null; S.teams.forEach(function (x) { if ((x.memberIds || []).indexOf(id) >= 0) { x.memberIds = x.memberIds.filter(function (m) { return m !== id; }); DB.save(S.wid, 'teams', x).catch(fail); } }); DB.remove(S.wid, 'people', id).then(function () { toast('Pessoa removida (as tarefas dela mantêm o nome)'); }).catch(fail); break;
      case 'tm-new': teamForm(null); break;
      case 'tm-edit': teamForm(byTeam(id)); break;
      case 'tm-del': S.confirmDel = 'm' + id; render(); break;
      case 'tm-del-yes': S.confirmDel = null; DB.remove(S.wid, 'teams', id).then(function () { toast('Equipe excluída (as tarefas mantêm o nome)'); }).catch(fail); break;
      case 'f-new': fieldForm(null); break;
      case 'f-edit': fieldForm(fById(id)); break;
      case 'f-up': moveField(id, -1); break;
      case 'f-down': moveField(id, 1); break;
      case 'f-del': S.confirmDel = 'f' + id; render(); break;
      case 'f-del-yes': S.confirmDel = null; DB.remove(S.wid, 'fields', id).then(function () { toast('Campo excluído (os valores antigos continuam nas tarefas, ocultos)'); }).catch(fail); break;
      case 'f-optdel': { var f = fById(id); if (f) { f.options.splice(+el.getAttribute('data-j'), 1); saveField(f); } break; }
      case 'u-new': userForm(); break;
      case 'u-del': S.confirmDel = 'u' + id; render(); break;
      case 'inv-del': S.confirmDel = 'i' + id; render(); break;
      case 'inv-del-yes': S.confirmDel = null; DB.removeInvite(S.wid, id).then(function () { toast('Convite cancelado'); }).catch(fail); break;
      case 'u-del-yes': S.confirmDel = null; DB.removeMember(S.wid, id).then(function () { toast('Usuário removido'); }).catch(fail); break;
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target; e.preventDefault();
    var id = f.id || f.getAttribute('data-form');
    if (id === 'auth-form') onAuthSubmit();
    else if (id === 'task-form') submitTask(f);
    else if (id === 'field-form') submitField(f);
    else if (id === 'person-form') {
      var pid = f.getAttribute('data-id'), pn = $('#pp-name').value.trim(), pe2 = $('#pp-err');
      if (!pn) { pe2.textContent = 'Informe o nome.'; return; }
      if (A.roster().some(function (r) { return r.id !== pid && r.name.toLowerCase() === pn.toLowerCase(); })) { pe2.textContent = 'Já existe alguém com esse nome.'; return; }
      var pp = pid ? byPerson(pid) : { id: A.newId() };
      Object.assign(pp, { name: pn, job: $('#pp-job').value.trim(), phone: $('#pp-phone').value.trim(), deptId: $('#pp-dept') ? $('#pp-dept').value : (pp.deptId || '') });
      DB.save(S.wid, 'people', pp).then(function () { if (pid) renameInTasks('person', pid, pn); toast('Pessoa salva'); }).catch(fail); closeModal();
    } else if (id === 'team-form') {
      var tid = f.getAttribute('data-id'), tn = $('#tm-name').value.trim(), te = $('#tm-err');
      if (!tn) { te.textContent = 'Dê um nome à equipe.'; return; }
      if (S.teams.some(function (x) { return x.id !== tid && x.name.toLowerCase() === tn.toLowerCase(); })) { te.textContent = 'Já existe uma equipe com esse nome.'; return; }
      var tt = tid ? byTeam(tid) : { id: A.newId() };
      tt.name = tn; tt.deptId = $('#tm-dept') ? $('#tm-dept').value : (tt.deptId || ''); tt.memberIds = A.$$('[data-member]:checked').map(function (c) { return c.getAttribute('data-member'); });
      DB.save(S.wid, 'teams', tt).then(function () { if (tid) renameInTasks('team', tid, tn); toast('Equipe salva'); }).catch(fail); closeModal();
    }
    else if (id === 'dp-add') {
      var di = f.querySelector('input'), dv = di.value.trim();
      if (dv && !S.departments.some(function (x) { return x.name.toLowerCase() === dv.toLowerCase(); })) DB.save(S.wid, 'departments', { id: A.newId(), name: dv }).then(function () { toast('Departamento criado'); }).catch(fail);
      else if (dv) toast('Já existe esse departamento.', 'warn');
      di.value = '';
    } else if (id === 'dept-form') {
      var did = f.getAttribute('data-id'), dn = $('#dp-name').value.trim(), dd2 = S.departments.filter(function (x) { return x.id === did; })[0];
      if (!dn) { $('#dp-err').textContent = 'Informe o nome.'; return; }
      if (S.departments.some(function (x) { return x.id !== did && x.name.toLowerCase() === dn.toLowerCase(); })) { $('#dp-err').textContent = 'Já existe esse departamento.'; return; }
      if (dd2) { dd2.name = dn; DB.save(S.wid, 'departments', dd2).then(function () { renameInTasks('dept', did, dn); toast('Departamento salvo'); }).catch(fail); } closeModal();
    } else if (id === 'ck-add') {
      var ci = f.querySelector('input'), cv = ci.value.trim(), ct = byId(f.getAttribute('data-id'));
      if (cv && ct) { ct.checklist = (ct.checklist || []).concat([{ id: A.newId(), text: cv, done: false }]); saveTask(ct); }
      ci.value = '';
    } else if (id === 'cm-add') {
      var cta = f.querySelector('textarea'), cx = cta.value.trim(), cid = f.getAttribute('data-id');
      if (cx) { DB.save(S.wid, 'comments', { id: A.newId(), taskId: cid, uid: S.me.uid, name: S.me.name, text: cx, at: now() }).catch(fail); cta.value = ''; }
    } else if (id === 'refuse-form' || id === 'return-form') {
      var rt = byId(f.getAttribute('data-id')), nx = ($('#nt-text').value || '').trim();
      if (!rt) return closeModal();
      if (!nx) { $('#nt-err').textContent = id === 'return-form' ? 'Diga o que precisa ser ajustado.' : 'Informe o motivo da recusa.'; return; }
      if (id === 'refuse-form') { rt.accept = 'refused'; rt.refuseReason = nx; A.logT(rt, 'recusou a tarefa', nx); toast('Tarefa recusada'); }
      else { var tr = now(); rt.status = 'paused'; rt.doneAt = null; rt.segs.push({ k: 'p', s: tr, e: null, r: 'Devolvida para ajuste', n: nx }); rt.returned = { by: S.me.name, note: nx, at: tr }; A.logT(rt, 'devolveu para ajuste', nx); toast('Tarefa devolvida'); }
      saveTask(rt); closeModal();
    } else if (id === 'pause-form') {
      var t = byId(f.getAttribute('data-id')); if (!t) return closeModal();
      var rs = $('#p-reason').value, why = (rs === '__other' ? $('#p-other').value : rs || '').trim(), note = ($('#p-note').value || '').trim();
      if (!why) { $('#p-err').textContent = 'Informe o motivo da pausa.'; $('#p-other').hidden = false; $('#p-other').focus(); return; }
      var tt = now(); closeSeg(t, tt); var sg = { k: 'p', s: tt, e: null, r: why }; if (note) sg.n = note; t.segs.push(sg); t.status = 'paused'; A.logT(t, 'pausou', why + (note ? ' — ' + note : '')); saveTask(t); closeModal(); toast('Tarefa pausada');
    } else if (id === 'finish-form') {
      var t2 = byId(f.getAttribute('data-id')); if (!t2) return closeModal();
      var t3 = now(), rv2 = A.needsReview(t2); closeSeg(t2, t3); t2.status = rv2 ? 'review' : 'done'; t2.doneAt = t3; t2.result = ($('#f-result').value || '').trim(); delete t2.returned; A.logT(t2, rv2 ? 'enviou para conferência' : 'concluiu a tarefa', t2.result); saveTask(t2); closeModal();
      if (rv2) { toast('Enviada para conferência'); return; }
      var d = A.dl(t2, t3); toast(d.k === 'done-late' ? 'Concluída — ' + d.label : 'Tarefa concluída 🎉', d.k === 'done-late' ? 'warn' : '');
    } else if (id === 'recovery-form') {
      DB.updatePassword($('#rc-pw').value).then(function () { closeModal(); toast('Senha atualizada'); }).catch(function (x) { $('#rc-err').textContent = x.message; });
    } else if (id === 'user-form') {
      var err = $('#u-err'); err.textContent = '';
      DB.addMember(S.wid, { name: $('#u-name').value, email: $('#u-email').value, pw: $('#u-pw') ? $('#u-pw').value : '', role: $('#u-role').value, dept: $('#u-dept') ? $('#u-dept').value : '' })
        .then(function () { closeModal(); toast(DB.mode === 'supabase' ? 'Convite criado. Avise a pessoa para criar a conta com esse e-mail.' : 'Usuário cadastrado. Passe o e-mail e a senha para a pessoa.'); }).catch(function (x) { err.textContent = x.message; });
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

  document.addEventListener('change', function (e) {
    var el = e.target;
    if (el.hasAttribute('data-cf') && el.tagName === 'SELECT') { var ni = $('[data-cfnew="' + el.getAttribute('data-cf') + '"]'); if (ni) { ni.hidden = el.value !== '__new'; if (!ni.hidden) ni.focus(); } }
    if (el.id === 'tf-date') { var de2 = $('#tf-de'); if (de2) { de2.min = el.value; if (de2.getAttribute('data-auto') === '1' || de2.value < el.value) { de2.value = el.value; de2.setAttribute('data-auto', '1'); } } }
    if (el.id === 'tf-de') el.setAttribute('data-auto', el.value === ($('#tf-date') || {}).value ? '1' : '0');
    if (el.id === 'p-reason') { var po = $('#p-other'); po.hidden = el.value !== '__other'; if (!po.hidden) po.focus(); }
    if (el.id === 'tf-team') { var os = $('#tf-owner'), cur = os.value; os.innerHTML = ownerOptions(el.value, cur, ''); var tmx = byTeam(el.value), dsx = $('#tf-dept'); if (tmx && tmx.deptId && dsx && !dsx.value) dsx.value = tmx.deptId; }
    if (el.id === 'tf-owner') { var ox = A.roster().filter(function (r) { return r.id === el.value; })[0], dsy = $('#tf-dept'); if (ox && ox.dept && dsy && !dsy.value) dsy.value = ox.dept; }
    if (['tf-date', 'tf-de', 'tf-ps', 'tf-pe'].indexOf(el.id) >= 0) { var jr = $('#tf-just-row'), fm = $('#task-form'); if (jr && fm) jr.hidden = fm.getAttribute('data-orig') === [$('#tf-date').value, $('#tf-de').value || $('#tf-date').value, $('#tf-ps').value, $('#tf-pe').value].join('|'); }
    if (el.hasAttribute('data-ck')) { var kt = byId(S.detail); if (kt) { var ki = (kt.checklist || []).filter(function (x) { return x.id === el.getAttribute('data-ck'); })[0]; if (ki) { ki.done = el.checked; saveTask(kt); } } }
    if (el.id === 'att-file' && el.files.length) { var at2 = byId(S.detail); if (at2) addPhotos(at2, el.files); el.value = ''; }
    if (el.hasAttribute('data-rule')) { var ru = {}; ru[el.getAttribute('data-rule')] = el.checked; DB.saveWs(S.wid, { rules: Object.assign({}, A.rules(), ru) }).then(function () { toast('Regra atualizada'); }).catch(fail); }
    if (el.hasAttribute('data-udept')) {
      var um = S.members.filter(function (x) { return x.uid === el.getAttribute('data-udept'); })[0];
      if (um) DB.setRole(S.wid, um.uid, um.role, el.value).then(function () { toast('Departamento atualizado'); }).catch(fail);
    }
    if (el.id === 'ff-type') $('#ff-opts-row').hidden = el.value !== 'list';
    if (el.id === 'ws-logo' && el.files[0]) logoFromFile(el.files[0]);
    if (el.id === 'r-from') { S.rep.from = el.value; render(true); }
    if (el.id === 'r-to') { S.rep.to = el.value; render(true); }
    if (el.id === 'r-group') { S.rep.group = el.value; render(true); }
    if (el.id === 'd-group') { S.dash.group = el.value; render(true); }
    if (el.hasAttribute('data-pref')) {
      var k = el.getAttribute('data-pref'), v = el.type === 'checkbox' ? el.checked : el.type === 'color' ? el.value : (k === 'warnMin' ? parseInt(el.value, 10) : el.value), o = {}; o[k] = v;
      A.savePrefs(o); render(); if (k === 'warnMin') checkAlerts();
    }
    if (el.hasAttribute('data-role')) {
      var uid = el.getAttribute('data-role'), um2 = S.members.filter(function (x) { return x.uid === uid; })[0]; DB.setRole(S.wid, uid, el.value, um2 ? um2.dept || '' : '').then(function () { toast(el.value === 'supervisor' && !(um2 && um2.dept) ? 'Perfil atualizado. Escolha também o departamento do supervisor.' : 'Perfil atualizado'); }).catch(fail);
    }
  });
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.closest && el.closest('#modal-root') && !el.closest('.modal.detail')) S.mDirty = true;
    if (el.id === 't-q') { S.f.q = el.value; render(); }
    if (el.type === 'color' && el.hasAttribute('data-pref')) { var o = {}; o[el.getAttribute('data-pref')] = el.value; A.savePrefs(o); renderChrome(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if ($('#lb')) $('#lb').remove(); else if ($('#modal-root').firstChild) askClose(); else if (S.notifOpen) setNotif(false); }
  });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); S.installEvt = e; if (S.me) render(); });
  window.addEventListener('appinstalled', function () { S.installEvt = null; if (S.me) render(); });

  /* ================= Início ================= */
  A.applyTheme();
  DB.init().then(function () {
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
          start(user, p);
        }).catch(function (e) { fail(e); showAuth(); });
      })();
    });
  }).catch(function (e) { $('#boot').hidden = true; showAuth((e && e.message) || 'Erro ao iniciar.'); });
})();
