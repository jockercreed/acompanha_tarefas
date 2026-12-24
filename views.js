/* Telas (apenas montagem de HTML a partir do estado S). Ações e eventos ficam em main.js */
(function () {
  'use strict';
  var A = window.A, esc = A.esc, ic = A.ic;

  var S = A.S = {
    me: null, wid: null, ws: {}, tasks: [], rawTasks: [], fields: [], members: [], teams: [], people: [], departments: [], comments: [], recurring: [], ready: {}, detail: null,
    view: 'tarefas', f: { q: '', status: [], who: [], team: [], dept: [], cf: {}, period: 'month' }, dash: { period: 'week', group: 'owner' },
    rep: { from: '', to: '', group: 'owner', show: 'resumo', f: { status: [], who: [], team: [], dept: [], cf: {} } }, invites: [], focus: null, confirmDel: null, notifTab: 'mine', authMode: 'in', installEvt: null
  };
  A.roster = function () {
    var r = S.members.map(function (m) { return { id: m.uid, name: m.name || m.email, login: true, role: m.role, dept: m.dept || '' }; })
      .concat(S.people.map(function (p) { return { id: p.id, name: p.name, login: false, job: p.job || '', phone: p.phone || '', dept: p.deptId || '' }; }));
    return r.sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); });
  };
  A.teamMembers = function (t) { var ids = t.memberIds || []; return A.roster().filter(function (r) { return ids.indexOf(r.id) >= 0; }); };
  A.isGestor = function () { return !!(S.me && S.me.role === 'gestor'); };
  A.DEFAULT_REASONS = ['Almoço', 'Falta de material', 'Aguardando cliente', 'Deslocamento', 'Problema no equipamento', 'Chuva / clima', 'Outra urgência'];
  A.pauseReasons = function () { return Array.isArray(S.ws.pauseReasons) ? S.ws.pauseReasons : A.DEFAULT_REASONS; };
  A.photoOf = function (uid) { if (S.me && uid === S.me.uid && A.prefs.photo) return A.safeImg(A.prefs.photo); var m = uid && S.members.filter(function (x) { return x.uid === uid; })[0]; return A.safeImg((m && m.prefs && m.prefs.photo) || ''); };
  A.avHtml = function (name, uid, cls) { var ph = A.photoOf(uid); return '<span class="av' + (cls ? ' ' + cls : '') + '">' + (ph ? '<img src="' + esc(A.safeImg(ph)) + '" alt="">' : esc((name || '?').charAt(0).toUpperCase())) + '</span>'; };
  A.roleName = function (r) { return r === 'gestor' ? 'Gestor' : r === 'supervisor' ? 'Supervisor' : 'Funcionário'; };
  A.isSup = function () { return !!(S.me && S.me.role === 'supervisor'); };
  A.myDept = function () { return (S.me && S.me.dept) || ''; };
  A.deptName = function (id) { var d = id && S.departments.filter(function (x) { return x.id === id; })[0]; return d ? d.name : ''; };
  A.deptShare = function (id) { var d = id && S.departments.filter(function (x) { return x.id === id; })[0]; return !!(d && d.share); };
  A.RULES = { requireApproval: true, requireAccept: true, dateJustify: true, empCreate: true, empEdit: true, empDup: true, empDelete: false, empDash: false, empReports: true };
  A.adv = function () { return !(S.ws.rules && S.ws.rules.mode === 'comum'); };
  A.deptsOn = function () { return A.adv() && S.departments.length > 0; };
  A.rules = function () {
    var r = Object.assign({}, A.RULES, S.ws.rules || {});
    if (!A.adv()) { r.requireApproval = false; r.requireAccept = false; r.dateJustify = false; r.empCreate = true; r.empEdit = true; r.empDup = true; r.empDash = true; r.empReports = true; }
    return r;
  };
  A.canSee = function (t) {
    if (A.isGestor() || !S.me) return true;
    if (t.createdBy === S.me.uid || t.assignedTo === S.me.uid) return true;
    if (A.isSup() && A.myDept() && t.deptId === A.myDept()) return true;
    if (t.deptId && t.deptId === A.myDept() && A.deptShare(t.deptId)) return true;
    if (t.assignedTo) return false;
    var tm = t.teamId && S.teams.filter(function (x) { return x.id === t.teamId; })[0];
    return !!(tm && (tm.memberIds || []).indexOf(S.me.uid) >= 0);
  };
  A.canManage = function (t) { return A.isGestor() || !!(A.isSup() && A.myDept() && t.deptId === A.myDept()); };
  A.canEdit = function (t) { return A.canManage(t) || t.createdBy === S.me.uid || t.assignedTo === S.me.uid; };
  A.canEditTask = function (t) { return A.canManage(t) || (A.canEdit(t) && A.rules().empEdit !== false && !t.lockEmp); };
  A.canDup = function (t) { return A.canCreate() && (A.isGestor() || A.isSup() || A.rules().empDup !== false); };
  A.canDelete = function (t) { return A.canManage(t) || (t.createdBy === S.me.uid && !!A.rules().empDelete); };
  A.canCreate = function () { return A.isGestor() || A.isSup() || !!A.rules().empCreate; };
  A.needsReview = function (t) { return !!A.rules().requireApproval && !A.canManage(t); };
  A.logT = function (t, a, d) {
    t.log = (t.log || []).concat([{ at: Date.now(), u: S.me.uid, n: S.me.name, a: a, d: d || '' }]).slice(-150);
    if (A.tnote && !A.noNote && a !== 'criou a tarefa') A.tnote(t, S.me.name + ' ' + a, d ? String(d).slice(0, 120) : '');
  };
  A.pending = function () {
    var r = [];
    S.tasks.forEach(function (t) {
      if (t.status === 'review' && A.canManage(t)) r.push([t, 'Aguardando sua conferência']);
      else if (t.accept === 'pending' && t.assignedTo === S.me.uid && t.status === 'todo') r.push([t, 'Aguardando seu aceite']);
      else if (t.returned && t.status === 'paused' && t.assignedTo === S.me.uid) r.push([t, 'Devolvida: ' + (t.returned.note || 'ajustar')]);
      else if (t.accept === 'refused' && t.status === 'todo' && A.canManage(t)) r.push([t, 'Recusada por ' + (t.assignedName || 'responsável')]);
    });
    return r;
  };

  /* ---------- Login ---------- */
  A.authHtml = function (msg, busy) {
    var up = S.authMode === 'up', reset = S.authMode === 'reset', demo = DB.mode === 'demo';
    var h = '<section class="auth-hero"><div class="brand">' + (function () { var bd = {}; try { bd = JSON.parse(localStorage.getItem('ft_brand') || '{}'); } catch (e) { } return (bd.logo ? '<img src="' + esc(A.safeImg(bd.logo)) + '" alt="">' : '<span class="logo">' + ic('tasks') + '</span>') + '<span class="nm">' + esc(bd.name || A.appName) + '</span>'; })() + '</div>' +
      '<h1>O que está sendo feito, como e por quê.</h1><p>Acompanhe cada tarefa do dia, com responsável, prazo, pausas e tempo real — e receba o resumo em relatórios prontos.</p>' +
      '<ul><li>' + ic('check') + 'Avisos de tarefas fora do prazo</li><li>' + ic('check') + 'Campos personalizados do seu jeito</li><li>' + ic('check') + 'Exporta para Excel quando quiser</li></ul>' +
      /* demonstração animada (desktop): só visual, sem dados reais */
      '<div class="sc" aria-hidden="true"><div class="sc-win"><div class="sc-bar"><i></i><i></i><i></i><span>' + esc(A.appName) + '</span></div><div class="sc-body">' +
      '<div class="sc-card c1"><b>Instalação de fibra · Rua das Flores</b><div class="sc-meta"><span class="sc-chip run">Em andamento</span><span class="sc-t" id="sc-t1">00:12:41</span></div><div class="sc-prog"><u></u></div></div>' +
      '<div class="sc-card c2"><b>Troca de roteador · Marina</b><div class="sc-meta"><span class="sc-chip pause">Pausada · aguardando cliente</span><span class="sc-t">00:48:05</span></div></div>' +
      '<div class="sc-card c3"><b>Vistoria técnica · Carlos</b><div class="sc-meta"><span class="sc-chip ok">Concluída no prazo ✓</span><span class="sc-t">01:30:00</span></div></div>' +
      '<div class="sc-chart"><span style="--h:40%"></span><span style="--h:65%"></span><span style="--h:50%"></span><span style="--h:85%"></span><span style="--h:70%"></span></div>' +
      '</div></div><div class="sc-cap"><span>Crie tarefas em segundos</span><span>Acompanhe tempo e pausas</span><span>Equipe e prazos sob controle</span><span>Relatórios prontos para exportar</span></div></div></section>' +
      '<section class="auth-form"><form class="auth-card" id="auth-form" novalidate>';
    if (up && !S.authType) {
      var ct = function (t, ico, ttl, d) { return '<button type="button" class="type-card" data-act="auth-type" data-t="' + t + '"><span class="tc-i">' + ic(ico) + '</span><span class="tc-t"><b>' + ttl + '</b><small>' + d + '</small></span></button>'; };
      h += '<div><h2>Criar conta</h2><p class="sub">Para que você vai usar o ' + esc(A.appName) + '?</p></div><div class="type-list">' +
        ct('personal', 'check', 'Uso pessoal', 'Suas tarefas do dia a dia, simples e sem burocracia.') +
        ct('company', 'team', 'Para uma empresa', 'Você será o gestor: equipe, departamentos, regras e relatórios.') +
        (DB.mode === 'supabase' ? ct('invited', 'plus', 'Fui convidado', 'Entre na empresa que te convidou usando o e-mail do convite.') : '') +
        '</div><div class="row"><button type="button" class="link" data-act="auth-mode" data-m="in">Já tenho conta</button></div></form></section>';
      return h;
    }
    h += '<div><h2>' + (up ? 'Criar conta' : reset ? 'Recuperar senha' : 'Entrar') + '</h2><p class="sub">' +
      (up ? (S.authType === 'personal' ? 'Conta pessoal: só você usa, sem equipe nem regras de empresa.' : S.authType === 'invited' ? 'Use o mesmo e-mail que recebeu o convite e escolha a sua senha.' : 'Informe o nome da empresa: você será o gestor e cadastra a equipe depois.') : reset ? 'Enviaremos um link para o seu e-mail.' : 'Use seu e-mail e senha para acessar.') + '</p></div>';
    if (demo) h += '<div class="demo-note"><b>Modo demonstração.</b> Os dados ficam só neste navegador.</div>';
    if (up && S.authType === 'company') h += '<div class="fld"><label class="lab" for="a-company">' + (DB.mode === 'supabase' ? 'Nome da empresa <span class="muted" style="font-weight:500">(em branco se foi convidado)</span>' : 'Nome da empresa') + '</label><input type="text" id="a-company" autocomplete="organization" placeholder="Ex.: Fibra Rápida Telecom"></div>';
    if (up) h += '<div class="fld"><label class="lab" for="a-name">Seu nome</label><input type="text" id="a-name" autocomplete="name"></div>';
    h += '<div class="fld"><label class="lab" for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" inputmode="email"></div>';
    if (!reset) h += '<div class="fld"><label class="lab" for="a-pw">Senha</label><div class="pw"><input type="password" id="a-pw" autocomplete="' + (up ? 'new-password' : 'current-password') + '"' + (up ? ' placeholder="Mínimo 6 caracteres"' : '') + '><button type="button" class="icon-btn" data-act="pw-eye" aria-label="Mostrar senha">' + ic('eye') + '</button></div></div>';
    h += '<p class="err" id="a-err" role="alert">' + esc(msg || '') + '</p>';
    h += '<button class="btn primary block" type="submit"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Aguarde…' : up ? 'Criar conta' : reset ? 'Enviar link' : 'Entrar') + '</button>';
    h += '<div class="row" style="justify-content:space-between">';
    if (up) h += '<button type="button" class="link" data-act="auth-type" data-t="">← Voltar</button><button type="button" class="link" data-act="auth-mode" data-m="in">Já tenho conta</button>';
    else if (reset) h += '<button type="button" class="link" data-act="auth-mode" data-m="in">Já tenho conta</button>';
    else h += '<button type="button" class="link" data-act="auth-mode" data-m="up">Criar conta</button><button type="button" class="link" data-act="auth-mode" data-m="reset">Esqueci a senha</button>';
    h += '</div></form></section>';
    return h;
  };

  /* ---------- Cabeçalho / navegação ---------- */
  var NAV = [['hoje', 'Hoje', 'today'], ['tarefas', 'Tarefas', 'tasks'], ['agenda', 'Agenda', 'cal'], ['dashboard', 'Dashboard', 'dash'], ['relatorios', 'Relatórios', 'report'], ['equipes', 'Equipes', 'team'], ['novidades', 'Novidades', 'spark'], ['campos', 'Campos', 'fields'], ['config', 'Ajustes', 'settings']];
  A.canView = function (v) {
    if (v === 'dashboard') return A.isGestor() || A.isSup() || !!A.rules().empDash;
    if (v === 'relatorios') return A.isGestor() || A.isSup() || !!A.rules().empReports;
    if (v === 'campos') return A.isGestor();
    if (v === 'equipes') return A.isGestor() || (A.adv() && A.isSup() && !!A.myDept());
    if (v === 'rotinas') return A.adv() && (A.isGestor() || A.isSup());
    return true;
  };
  /* ---- Atualizações / novidades (histórico de versões, estilo "Atualização disponível") ---- */
  function vcmp(a, b) { var x = String(a).split('.'), y = String(b).split('.'); for (var i = 0; i < 3; i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d; } return 0; }
  A.vcmp = vcmp;
  A.updAvailable = function () { return !!(S.changelog && S.changelog.length && vcmp(S.changelog[0].version, A.VERSION) > 0); };
  A.novDot = function () { var seen = null; try { seen = localStorage.getItem('ft_nov_seen'); if (seen == null) { localStorage.setItem('ft_nov_seen', A.VERSION); seen = A.VERSION; } } catch (e) { seen = A.VERSION; } return A.updAvailable() || vcmp(A.VERSION, seen) > 0; };
  A.updBannerHtml = function () {
    if (!A.updAvailable() || S.updHide === S.changelog[0].version) return '';
    return '<div class="upd-bar" role="status"><span class="upd-ic">' + ic('spark') + '</span><div class="upd-tx"><b>' + (S.changelog[0].titulo ? esc(S.changelog[0].titulo) : 'Nova versão disponível: v' + esc(S.changelog[0].version)) + '</b><span>' + esc(S.changelog[0].resumo || 'Atualize para aproveitar as novidades.') + '</span></div><div class="upd-bt"><button class="btn sm primary" data-act="upd-now">Atualizar agora</button><button class="btn sm" data-act="upd-see">Ver novidades</button><button class="icon-btn" data-act="upd-later" aria-label="Depois">' + ic('x') + '</button></div></div>';
  };
  function novList(arr, ico, title) { return arr && arr.length ? '<div class="nov-sec"><span class="nov-tag ' + ico + '">' + title + '</span><ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' : ''; }
  A.novHtml = function () {
    var cl = S.changelog || [], q = (S.novQ || '').toLowerCase().trim(), avail = A.updAvailable(), h = '';
    h += '<div class="page-h"><div><h1>Atualizações</h1><p>Novidades e melhorias de cada versão.</p></div><input type="search" id="nov-q" placeholder="Buscar por funcionalidades" value="' + esc(S.novQ || '') + '" aria-label="Buscar nas atualizações"></div>';
    h += '<div class="nov-hero' + (avail ? ' up' : '') + '"><span class="nov-ic">' + ic(avail ? 'spark' : 'check') + '</span><div><h2>' + (avail ? 'Atualização disponível' : 'Seu sistema está atualizado') + '</h2><p>Você está na versão <b>v' + esc(A.VERSION) + '</b>.' + (avail ? ' Atualize seu sistema e aproveite todas as novidades que preparamos para você.' : '') + '</p></div>' + (avail ? '<button class="btn primary" data-act="upd-now">Atualizar agora (v' + esc(cl[0].version) + ')</button>' : '<button class="btn" data-act="upd-check">Verificar agora</button>') + '</div>';
    var shown = cl.filter(function (v) { return !q || JSON.stringify(v).toLowerCase().indexOf(q) >= 0; });
    if (!cl.length) return h + '<div class="empty"><h3>Histórico indisponível</h3><p>Não foi possível carregar a lista de versões agora.</p></div>';
    if (!shown.length) return h + '<div class="empty"><h3>Nada encontrado</h3></div>';
    h += '<div class="nov-list">' + shown.map(function (v, i) {
      var latest = cl[0] === v, cur = v.version === A.VERSION, open = (q ? true : i === 0);
      var body = novList(v.novidades, 'nv', 'Novidades') + novList(v.melhorias, 'ml', 'Melhorias') + novList(v.correcoes, 'fx', 'Correções');
      var cnt = (v.novidades || []).length + (v.melhorias || []).length + (v.correcoes || []).length;
      return '<details class="nov-v' + (latest ? ' latest' : '') + '"' + (open ? ' open' : '') + '><summary><span class="nov-vt"><b>' + esc(v.titulo || ('Versão v' + v.version)) + '</b><span class="nov-meta"><span class="chip ver">v' + esc(v.version) + '</span>' + (latest ? '<span class="chip ok">Mais recente</span>' : '') + (cur ? '<span class="chip">Você está aqui</span>' : '') + '<small>' + esc(A.fmtDate(v.date)) + ' · ' + cnt + (cnt === 1 ? ' item' : ' itens') + '</small></span>' + (v.resumo ? '<span class="nov-pv">' + esc(v.resumo) + '</span>' : '') + '</span><span class="set-ch">' + ic('chev') + '</span></summary><div class="nov-b">' + body + '</div></details>';
    }).join('') + '</div>';
    return h;
  };
  A.navItems = function () { return NAV.filter(function (n) { return A.canView(n[0]); }); };
  A.chromeHtml = function () {
    var items = A.navItems(), prim = items.filter(function (n) { return (n[0] !== 'config' && n[0] !== 'novidades'); }).slice(0, 4), rest = items.filter(function (n) { return prim.indexOf(n) < 0; });
    var mobAll = items.filter(function (n) { return (n[0] !== 'config' && n[0] !== 'novidades'); }), mob = (function () { var pk = (A.prefs.navPick || []).map(function (id) { return mobAll.filter(function (n) { return n[0] === id; })[0]; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; }); mobAll.forEach(function (n) { if (pk.length < 3 && pk.indexOf(n) < 0) pk.push(n); }); return pk.slice(0, 3); })(), inRest = rest.some(function (n) { return n[0] === S.view; }), inMob = mob.some(function (n) { return n[0] === S.view; });
    var link = function (n, lab) { return '<a class="tab" href="#' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + ic(n[2]) + lab + '</a>'; };
    return {
      tabs: prim.map(function (n) { return link(n, n[1]); }).join('') + '<button type="button" class="tab more" data-act="menu" aria-haspopup="true" aria-expanded="' + !!S.menuOpen + '"' + (inRest ? ' aria-current="page"' : '') + '>' + ic('menu') + 'Mais' + (A.novDot() ? '<i class="dot"></i>' : '') + ic('chev') + '</button>',
      bottom: mob.map(function (n, i) { return (i === 2 && A.canCreate() ? '<button type="button" class="bplus" data-act="new" aria-label="Nova tarefa">' + ic('plus') + '</button>' : '') + '<a href="#' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + ic(n[2]) + n[1] + '</a>'; }).join('') + '<button type="button" data-act="menu" aria-expanded="' + !!S.menuOpen + '"' + (!inMob ? ' aria-current="page"' : '') + '>' + ic('menu') + 'Menu' + (A.novDot() ? '<i class="dot"></i>' : '') + '</button>',
      brand: (S.ws.logo ? '<img src="' + esc(A.safeImg(S.ws.logo)) + '" alt="">' : '<span class="logo">' + ic('tasks') + '</span>') + '<span class="nm">' + esc(S.ws.name || A.appName) + '</span>'
    };
  };
  /* Gaveta de navegação: dropdown no computador, folha que sobe no celular */
  A.menuHtml = function () {
    if (!S.menuOpen) return '';
    var items = A.navItems(), prim = items.filter(function (n) { return (n[0] !== 'config' && n[0] !== 'novidades'); }).slice(0, A.mobileNav ? 3 : 4);
    var big = window.matchMedia && matchMedia('(max-width: 860px)').matches, list = big ? items : items.filter(function (n) { return (n[0] === 'config' || n[0] === 'novidades') || items.filter(function (m) { return (m[0] !== 'config' && m[0] !== 'novidades'); }).slice(0, 4).indexOf(n) < 0; });
    var h = '<div class="menu-back" data-act="menu-close"></div><div class="menu-panel" role="dialog" aria-label="Menu"><div class="menu-h"><div class="menu-me"><span class="av">' + (A.photoOf(S.me.uid) ? '<img src="' + esc(A.safeImg(A.photoOf(S.me.uid))) + '" alt="">' : esc((S.me.name || '?').charAt(0).toUpperCase())) + '</span><div><b>' + esc(S.me.name || '') + '</b><small>' + esc((S.ws.name || '') + (S.me.role === 'gestor' ? ' · gestor' : S.me.role === 'supervisor' ? ' · supervisor' : '')) + '</small></div></div><button class="icon-btn" data-act="menu-close" aria-label="Recolher menu">' + ic('x') + '</button></div><div class="menu-grid">' +
      list.map(function (n) { return '<a href="#' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + ic(n[2]) + '<span>' + (n[0] === 'config' ? 'Configurações' : n[1]) + '</span>' + (n[0] === 'novidades' && A.novDot() ? '<i class="dot"></i>' : '') + '</a>'; }).join('') + '</div>' +
      '<div class="menu-f">' + (S.installEvt ? '<button class="btn sm" data-act="install">Instalar app</button>' : '') + '<button class="btn sm" data-act="theme">' + ic(A.isDark() ? 'sun' : 'moon') + (A.isDark() ? 'Tema claro' : 'Tema escuro') + '</button><button class="btn sm" data-act="logout">' + ic('logout') + 'Sair</button></div></div>';
    return h;
  };

  /* ---------- Alertas (usado pelo sino e pelos avisos) ---------- */
  A.alerts = function (now) {
    var r = { late: [], soon: [], ok: [], doneLate: [] };
    S.tasks.forEach(function (t) {
      var d = A.dl(t, now);
      if (d.k === 'overdue' || d.k === 'late-start') r.late.push([t, d]);
      else if (d.k === 'soon') r.soon.push([t, d]);
      else if (d.k === 'ok') r.ok.push([t, d]);
      else if (d.k === 'done-late' && t.doneAt && A.dateStr(new Date(t.doneAt)) === A.today()) r.doneLate.push([t, d]);
    });
    r.late.sort(function (a, b) { return (b[1].late || 0) - (a[1].late || 0); });
    r.soon.sort(function (a, b) { return a[1].left - b[1].left; });
    r.ok.sort(function (a, b) { return a[1].left - b[1].left; });
    return r;
  };
  A.ago = function (ts) {
    var m = Math.max(0, Math.round((Date.now() - (ts || 0)) / 60000));
    if (m < 1) return 'agora'; if (m < 60) return 'há ' + m + ' min'; var h = Math.round(m / 60); if (h < 24) return 'há ' + h + ' h'; return 'há ' + Math.round(h / 24) + ' d';
  };
  A.notifHtml = function (now) {
    var al = A.alerts(now), tab = S.notifTab;
    var pend = A.pending().map(function (x) { return [x[0], { cls: 'warn', label: x[1] }]; });
    var lists = { pend: pend, late: al.late.concat(al.doneLate), soon: al.soon, ok: al.ok };
    var un = {}, groups = [];
    (S.notifs || []).slice(0, 60).forEach(function (n) {
      if (n.read) { groups.push({ n: n, c: 1, ids: [n.id], read: true }); return; }
      var g = un[n.taskId]; if (g) { g.c++; g.ids.push(n.id); } else { g = un[n.taskId] = { n: n, c: 1, ids: [n.id] }; groups.push(g); }
    });
    var tabs = [['mine', 'Minhas tarefas', A.unreadN()], ['pend', 'Pendências', pend.length], ['late', 'Fora do prazo', al.late.length + al.doneLate.length], ['soon', 'Vencendo', al.soon.length], ['ok', 'Dentro do prazo', al.ok.length]];
    var h = '<div class="notif" role="dialog" aria-label="Notificações"><div class="notif-h"><h3>Notificações</h3><button class="icon-btn" data-act="bell" aria-label="Fechar">' + ic('x') + '</button></div><div class="notif-tabs">';
    tabs.forEach(function (x) { h += '<button class="chip-btn" data-act="n-tab" data-t="' + x[0] + '" aria-pressed="' + (tab === x[0]) + '">' + x[1] + ' <span class="ct">' + x[2] + '</span></button>'; });
    h += '</div><div class="notif-list">';
    var L = lists[tab] || [];
    if (tab === 'mine') {
      if (!groups.length) h += '<div class="n-empty">Nenhum aviso ainda. Quando algo for atribuído a você ou mudar nas suas tarefas, aparece aqui.</div>';
      groups.slice(0, 40).forEach(function (g) {
        h += '<button class="n-item' + (g.read ? ' read' : ' unread') + '" data-act="n-note" data-id="' + esc(g.n.taskId) + '" data-ids="' + esc(g.ids.join(',')) + '"><b>' + esc(g.n.title || 'Tarefa') + '</b><span class="n-tx">' + esc(g.n.text) + '</span><span class="m">' + esc(A.ago(g.n.at)) + (g.c > 1 ? ' · <span class="pill warn">+' + (g.c - 1) + ' atualizações</span>' : '') + '</span></button>';
      });
    }
    if (tab !== 'mine' && !L.length) h += '<div class="n-empty">' + (tab === 'pend' ? 'Nada esperando por você.' : tab === 'late' ? 'Nenhuma tarefa fora do prazo. 👏' : tab === 'soon' ? 'Nada vencendo nos próximos ' + A.prefs.warnMin + ' min.' : 'Nenhuma tarefa com prazo em andamento.') + '</div>';
    L.forEach(function (x) {
      var t = x[0], d = x[1];
      h += '<button class="n-item" data-act="n-open" data-id="' + esc(t.id) + '"><b>' + esc(t.title) + '</b><span class="pill ' + d.cls + '" style="justify-self:start">' + esc(d.label) + '</span><span class="m">' + esc(t.assignedName || 'Sem responsável') + ' · ' + A.fmtDate(t.date) + (t.pEnd ? ' · até ' + t.pEnd : '') + '</span></button>';
    });
    h += '</div><div class="notif-f">' + (tab === 'mine' ? '<button class="btn sm" data-act="n-readall">Marcar todas como lidas</button><button class="btn sm ghost" data-act="n-clear">Limpar lidas</button>' : '') + '<button class="btn sm" data-act="n-perm">' + ic('bell') + (A.prefs.browserNotify && window.Notification && Notification.permission === 'granted' ? 'Avisos no navegador: ligados' : 'Ativar avisos no navegador') + '</button><button class="btn sm ghost" data-act="goto-settings">Configurar</button></div></div>';
    return h;
  };

  /* ---------- Tarefas ---------- */
  var RANK = { running: 0, paused: 1, review: 2, todo: 3, done: 4 };
  /* ---------- Filtros de múltipla escolha ---------- */
  A.matchF = function (t, F) {
    if (F.who && F.who.length && F.who.indexOf(t.assignedTo || '_none') < 0) return false;
    if (F.team && F.team.length && F.team.indexOf(t.teamId || '_none') < 0) return false;
    if (F.dept && F.dept.length && F.dept.indexOf(t.deptId || '_none') < 0) return false;
    for (var id in (F.cf || {})) { var vs = F.cf[id]; if (!vs || !vs.length) continue; var f = S.fields.filter(function (x) { return x.id === id; })[0]; if (f && vs.indexOf(String(A.cfVal(t, f) || '_none')) < 0) return false; }
    return true;
  };
  A.fCount = function (F) { var n = (F.who || []).length + (F.team || []).length + (F.dept || []).length + (F.status || []).length; for (var k in (F.cf || {})) n += (F.cf[k] || []).length; return n; };
  A.fGroups = function (withStatus) {
    var G = [], gest = A.isGestor(), sup = A.isSup() && A.myDept();
    if (withStatus) G.push({ k: 'status', t: 'Situação', o: [['todo', 'A fazer'], ['running', 'Em andamento'], ['paused', 'Pausadas'], ['review', 'Em conferência'], ['done', 'Concluídas'], ['late', 'Fora do prazo']] });
    if (gest || sup) { var R = A.roster().filter(function (r) { return gest || r.dept === A.myDept() || r.id === S.me.uid; }); if (R.length) G.push({ k: 'who', t: 'Responsável', o: R.map(function (r) { return [r.id, r.name]; }).concat([['_none', 'Sem responsável']]) }); }
    var T = S.teams.filter(function (x) { return gest || !sup || x.deptId === A.myDept(); }); if (T.length) G.push({ k: 'team', t: 'Equipe', o: T.map(function (x) { return [x.id, x.name]; }) });
    if (A.deptsOn() && gest && S.departments.length) G.push({ k: 'dept', t: 'Departamento', o: S.departments.map(function (x) { return [x.id, x.name]; }) });
    S.fields.forEach(function (f) { if (f.type === 'list' && (f.options || []).length) G.push({ k: 'cf:' + f.id, t: f.name, o: f.options.map(function (o) { return [o, o]; }) }); });
    return G;
  };
  A.fSel = function (F, k) { return k.indexOf('cf:') === 0 ? ((F.cf || {})[k.slice(3)] || []) : (F[k] || []); };
  A.fPanel = function (sc, F, withStatus) {
    var G = A.fGroups(withStatus);
    if (!G.length) return '<div class="card"><p class="sub">Ainda não há o que filtrar. Cadastre equipes, pessoas ou campos de lista.</p></div>';
    return '<div class="card fpanel">' + G.map(function (g) {
      var sel = A.fSel(F, g.k);
      return '<div class="fgrp"><div class="fg-t">' + esc(g.t) + (sel.length ? ' <span class="ct">' + sel.length + '</span>' : '') + '</div><div class="fg-o">' + g.o.map(function (o) {
        return '<button type="button" class="chip-btn" data-act="fl-tog" data-sc="' + sc + '" data-k="' + esc(g.k) + '" data-v="' + esc(o[0]) + '" aria-pressed="' + (sel.indexOf(o[0]) >= 0) + '">' + esc(o[1]) + '</button>';
      }).join('') + '</div></div>';
    }).join('') + '<div class="row" style="justify-content:space-between"><button type="button" class="btn sm" data-act="fl-clear" data-sc="' + sc + '">Limpar filtros</button><button type="button" class="btn sm primary" data-act="fl-close" data-sc="' + sc + '">' + ic('x') + 'Fechar</button></div></div>';
  };
  A.fChips = function (sc, F, withStatus) {
    var out = '', G = A.fGroups(withStatus);
    G.forEach(function (g) { A.fSel(F, g.k).forEach(function (v) { var o = g.o.filter(function (x) { return x[0] === v; })[0]; if (o) out += '<button type="button" class="chip-btn on-x" data-act="fl-tog" data-sc="' + sc + '" data-k="' + esc(g.k) + '" data-v="' + esc(v) + '" aria-label="Remover filtro ' + esc(o[1]) + '"><span class="muted">' + esc(g.t) + ':</span> ' + esc(o[1]) + ' ×</button>'; }); });
    return out ? '<div class="chips-row fchips">' + out + '</div>' : '';
  };
  A.taskBase = function () {
    var q = (S.f.q || '').toLowerCase().trim();
    return S.tasks.filter(function (t) {
      if (!A.inPeriod(t, S.f.period)) return false;
      if (!A.matchF(t, S.f)) return false;
      if (!q) return true;
      var hay = [t.title, t.why, t.how, t.assignedName, t.teamName, t.result].concat(S.fields.map(function (f) { return A.cfVal(t, f); })).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  };
  function timerHtml(t, now) {
    var w = A.worked(t, now);
    if (t.status === 'running') return '<div class="timer num' + A.tlCls() + '"><span data-live="w" data-id="' + esc(t.id) + '">' + A.fmtClock(w) + '</span><small>trabalhando</small></div>';
    if (t.status === 'paused') return '<div class="timer num' + A.tlCls() + '" style="color:var(--pause)">' + A.fmtClock(w) + '<small>pausada há <span data-live="p" data-id="' + esc(t.id) + '">' + A.fmtDur(A.paused(t, now) - A.pausedBefore(t, now)) + '</span></small></div>';
    if (t.status === 'done' || t.status === 'review') return '<div class="timer num" style="color:var(--ok)">' + A.fmtDur(w) + '<small>trabalhado</small></div>';
    var pe = A.plannedEnd(t), ps = A.plannedStart(t);
    return '<div class="timer num" style="color:var(--muted)">' + (ps && pe ? A.fmtDur(pe - ps) : '—') + '<small>previsto</small></div>';
  }
  A.pausedBefore = function (t, now) { var s = 0, segs = t.segs || []; segs.forEach(function (g, i) { if (g.k === 'p' && !(i === segs.length - 1 && !g.e)) s += (g.e || now) - g.s; }); return s; };
  A.teamColor = function (t) {
    if (A.prefs.teamColor === false || !(t.teamId || t.teamName)) return '';
    var s = String(t.teamId || t.teamName), n = 0, P = ['#0A7C86', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#CA8A04', '#0891B2', '#E11D48', '#4F46E5'];
    for (var i = 0; i < s.length; i++) n = (n * 31 + s.charCodeAt(i)) >>> 0;
    return P[n % P.length];
  };
  A.taskCard = function (t, now) {
    var d = A.dl(t, now), st = t.status, can = A.canEdit(t), mgr = A.canManage(t), id = esc(t.id), mine = !!t.assignedTo && t.assignedTo === S.me.uid;
    var pillCls = st === 'running' ? 'run' : st === 'paused' || st === 'review' ? 'warn' : st === 'done' ? 'ok' : '';
    var tcol = A.teamColor(t);
    var nCom = S.comments.filter(function (c) { return c.taskId === t.id; }).length, ck = t.checklist || [], ckDone = ck.filter(function (i) { return i.done; }).length;
    var h = '<article class="card task st-' + st + ' dl-' + d.k + (S.focus === t.id ? ' focus' : '') + (S.selMode && S.sel && S.sel[t.id] ? ' picked' : '') + (tcol ? ' tc' : '') + '" id="t-' + id + '"' + (tcol ? ' style="--tc:' + tcol + '"' : '') + '>' + (S.selMode ? '<label class="sel"><input type="checkbox" data-sel="' + id + '"' + (S.sel && S.sel[t.id] ? ' checked' : '') + ' aria-label="Selecionar tarefa"></label>' : '');
    h += '<div class="t-top"><div style="min-width:0"><h3>' + esc(t.title) + '</h3><div class="chips"><span class="pill ' + pillCls + '">' + A.STATUS[st] + '</span>' + (t.teamName ? '<button type="button" class="pill cf lnk" data-act="fl-add" data-k="team" data-v="' + esc(t.teamId || '_none') + '" title="Filtrar por esta equipe">' + ic('team') + ' <b>' + esc(t.teamName) + '</b></button>' : '') + (t.deptName ? '<button type="button" class="pill cf lnk" data-act="fl-add" data-k="dept" data-v="' + esc(t.deptId || '_none') + '" title="Filtrar por este departamento">' + ic('building') + ' <b>' + esc(t.deptName) + '</b></button>' : '');
    if (t.accept === 'pending' && st === 'todo') h += '<span class="pill warn">Aguardando aceite</span>';
    if (t.accept === 'refused' && st === 'todo') h += '<span class="pill bad">Recusada</span>';
    if (t.returned && st === 'paused') h += '<span class="pill warn">Devolvida</span>';
    if (d.k !== 'none' || (st !== 'done' && st !== 'review')) h += '<span class="pill ' + d.cls + '">' + (d.cls === 'bad' || d.cls === 'warn' ? ic('alert') : '') + esc(d.label) + '</span>';
    if (ck.length) h += '<span class="pill">' + ic('checklist') + ' ' + ckDone + '/' + ck.length + '</span>';
    if (nCom) h += '<span class="pill">' + ic('chat') + ' ' + nCom + '</span>';
    S.fields.forEach(function (f) { var v = A.cfVal(t, f); if (v) h += (f.type === 'list' ? '<button type="button" class="pill cf lnk" data-act="fl-add" data-k="cf:' + esc(f.id) + '" data-v="' + esc(v) + '" title="Filtrar por este valor">' : '<span class="pill cf">') + esc(f.name) + ': <b>' + esc(v) + '</b>' + (f.type === 'list' ? '</button>' : '</span>'); });
    h += '</div></div>' + timerHtml(t, now) + '</div>';
    h += '<div class="meta">' + ((A.isGestor() || A.isSup()) ? '<button type="button" class="lnk meta-l" data-act="fl-add" data-k="who" data-v="' + esc(t.assignedTo || '_none') + '" title="Filtrar por esta pessoa"><span>' + ic('user') + ' <b>' + esc(t.assignedName || 'Sem responsável') + '</b></span></button>' : '<span>' + ic('user') + ' <b>' + esc(t.assignedName || 'Sem responsável') + '</b></span>') + '<span>' + A.weekday(t.date) + ', ' + A.fmtDate(t.date) + '</span>' +
      (t.pStart || t.pEnd || A.multiDay(t) ? '<span>Previsto <b class="num">' + esc(t.pStart || '—') + '–' + esc(A.endLabel(t)) + '</b></span>' : '') +
      (A.startedAt(t) ? '<span>Iniciou <b class="num">' + A.fmtTime(A.startedAt(t)) + '</b></span>' : '') +
      (t.doneAt ? '<span>Terminou <b class="num">' + A.fmtTime(t.doneAt) + '</b></span>' : '') +
      (A.pauseCount(t) ? '<span>' + A.pauseCount(t) + (A.pauseCount(t) > 1 ? ' pausas' : ' pausa') + ' · parado <b>' + A.fmtDur(A.paused(t, now)) + '</b></span>' : '') + '</div>';
    var why = A.prefs.showWhy && t.why, how = A.prefs.showHow && t.how;
    var ref = t.accept === 'refused' && t.refuseReason, ret = t.returned && st === 'paused';
    if (why || how || t.result || ref || ret) {
      h += '<div class="wwh">' + (why ? '<div><span class="k">Por quê</span>' + esc(t.why) + '</div>' : '') + (how ? '<div><span class="k">Como</span>' + esc(t.how) + '</div>' : '') + (t.result ? '<div><span class="k">Resultado</span>' + esc(t.result) + '</div>' : '') +
        (ref ? '<div><span class="k">Motivo da recusa</span>' + esc(t.refuseReason) + '</div>' : '') + (ret ? '<div><span class="k">Devolvida por ' + esc(t.returned.by || '') + '</span>' + esc(t.returned.note || '') + '</div>' : '') + '</div>';
    }
    h += '<div class="t-act">';
    if (can) {
      if (st === 'todo') {
        if (t.accept === 'pending' && mine) h += '<button class="btn primary sm" data-act="accept" data-id="' + id + '">' + ic('check') + 'Aceitar</button><button class="btn sm" data-act="refuse" data-id="' + id + '">Recusar</button>';
        else if (t.accept === 'refused') h += '<span class="muted">Reatribua em Editar</span>';
        else h += '<button class="btn primary sm" data-act="start" data-id="' + id + '">' + ic('play', 'fill') + 'Iniciar</button>';
      }
      var fin = '<button class="btn good sm" data-act="finish" data-id="' + id + '">' + ic('check') + (A.needsReview(t) ? 'Enviar p/ conferência' : 'Concluir') + '</button>';
      if (st === 'running') h += '<button class="btn warn sm" data-act="pause" data-id="' + id + '">' + ic('pause', 'fill') + 'Pausar</button>' + fin;
      if (st === 'paused') h += '<button class="btn primary sm" data-act="resume" data-id="' + id + '">' + ic('play', 'fill') + 'Retomar</button>' + fin;
      if (st === 'review' && mgr) h += '<button class="btn good sm" data-act="approve" data-id="' + id + '">' + ic('check') + 'Aprovar</button><button class="btn warn sm" data-act="return" data-id="' + id + '">Devolver</button>';
      if (st === 'review' && !mgr) h += '<span class="muted">Aguardando conferência</span>';
      if (st === 'done' && mgr) h += '<button class="btn sm" data-act="reopen" data-id="' + id + '">Reabrir</button>';
    }
    h += '<button class="btn sm ghost" data-act="detail" data-id="' + id + '">' + ic('chat') + 'Detalhes</button><span class="sp"></span>';
    if (S.confirmDel === t.id) h += '<span class="muted">Excluir?</span><button class="btn danger solid sm" data-act="del-yes" data-id="' + id + '">Sim</button><button class="btn sm" data-act="del-no">Não</button>';
    else {
      if (A.canDup(t)) h += '<button class="icon-btn" data-act="dup" data-id="' + id + '" title="Duplicar" aria-label="Duplicar">' + ic('copy') + '</button>';
      if (A.canEditTask(t)) h += '<button class="icon-btn" data-act="edit" data-id="' + id + '" title="Editar" aria-label="Editar">' + ic('edit') + '</button>';
      if (A.canDelete(t)) h += '<button class="icon-btn" data-act="del" data-id="' + id + '" title="Excluir" aria-label="Excluir">' + ic('trash') + '</button>';
    }
    h += '</div>';
    if (A.prefs.showHist && A.pauseCount(t)) {
      h += '<details class="hist"><summary>Histórico de tempo</summary><ul>';
      t.segs.forEach(function (g) {
        h += '<li><i class="dot' + (g.k === 'p' ? ' p' : '') + '"></i><span class="num">' + A.fmtTime(g.s) + '–' + (g.e ? A.fmtTime(g.e) : 'agora') + '</span><span>' + (g.k === 'w' ? 'Trabalho' : 'Pausa') + ' · ' + A.fmtDur((g.e || now) - g.s) + (g.r ? ' · ' + esc(g.r) : '') + (g.n ? ' — ' + esc(g.n) : '') + '</span></li>';
      });
      h += '</ul></details>';
    }
    return h + '</article>';
  };

  A.checkListHtml = function (t) {
    var items = t.checklist || [], can = A.canEdit(t);
    if (!items.length) return '<p class="sub">Nenhum item. Use para listar os passos da tarefa.</p>';
    return items.map(function (it) {
      return '<div class="ck' + (it.done ? ' done' : '') + '"><label><input type="checkbox" data-ck="' + esc(it.id) + '"' + (it.done ? ' checked' : '') + (can ? '' : ' disabled') + '><span>' + esc(it.text) + '</span></label>' +
        (can ? '<button class="icon-btn" data-act="ck-del" data-i="' + esc(it.id) + '" aria-label="Remover item">' + ic('x') + '</button>' : '') + '</div>';
    }).join('');
  };
  A.comListHtml = function (t) {
    var L = S.comments.filter(function (c) { return c.taskId === t.id; }).sort(function (a, b) { return a.at - b.at; });
    if (!L.length) return '<p class="sub">Nenhum comentário ainda.</p>';
    return L.map(function (c) {
      var mine = c.uid === S.me.uid;
      return '<div class="cm' + (mine ? ' mine' : '') + '"><div class="cm-h"><b>' + esc(c.name || '—') + '</b><span class="muted">' + esc(A.fmtDT(c.at)) + '</span>' +
        (mine || A.isGestor() ? '<button class="icon-btn" data-act="cm-del" data-id="' + esc(c.id) + '" aria-label="Apagar comentário">' + ic('trash') + '</button>' : '') + '</div><p>' + esc(c.text) + '</p></div>';
    }).join('');
  };
  A.logListHtml = function (t) {
    var L = (t.log || []).slice().reverse();
    if (!L.length) return '<p class="sub">Sem registros ainda.</p>';
    return '<ul class="log">' + L.map(function (x) { return '<li><span class="num muted">' + esc(A.fmtDT(x.at)) + '</span><span><b>' + esc(x.n || '—') + '</b> ' + esc(x.a) + (x.d ? ' <em>' + esc(x.d) + '</em>' : '') + '</span></li>'; }).join('') + '</ul>';
  };
  A.attGridHtml = function (t, list) {
    var photos = list.filter(function (a) { return !a.mime; }), files = list.filter(function (a) { return !!a.mime; });
    if (!list.length) return '<p class="sub">Nenhum anexo.</p>';
    var fl = files.length ? '<ul class="files">' + files.map(function (a) {
      return '<li><span class="fi">' + esc((A.fileExt(a.name) || 'arq').slice(0, 4).toUpperCase()) + '</span><span class="fn"><b>' + esc(a.name) + '</b><small>' + A.fmtSize(a.size || 0) + (a.byName ? ' · ' + esc(a.byName) : '') + '</small></span>' +
        '<button type="button" class="btn sm" data-act="att-dl" data-id="' + esc(a.id) + '">Baixar</button>' +
        (a.by === S.me.uid || A.canManage(t) ? '<button type="button" class="icon-btn" data-act="att-del" data-id="' + esc(a.id) + '" aria-label="Apagar arquivo">' + ic('trash') + '</button>' : '') + '</li>';
    }).join('') + '</ul>' : '';
    return fl + (photos.length ? '<div class="att-grid">' + photos.map(function (a) {
      return '<div class="att"><button type="button" class="th" data-act="att-open" data-id="' + esc(a.id) + '" aria-label="Abrir foto ' + esc(a.name) + '"><img src="' + esc(A.safeImg(a.thumb)) + '" alt="' + esc(a.name) + '"></button>' +
        (a.by === S.me.uid || A.canManage(t) ? '<button type="button" class="x" data-act="att-del" data-id="' + esc(a.id) + '" aria-label="Apagar foto">' + ic('x') + '</button>' : '') + '</div>';
    }).join('') + '</div>' : '');
  };
  /* E-mail na hora (opcional): abre o app de e-mail da pessoa já com o texto pronto — sem servidor, sem custo */
  A.mailTaskText = function (t) {
    var now = Date.now(), L = ['Tarefa: ' + t.title, 'Situação: ' + A.STATUS[t.status] + (A.dl(t, now).label ? ' — ' + A.dl(t, now).label : ''), 'Responsável: ' + (t.assignedName || '—')];
    if (t.teamName) L.push('Equipe: ' + t.teamName); if (t.deptName) L.push('Departamento: ' + t.deptName);
    L.push('Data: ' + A.fmtDate(t.date) + (t.dateEnd && t.dateEnd !== t.date ? ' até ' + A.fmtDate(t.dateEnd) : '') + (t.pStart ? ' · ' + t.pStart + (t.pEnd ? '–' + t.pEnd : '') : ''));
    if (A.worked(t, now)) L.push('Tempo trabalhado: ' + A.fmtDur(A.worked(t, now)));
    if (t.why) L.push('', 'Por quê: ' + t.why); if (t.how) L.push('Como: ' + t.how); if (t.result) L.push('Resultado: ' + t.result);
    var ck = t.checklist || []; if (ck.length) L.push('', 'Checklist (' + ck.filter(function (i) { return i.done; }).length + '/' + ck.length + '):'), ck.slice(0, 15).forEach(function (i) { L.push((i.done ? '[x] ' : '[ ] ') + i.text); });
    L.push('', '— ' + (S.ws.name || A.appName));
    return L.join('\n').replace(/\u00A0/g, ' ');
  };
  A.mailHref = function (subject, body) { return 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body.length > 1700 ? body.slice(0, 1700) + '\n…(texto cortado; veja o restante no sistema)' : body); };
  A.detailHtml = function (t) {
    var can = A.canEdit(t);
    var h = '<div class="d-top"><div class="row" style="justify-content:flex-end;gap:6px"><button class="btn sm" data-act="mail-task" data-id="' + esc(t.id) + '">' + ic('mail') + 'E-mail</button></div><h2>' + esc(t.title) + '</h2><p class="sub">' + esc(A.STATUS[t.status]) + ' · ' + esc(t.assignedName || 'Sem responsável') + (t.teamName ? ' · ' + esc(t.teamName) : '') + (t.deptName ? ' · ' + esc(t.deptName) : '') + '</p></div>';
    h += '<section class="d-sec"><h4>' + ic('checklist') + 'Checklist</h4><div id="d-check-list">' + A.checkListHtml(t) + '</div>' +
      (can ? '<form class="add-opt" data-form="ck-add" data-id="' + esc(t.id) + '"><input type="text" maxlength="120" placeholder="Novo item… ex.: Testar o sinal" aria-label="Novo item do checklist"><button class="btn sm" type="submit">' + ic('plus') + 'Adicionar</button></form>' : '') + '</section>';
    h += '<section class="d-sec"><h4>' + ic('camera') + 'Anexos (fotos e arquivos)</h4><div id="d-att-grid"><p class="sub">Carregando…</p></div>' +
      '<div class="row" style="margin-top:8px"><label class="btn sm" for="att-file" style="cursor:pointer">' + ic('camera') + 'Adicionar foto</label><input type="file" id="att-file" accept="image/*" multiple class="sr" data-id="' + esc(t.id) + '"><label class="btn sm" for="att-doc" style="cursor:pointer">' + ic('plus') + 'Anexar arquivo</label><input type="file" id="att-doc" accept=".pdf,.xls,.xlsx,.xlsm,.csv,.doc,.docx,.ppt,.pptx,.txt,.rtf,.odt,.ods,.zip" multiple class="sr" data-id="' + esc(t.id) + '"><span class="sub">Fotos (até 8) e arquivos PDF, Excel, Word… (até 5 MB cada). Quem vê a tarefa vê os anexos.</span></div></section>';
    h += '<section class="d-sec"><h4>' + ic('chat') + 'Comentários</h4><div id="d-com-list">' + A.comListHtml(t) + '</div>' +
      '<form class="cm-form" data-form="cm-add" data-id="' + esc(t.id) + '"><textarea rows="2" maxlength="500" placeholder="Escreva um comentário…" aria-label="Novo comentário"></textarea><button class="btn primary sm" type="submit">Enviar</button></form></section>';
    h += '<section class="d-sec"><h4>' + ic('history') + 'Histórico de alterações</h4><div id="d-log-list">' + A.logListHtml(t) + '</div></section>';
    return h + '<div class="foot"><button type="button" class="btn" data-act="m-close">Fechar</button></div>';
  };
  A.tasksListHtml = function (now) {
    var base = A.taskBase(), f = S.f.status || [];
    var cnt = { all: base.length, todo: 0, running: 0, paused: 0, review: 0, done: 0, late: 0 };
    base.forEach(function (t) { cnt[t.status]++; var k = A.dl(t, now).k; if (k === 'overdue' || k === 'done-late' || k === 'late-start') cnt.late++; });
    var list = base.filter(function (t) {
      if (!f.length) return !(A.prefs.hideDone && t.status === 'done');
      return f.some(function (s) { if (s === 'late') { var k = A.dl(t, now).k; return k === 'overdue' || k === 'done-late' || k === 'late-start'; } return t.status === s; });
    });
    list.sort(function (a, b) {
      if (RANK[a.status] !== RANK[b.status]) return RANK[a.status] - RANK[b.status];
      if (a.status === 'done') return (b.doneAt || 0) - (a.doneAt || 0);
      return (a.date + (a.pStart || '99')) < (b.date + (b.pStart || '99')) ? -1 : 1;
    });
    var chips = [['all', 'Todas'], ['todo', 'A fazer'], ['running', 'Em andamento'], ['paused', 'Pausadas'], ['review', 'Em conferência'], ['done', 'Concluídas'], ['late', 'Fora do prazo']];
    var h = '<div class="chips-row" id="t-chips">' + chips.map(function (c) { return '<button class="chip-btn" data-act="t-status" data-s="' + c[0] + '" aria-pressed="' + (c[0] === 'all' ? !f.length : f.indexOf(c[0]) >= 0) + '">' + c[1] + ' <span class="ct">' + cnt[c[0]] + '</span></button>'; }).join('') + '</div>';
    S.visIds = list.map(function (t) { return t.id; });
    if (!list.length) {
      h += '<div class="empty"><h3>' + (S.tasks.length ? 'Nada por aqui com esses filtros' : 'Nenhuma tarefa ainda') + '</h3><p>' + (S.tasks.length ? 'Mude o período, a busca ou os filtros.' : 'Crie a primeira tarefa para começar a acompanhar o dia.') + '</p><div class="row">' + (A.canCreate() ? '<button class="btn primary" data-act="new">' + ic('plus') + 'Nova tarefa</button>' : '') + (A.isGestor() && !S.tasks.length ? '<button class="btn" data-act="seed">Carregar exemplos</button>' : '') + '</div></div>';
    } else if (A.adv() && A.prefs.layout === 'board' && !f.length) {
      var cols = [['todo', 'A fazer'], ['running', 'Em andamento'], ['paused', 'Pausadas'], ['review', 'Em conferência'], ['done', 'Concluídas']];
      h += '<div class="board">' + cols.map(function (c) {
        var L = list.filter(function (t) { return t.status === c[0]; });
        return '<section class="b-col"><h3>' + c[1] + ' <span class="ct">' + L.length + '</span></h3>' + (L.length ? L.map(function (t) { return A.taskCard(t, now); }).join('') : '<p class="sub">Nada aqui.</p>') + '</section>';
      }).join('') + '</div>';
    } else h += '<div class="tasks">' + list.map(function (t) { return A.taskCard(t, now); }).join('') + '</div>';
    return h + A.bulkBar();
  };
  /* ---------- Hoje: o que importa agora ---------- */
  A.hojeHtml = function (now) {
    var me = S.me.uid, lead = A.adv() && (A.isGestor() || A.isSup()), all = lead && S.hojeAll;
    var tdy = A.today();
    var mine = function (t) { return !A.adv() || all || t.assignedTo === me || (!t.assignedTo && !lead); };
    var B = { run: [], late: [], today: [], next: [] }, doneN = 0;
    S.tasks.filter(mine).forEach(function (t) {
      if (t.status === 'done') { if (t.doneAt && A.dateStr(new Date(t.doneAt)) === tdy) doneN++; return; }
      var k = A.dl(t, now).k;
      if (t.status === 'running') B.run.push(t);
      else if (k === 'overdue' || k === 'late-start') B.late.push(t);
      else if ((t.date || tdy) <= tdy) B.today.push(t);
      else B.next.push(t);
    });
    var byStart = function (a, b) { return ((a.date || '') + (a.pStart || '99')) < ((b.date || '') + (b.pStart || '99')) ? -1 : 1; };
    B.today.sort(byStart); B.next.sort(byStart);
    B.late.sort(function (a, b) { return (A.dl(b, now).late || 0) - (A.dl(a, now).late || 0); });
    var hr = new Date().getHours(), hi = hr < 12 ? 'Bom dia' : hr < 18 ? 'Boa tarde' : 'Boa noite', first = (S.me.name || '').split(' ')[0];
    var pend = A.pending().filter(function (x) { return all || mine(x[0]) || A.canManage(x[0]); });
    var h = '<div class="page-h"><div><h1>' + (A.prefs.greet === false ? esc(hi) + (first ? ', ' + esc(first) : '') : 'Seu dia') + '</h1><p>' + esc(A.fmtDate(tdy)) + ' · seu dia em um só lugar.</p></div><div class="row">' +
      (lead ? '<div class="seg" id="h-scope"><button data-act="h-scope" data-v="me" aria-pressed="' + !all + '">Minhas</button><button data-act="h-scope" data-v="all" aria-pressed="' + all + '">Todas</button></div>' : '') +
      (A.canCreate() ? '<button class="btn primary" data-act="new">' + ic('plus') + 'Nova tarefa</button>' : '') + '</div></div>';
    h += '<div class="h-stats"><div class="h-st run"><b>' + B.run.length + '</b><span>em andamento</span></div><div class="h-st ' + (B.late.length ? 'bad' : '') + '"><b>' + B.late.length + '</b><span>atrasadas</span></div><div class="h-st"><b>' + B.today.length + '</b><span>para hoje</span></div><div class="h-st ok"><b>' + doneN + '</b><span>concluídas hoje</span></div></div>';
    var sec = function (title, cls, list, extra) { return list.length ? '<section class="h-sec ' + cls + '"><h2>' + title + ' <span class="ct">' + list.length + '</span></h2><div class="tasks">' + list.map(function (t) { return A.taskCard(t, now); }).join('') + '</div>' + (extra || '') + '</section>' : ''; };
    if (pend.length) h += '<section class="h-sec"><h2>Pendências <span class="ct">' + pend.length + '</span></h2><div class="h-pend">' + pend.map(function (x) { return '<button type="button" class="n-item unread" data-act="n-open" data-id="' + esc(x[0].id) + '"><b>' + esc(x[0].title) + '</b><span class="n-tx">' + esc(x[1]) + '</span></button>'; }).join('') + '</div></section>';
    h += sec('Em andamento', 'run', B.run) + sec('Atrasadas', 'late', B.late) + sec('Para hoje', 'today', B.today);
    var nx = S.hojeMore ? B.next : B.next.slice(0, 3);
    h += sec('Próximos dias', 'next', nx, B.next.length > 3 ? '<div class="row" style="margin-top:8px"><button class="btn sm ghost" data-act="h-more">' + (S.hojeMore ? 'Mostrar menos' : 'Ver mais ' + (B.next.length - 3)) + '</button></div>' : '');
    if (!B.run.length && !B.late.length && !B.today.length && !B.next.length && !pend.length) h += '<div class="empty"><h3>' + (doneN ? 'Tudo em dia! 🎉' : 'Nada para hoje') + '</h3><p>' + (doneN ? 'Você concluiu ' + doneN + ' tarefa(s) hoje.' : 'Nenhuma tarefa sua para agora.') + '</p><div class="row">' + (A.canCreate() ? '<button class="btn primary" data-act="new">' + ic('plus') + 'Nova tarefa</button>' : '') + '<a class="btn" href="#tarefas">Ver todas as tarefas</a></div></div>';
    return h;
  };
  A.bulkBar = function () {
    if (!S.selMode) return '';
    var n = Object.keys(S.sel || {}).length, dis = n ? '' : ' disabled';
    return '<div class="bulk" id="bulk-bar" role="toolbar" aria-label="Ações em lote"><b class="bk-n">' + n + (n === 1 ? ' selecionada' : ' selecionadas') + '</b>' +
      '<button class="btn sm" data-act="sel-all">Todas as visíveis</button>' + (n ? '<button class="btn sm ghost" data-act="sel-none">Limpar</button>' : '') +
      '<span class="bk-sp"></span><button class="btn sm" data-act="bk-owner"' + dis + '>' + ic('user') + 'Responsável</button><button class="btn sm" data-act="bk-date"' + dis + '>' + ic('today') + 'Data</button>' +
      '<button class="btn good sm" data-act="bk-done"' + dis + '>' + ic('check') + 'Concluir</button><button class="btn danger sm" data-act="bk-del"' + dis + '>' + ic('trash') + 'Excluir</button></div>';
  };
  A.tasksHtml = function (now) {
    var per = [['today', 'Hoje'], ['week', '7 dias'], ['month', 'Este mês'], ['all', 'Tudo']];
    return '<div class="page-h"><div><h1>Tarefas</h1><p>O que está sendo feito, por quem, como e por quê.</p></div>' + '<div class="row">' + (A.canView('rotinas') ? '<a class="btn" href="#rotinas">' + ic('repeat') + 'Rotinas</a>' : '') + (A.canCreate() ? '<button class="btn primary" data-act="new">' + ic('plus') + 'Nova tarefa</button>' : '') + '</div></div>' +
      '<div class="toolbar"><div class="search">' + ic('search') + '<input type="search" id="t-q" placeholder="Buscar tarefa, pessoa, tipo…" value="' + esc(S.f.q) + '" aria-label="Buscar"></div>' +
      '<button type="button" class="btn" id="t-flt" data-act="fl-open" aria-expanded="' + !!S.fOpen + '">' + ic('filter') + 'Filtros' + (A.fCount({ who: S.f.who, team: S.f.team, dept: S.f.dept, cf: S.f.cf }) ? ' <span class="ct">' + A.fCount({ who: S.f.who, team: S.f.team, dept: S.f.dept, cf: S.f.cf }) + '</span>' : '') + '</button>' + (A.adv() ? '<div class="seg" id="t-lay"><button data-act="lay" data-v="list" aria-pressed="' + (A.prefs.layout !== 'board') + '">' + ic('tasks') + 'Lista</button><button data-act="lay" data-v="board" aria-pressed="' + (A.prefs.layout === 'board') + '">' + ic('board') + 'Quadro</button></div>' : '') +
      (A.isGestor() || A.isSup() ? '<button type="button" class="btn" data-act="sel-toggle" aria-pressed="' + !!S.selMode + '">' + ic('check') + (S.selMode ? 'Sair da seleção' : 'Selecionar') + '</button>' : '') +
      '<div class="seg" id="t-per">' + per.map(function (p) { return '<button data-act="t-per" data-p="' + p[0] + '" aria-pressed="' + (S.f.period === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      (S.fOpen ? A.fPanel('f', S.f, false) : '') + A.fChips('f', S.f, false) + '<div id="t-list">' + A.tasksListHtml(now) + '</div>';
  };

  /* ---------- Dashboard ---------- */
  function bars(rows, max, cls) {
    return '<div class="bars">' + rows.map(function (r) {
      return '<div class="bar-row"><div class="bt"><b>' + esc(r.k) + '</b><span class="num muted">' + r.t + '</span></div><div class="track">' + (r.segs || [[r.v, cls || 'i-work']]).map(function (s) { return '<i class="' + s[1] + '" style="width:' + (max ? s[0] / max * 100 : 0) + '%"></i>'; }).join('') + '</div></div>';
    }).join('') + '</div>';
  }
  A.dashHtml = function (now) {
    var list = S.tasks.filter(function (t) { return A.inPeriod(t, S.dash.period); });
    var per = [['today', 'Hoje'], ['week', '7 dias'], ['month', 'Este mês'], ['all', 'Tudo']];
    var h = '<div class="page-h"><div><h1>Dashboard</h1><p>Visão rápida do que está acontecendo.</p></div><div class="seg">' + per.map(function (p) { return '<button data-act="d-per" data-p="' + p[0] + '" aria-pressed="' + (S.dash.period === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div></div>';
    if (!list.length) return h + '<div class="empty"><h3>Sem dados neste período</h3><p>Crie tarefas ou carregue os exemplos em Configurações para ver o dashboard.</p></div>';
    var n = { todo: 0, running: 0, paused: 0, review: 0, done: 0 }, wt = 0, pt = 0, ok = 0, late = 0, nowLate = 0, none = 0, soon = 0, okN = 0, dw = 0;
    list.forEach(function (t) {
      n[t.status]++; wt += A.worked(t, now); pt += A.paused(t, now);
      var k = A.dl(t, now).k;
      if (t.status === 'done') dw += A.worked(t, now);
      if (k === 'done-ok') ok++; if (k === 'done-late') late++; if (k === 'overdue' || k === 'late-start') nowLate++; if (k === 'soon') soon++; if (k === 'ok') okN++; if (k === 'none') none++;
    });
    var rate = ok + late ? Math.round(ok / (ok + late) * 100) : null;
    h += '<div class="kpis">' +
      '<div class="card kpi"><div class="k">Tarefas</div><div class="v">' + list.length + '</div><div class="s">' + n.done + ' concluídas</div></div>' +
      '<div class="card kpi"><div class="k">Em andamento</div><div class="v">' + n.running + '</div><div class="s">' + n.paused + ' pausadas · ' + n.todo + ' a fazer' + (n.review ? ' · ' + n.review + ' em conferência' : '') + '</div></div>' +
      '<div class="card kpi ' + (nowLate + late ? 'bad' : '') + '"><div class="k">Fora do prazo</div><div class="v">' + (nowLate + late) + '</div><div class="s">' + nowLate + ' atrasadas agora · ' + late + ' concluídas</div></div>' +
      '<div class="card kpi ' + (rate !== null && rate >= 80 ? 'ok' : '') + '"><div class="k">Concluídas no prazo</div><div class="v">' + (rate === null ? '—' : rate + '%') + '</div><div class="s">' + ok + ' de ' + (ok + late) + ' com prazo</div></div>' +
      '<div class="card kpi"><div class="k">Tempo trabalhado</div><div class="v">' + A.fmtDur(wt) + '</div><div class="s">média ' + (n.done ? A.fmtDur(dw / n.done) : '—') + ' por concluída</div></div>' +
      '<div class="card kpi"><div class="k">Tempo parado</div><div class="v">' + A.fmtDur(pt) + '</div><div class="s">em pausas</div></div></div>';
    // por dia
    var D = {}; list.forEach(function (t) { var g = D[t.date] || (D[t.date] = { w: 0, p: 0 }); g.w += A.worked(t, now); g.p += A.paused(t, now); });
    var ds = Object.keys(D).sort().slice(-10), mx = Math.max.apply(null, ds.map(function (d) { return D[d].w + D[d].p; }).concat([1]));
    h += '<div class="cols"><div class="card"><h3>Horas por dia</h3><div class="days">' + ds.map(function (d) {
      var g = D[d], tot = g.w + g.p;
      return '<div class="day"><span class="val num">' + A.hours(g.w) + 'h</span><div class="stack" style="height:' + Math.max(4, tot / mx * 100) + '%"><i class="i-work" style="height:' + (tot ? g.w / tot * 100 : 0) + '%"></i><i class="i-pause" style="height:' + (tot ? g.p / tot * 100 : 0) + '%"></i></div><span class="lbl">' + d.slice(8) + '/' + d.slice(5, 7) + '</span></div>';
    }).join('') + '</div><div class="legend"><span style="--c:var(--work)">Trabalhado</span><span style="--c:var(--pause)">Parado</span></div></div>';
    // prazo
    var pm = Math.max(ok, late, nowLate, soon, okN, none, 1);
    h += '<div class="card"><h3>Situação dos prazos</h3>' + bars([
      { k: 'Concluídas no prazo', t: ok, v: ok, segs: [[ok, 'i-ok']] }, { k: 'No prazo (em aberto)', t: okN, segs: [[okN, 'i-ok']] },
      { k: 'Vencendo', t: soon, segs: [[soon, 'i-pause']] }, { k: 'Atrasadas / início atrasado', t: nowLate, segs: [[nowLate, 'i-bad']] },
      { k: 'Concluídas com atraso', t: late, segs: [[late, 'i-bad']] }, { k: 'Sem prazo', t: none, segs: [[none, 'i-idle']] }], pm) + '</div></div>';
    // por grupo
    var keys = A.groupKeys(S.fields), G = A.summaryTable(list, S.fields, S.dash.group, now), gk = Object.keys(G).sort(function (a, b) { return G[b].w - G[a].w; }), gm = Math.max.apply(null, gk.map(function (k) { return G[k].w + G[k].p; }).concat([1]));
    h += '<div class="cols"><div class="card"><div class="row" style="justify-content:space-between;margin-bottom:10px"><h3 style="margin:0">Tempo por</h3><select id="d-group" style="width:auto" aria-label="Agrupar por">' + keys.filter(function (k) { return k[0] !== 'day' && k[0] !== 'month'; }).map(function (k) { return '<option value="' + esc(k[0]) + '"' + (S.dash.group === k[0] ? ' selected' : '') + '>' + esc(k[1]) + '</option>'; }).join('') + '</select></div>' +
      bars(gk.slice(0, 8).map(function (k) { var g = G[k]; return { k: k, t: g.n + (g.n === 1 ? ' tarefa · ' : ' tarefas · ') + A.fmtDur(g.w), segs: [[g.w, 'i-work'], [g.p, 'i-pause']] }; }), gm) + '</div>';
    // motivos de pausa
    var R = {}; list.forEach(function (t) { (t.segs || []).forEach(function (g) { if (g.k === 'p') { var r = (g.r || 'Sem motivo').trim(); R[r] = (R[r] || 0) + ((g.e || now) - g.s); } }); });
    var rk = Object.keys(R).sort(function (a, b) { return R[b] - R[a]; }).slice(0, 6), rm = Math.max.apply(null, rk.map(function (k) { return R[k]; }).concat([1]));
    h += '<div class="card"><h3>Motivos de pausa</h3>' + (rk.length ? bars(rk.map(function (k) { return { k: k, t: A.fmtDur(R[k]), segs: [[R[k], 'i-pause']] }; }), rm) : '<p class="sub">Nenhuma pausa registrada neste período.</p>') + '</div></div>';
    return h;
  };

  /* ---------- Relatórios ---------- */
  A.repTasks = function () {
    var f = S.rep.from, t = S.rep.to;
    var F = S.rep.f || {};
    return S.tasks.filter(function (x) { return (!f || x.date >= f) && (!t || x.date <= t) && A.matchF(x, F) && (!(F.status || []).length || F.status.some(function (s) { return s === 'late' ? ['overdue', 'done-late', 'late-start'].indexOf(A.dl(x, Date.now()).k) >= 0 : x.status === s; })); });
  };
  A.reportHtml = function (now) {
    if (!S.rep.from) { var td = A.today(); S.rep.from = td.slice(0, 8) + '01'; S.rep.to = td; }
    var list = A.repTasks(), keys = A.groupKeys(S.fields), key = S.rep.group;
    var G = A.summaryTable(list, S.fields, key, now), gk = Object.keys(G).sort(function (a, b) { return key === 'day' || key === 'month' ? (a < b ? 1 : -1) : a.localeCompare(b, 'pt-BR'); });
    var label = (keys.filter(function (k) { return k[0] === key; })[0] || [0, 'Grupo'])[1];
    var h = '<div class="page-h"><div><h1>Relatórios</h1><p>Resumo padronizado por período, com exportação para Excel.</p></div><div class="row"><button class="btn primary" data-act="xlsx">' + ic('download') + 'Exportar Excel</button><button class="btn" data-act="csv">CSV</button><button class="btn" data-act="mail-rep">' + ic('mail') + 'E-mail</button></div></div>';
    h += '<div class="card" style="margin-bottom:14px"><div class="grid3"><div class="fld"><label class="lab" for="r-from">De</label><input type="date" id="r-from" value="' + S.rep.from + '"></div><div class="fld"><label class="lab" for="r-to">Até</label><input type="date" id="r-to" value="' + S.rep.to + '"></div>' +
      '<div class="fld"><label class="lab" for="r-group">Agrupar por</label><select id="r-group">' + keys.map(function (k) { return '<option value="' + esc(k[0]) + '"' + (key === k[0] ? ' selected' : '') + '>' + esc(k[1]) + '</option>'; }).join('') + '</select></div></div></div>';
    h += '<div class="row" style="margin:-4px 0 10px"><button type="button" class="btn" data-act="fl-open" data-sc="rep" aria-expanded="' + !!S.repFOpen + '">' + ic('filter') + 'Filtros' + (A.fCount(S.rep.f) ? ' <span class="ct">' + A.fCount(S.rep.f) + '</span>' : '') + '</button></div>' + (S.repFOpen ? A.fPanel('rep', S.rep.f, true) : '') + A.fChips('rep', S.rep.f, true);
    var perfOk = A.adv() && (A.isGestor() || A.isSup()), shw = S.rep.show;
    if (shw === 'desempenho' && !perfOk) shw = 'resumo'; if (['resumo', 'desempenho', 'detalhe'].indexOf(shw) < 0) shw = 'resumo';
    h += '<div class="seg rep-seg" role="group" aria-label="Escolha o relatório" style="margin:0 0 14px;max-width:100%">' + [['resumo', 'Resumo'], perfOk ? ['desempenho', 'Desempenho'] : null, ['detalhe', 'Detalhe']].filter(Boolean).map(function (o) { return '<button type="button" data-act="rep-show" data-v="' + o[0] + '" aria-pressed="' + (shw === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>';
    if (!list.length) return h + '<div class="empty"><h3>Nenhuma tarefa com esses filtros</h3><p>Ajuste as datas ou os filtros acima.</p></div>';
    if (shw === 'desempenho') return h + A.perfHtml(list, now);
    if (shw === 'resumo') {
    h += '<h3 class="sec-t">Resumo por ' + esc(label.toLowerCase()) + '</h3><div class="table-wrap" style="margin-bottom:18px"><table><thead><tr><th>' + esc(label) + '</th><th>Tarefas</th><th>Concluídas</th><th>Trabalhado</th><th>Parado</th><th>Média/concluída</th><th>Fora do prazo</th><th>No prazo</th></tr></thead><tbody>';
    var T = { n: 0, done: 0, w: 0, p: 0, late: 0, ok: 0, dw: 0 };
    gk.forEach(function (k) {
      var g = G[k]; for (var x in T) T[x] += g[x];
      h += '<tr><td><b>' + esc(key === 'day' ? A.fmtDate(k) : k) + '</b></td><td class="num">' + g.n + '</td><td class="num">' + g.done + '</td><td class="num">' + A.fmtDur(g.w) + '</td><td class="num">' + A.fmtDur(g.p) + '</td><td class="num">' + (g.done ? A.fmtDur(g.dw / g.done) : '—') + '</td><td class="num">' + (g.late ? '<span class="pill bad">' + g.late + '</span>' : 0) + '</td><td class="num">' + g.ok + '</td></tr>';
    });
    h += '<tr class="tot"><td>Total</td><td class="num">' + T.n + '</td><td class="num">' + T.done + '</td><td class="num">' + A.fmtDur(T.w) + '</td><td class="num">' + A.fmtDur(T.p) + '</td><td class="num">' + (T.done ? A.fmtDur(T.dw / T.done) : '—') + '</td><td class="num">' + T.late + '</td><td class="num">' + T.ok + '</td></tr></tbody></table></div>';
    return h;
    }
    h += '<h3 class="sec-t">Detalhe das tarefas</h3><div class="table-wrap"><table><thead><tr><th>Data</th><th>Tarefa</th><th>Responsável</th><th>Equipe</th>' + (A.deptsOn() ? '<th>Departamento</th>' : '') + S.fields.map(function (f) { return '<th>' + esc(f.name) + '</th>'; }).join('') + '<th>Previsto</th><th>Trabalhado</th><th>Parado</th><th>Pausas</th><th>Prazo</th><th></th></tr></thead><tbody>';
    list.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).forEach(function (t) {
      var d = A.dl(t, now);
      h += '<tr><td class="num">' + A.fmtDate(t.date) + '</td><td class="wrap"><b>' + esc(t.title) + '</b></td><td>' + esc(t.assignedName || '—') + '</td><td>' + esc(t.teamName || '—') + '</td>' + (A.deptsOn() ? '<td>' + esc(t.deptName || '—') + '</td>' : '') + '' + S.fields.map(function (f) { return '<td>' + esc(A.cfVal(t, f) || '—') + '</td>'; }).join('') +
        '<td class="num">' + esc(t.pStart || '—') + '–' + esc(A.endLabel(t)) + '</td><td class="num">' + A.fmtDur(A.worked(t, now)) + '</td><td class="num">' + A.fmtDur(A.paused(t, now)) + '</td><td class="num">' + A.pauseCount(t) + '</td><td><span class="pill ' + d.cls + '">' + esc(d.label) + '</span></td><td class="act">' + (A.canDelete(t) ? '<button type="button" class="icon-btn" data-act="rep-del" data-id="' + esc(t.id) + '" title="Excluir tarefa" aria-label="Excluir tarefa">' + ic('trash') + '</button>' : '') + '</td></tr>';
    });
    return h + '</tbody></table></div>';
  };

  /* ---------- Equipes e pessoas ---------- */
  A.deptBlock = function () {
    return '<div class="card" style="margin-bottom:18px"><p class="sub" style="margin-bottom:10px">Setores da empresa (ex.: Suporte, Instalação, Financeiro). Pessoas, equipes, usuários e tarefas pertencem a um departamento. Toque em <b>Editar</b> para renomear e escolher o que cada um vê.</p><div class="dept-list">' +
      (S.departments.length ? S.departments.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); }).map(function (d) {
        var nU = S.members.filter(function (m) { return m.dept === d.id; }).length, nT = S.tasks.filter(function (t) { return t.deptId === d.id; }).length;
        return '<div class="dept"><div class="tx"><b>' + esc(d.name) + '</b><span>' + nU + (nU === 1 ? ' usuário' : ' usuários') + ' · ' + nT + (nT === 1 ? ' tarefa' : ' tarefas') + ' · ' + (d.share ? 'todos do departamento veem as tarefas' : 'cada funcionário vê só as dele') + '</span></div>' +
          '<button class="btn sm" data-act="dp-edit" data-id="' + esc(d.id) + '">' + ic('edit') + 'Editar</button>' +
          (S.confirmDel === 'd' + d.id ? '<button class="btn danger solid sm" data-act="dp-del-yes" data-id="' + esc(d.id) + '">Excluir</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="dp-del" data-id="' + esc(d.id) + '" aria-label="Excluir ' + esc(d.name) + '">' + ic('trash') + '</button>') + '</div>';
      }).join('') : '<p class="sub">Nenhum departamento ainda. Crie o primeiro abaixo.</p>') + '</div>' +
      '<form class="add-opt" data-form="dp-add"><input type="text" maxlength="50" placeholder="Novo departamento… ex.: Suporte técnico" aria-label="Novo departamento"><button class="btn sm" type="submit">' + ic('plus') + 'Adicionar</button></form></div>';
  };
  A.teamsHtml = function () {
    var sup = !A.isGestor(), R = A.roster().filter(function (r) { return !sup || r.dept === A.myDept(); }), teams = S.teams.filter(function (t) { return !sup || t.deptId === A.myDept(); }).sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); });
    var h = '<div class="page-h"><div><h1>Equipes e pessoas</h1><p>' + (sup ? 'A sua equipe: pessoas e equipes do seu departamento' + (A.deptName(A.myDept()) ? ' (' + esc(A.deptName(A.myDept())) + ')' : '') + '.' : 'Quem faz as tarefas e em quais equipes cada um está.') + '</p></div><div class="row"><button class="btn" data-act="p-new">' + ic('plus') + 'Nova pessoa</button><button class="btn primary" data-act="tm-new">' + ic('plus') + 'Nova equipe</button></div></div>';
    if (A.adv() && !sup) h += '<h3 class="sec-t">Departamentos</h3>' + A.deptBlock();
    h += '<h3 class="sec-t">Equipes</h3>';
    if (!teams.length) h += '<div class="empty" style="margin-bottom:18px"><h3>Nenhuma equipe ainda</h3><p>Crie uma equipe e escolha os membros. Na tarefa, ao escolher a equipe, só os membros dela aparecem como responsáveis.</p><div class="row"><button class="btn primary" data-act="tm-new">' + ic('plus') + 'Nova equipe</button></div></div>';
    else {
      h += '<div class="fcards" style="margin-bottom:18px">' + teams.map(function (t) {
        var mem = A.teamMembers(t), n = S.tasks.filter(function (x) { return x.teamId === t.id; }).length;
        return '<article class="card fcard"><h3>' + ic('team') + esc(t.name) + (t.deptId ? ' <span class="pill cf">' + esc(A.deptName(t.deptId)) + '</span>' : '') + ' <span class="pill">' + mem.length + (mem.length === 1 ? ' membro' : ' membros') + '</span></h3><p class="sub">' + n + (n === 1 ? ' tarefa' : ' tarefas') + ' nesta equipe</p>' +
          '<div class="opts">' + (mem.length ? mem.map(function (m) { return '<span class="opt">' + esc(m.name) + (m.login ? '' : ' <em class="muted">· sem login</em>') + '</span>'; }).join('') : '<span class="sub">Sem membros.</span>') + '</div>' +
          '<div class="row"><button class="btn sm" data-act="tm-edit" data-id="' + esc(t.id) + '">' + ic('edit') + 'Editar</button><span style="flex:1"></span>' +
          (S.confirmDel === 'm' + t.id ? '<span class="muted">Excluir?</span><button class="btn danger solid sm" data-act="tm-del-yes" data-id="' + esc(t.id) + '">Sim</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="tm-del" data-id="' + esc(t.id) + '" aria-label="Excluir equipe">' + ic('trash') + '</button>') + '</div></article>';
      }).join('') + '</div>';
    }
    h += '<h3 class="sec-t">Pessoas</h3>';
    if (!R.length) return h + '<div class="empty"><h3>Ninguém cadastrado</h3></div>';
    h += '<div class="card"><div class="users" style="margin:0">' + R.map(function (r) {
      var inT = teams.filter(function (t) { return (t.memberIds || []).indexOf(r.id) >= 0; }).map(function (t) { return t.name; });
      var sub = (r.dept ? A.deptName(r.dept) + ' · ' : '') + (r.login ? 'Com login · ' + A.roleName(r.role) : 'Sem login' + (r.job ? ' · ' + esc(r.job) : '') + (r.phone ? ' · ' + esc(r.phone) : '')) + (inT.length ? ' · ' + inT.map(esc).join(', ') : '');
      return '<div class="user">' + A.avHtml(r.name, r.id) + '<div class="tx"><b>' + esc(r.name) + '</b><span>' + sub + '</span></div>' +
        (r.login ? '<span class="pill">Ver em Ajustes</span>' : '<button class="icon-btn" data-act="p-edit" data-id="' + esc(r.id) + '" aria-label="Editar">' + ic('edit') + '</button>' +
          (S.confirmDel === 'p' + r.id ? '<button class="btn danger solid sm" data-act="p-del-yes" data-id="' + esc(r.id) + '">Remover</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="p-del" data-id="' + esc(r.id) + '" aria-label="Remover">' + ic('trash') + '</button>')) + '</div>';
    }).join('') + '</div></div>';
    return h;
  };

  /* ---------- Rotinas (tarefas recorrentes) ---------- */
  var WD = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  A.freqText = function (r) {
    if (r.freq === 'daily') return 'Todo dia';
    if (r.freq === 'weekdays') return 'Segunda a sexta';
    if (r.freq === 'weekly') return 'Toda ' + (r.days || []).map(function (d) { return WD[d]; }).join(', ');
    return 'Todo dia ' + (r.dom || 1) + ' do mês';
  };
  A.routinesHtml = function () {
    var L = (S.recurring || []).slice().sort(function (a, b) { return a.title.localeCompare(b.title, 'pt-BR'); });
    var h = '<div class="page-h"><div><h1>Rotinas</h1><p>Tarefas que se repetem. O sistema cria a tarefa do dia sozinho quando um gestor ou supervisor abre o app.</p></div><div class="row"><a class="btn" href="#tarefas">Voltar</a><button class="btn primary" data-act="r-new">' + ic('plus') + 'Nova rotina</button></div></div>';
    if (!L.length) return h + '<div class="empty"><h3>Nenhuma rotina ainda</h3><p>Ex.: “Checklist da torre” toda segunda, “Fechamento do caixa” todo dia 5.</p><div class="row"><button class="btn primary" data-act="r-new">' + ic('plus') + 'Nova rotina</button></div></div>';
    return h + '<div class="fcards">' + L.map(function (r) {
      return '<article class="card fcard"><h3>' + ic('repeat') + esc(r.title) + ' <span class="pill ' + (r.active === false ? '' : 'ok') + '">' + (r.active === false ? 'Pausada' : 'Ativa') + '</span></h3><p class="sub">' + esc(A.freqText(r)) + (r.pStart || r.pEnd ? ' · ' + esc(r.pStart || '—') + '–' + esc(r.pEnd || '—') : '') + '</p>' +
        '<p class="sub">' + esc(r.assignedName || 'Sem responsável') + (r.deptName ? ' · ' + esc(r.deptName) : '') + (r.teamName ? ' · ' + esc(r.teamName) : '') + '</p>' +
        '<div class="row"><button class="btn sm" data-act="r-edit" data-id="' + esc(r.id) + '">' + ic('edit') + 'Editar</button><button class="btn sm" data-act="r-toggle" data-id="' + esc(r.id) + '">' + (r.active === false ? 'Reativar' : 'Pausar') + '</button><span style="flex:1"></span>' +
        (S.confirmDel === 'r' + r.id ? '<button class="btn danger solid sm" data-act="r-del-yes" data-id="' + esc(r.id) + '">Excluir</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="r-del" data-id="' + esc(r.id) + '" aria-label="Excluir rotina">' + ic('trash') + '</button>') + '</div></article>';
    }).join('') + '</div>';
  };
  /* Desempenho por funcionário (gestor/supervisor) */
  A.perfHtml = function (list, now) {
    var P = {};
    list.forEach(function (t) {
      var k = t.assignedName || 'Sem responsável', g = P[k] || (P[k] = { n: 0, done: 0, ok: 0, late: 0, open: 0, w: 0, p: 0, dw: 0, ret: 0 });
      g.n++; g.w += A.worked(t, now); g.p += A.paused(t, now);
      var dk = A.dl(t, now).k;
      if (t.status === 'done') { g.done++; g.dw += A.worked(t, now); } else g.open++;
      if (dk === 'done-ok') g.ok++; if (dk === 'done-late' || dk === 'overdue' || dk === 'late-start') g.late++;
      g.ret += (t.log || []).filter(function (x) { return x.a === 'devolveu para ajuste'; }).length;
    });
    var ks = Object.keys(P).sort(function (a, b) { return P[b].done - P[a].done || a.localeCompare(b, 'pt-BR'); });
    if (!ks.length) return '';
    return '<h3 class="sec-t">Desempenho por funcionário</h3><div class="table-wrap" style="margin-bottom:18px"><table><thead><tr><th>Funcionário</th><th>Tarefas</th><th>Concluídas</th><th>Em aberto</th><th>No prazo</th><th>Atrasos</th><th>Pontualidade</th><th>Trabalhado</th><th>Parado</th><th>Média/concluída</th><th>Devolvidas</th></tr></thead><tbody>' + ks.map(function (k) {
      var g = P[k], rate = g.ok + g.late ? Math.round(g.ok / (g.ok + g.late) * 100) : null;
      return '<tr><td><b>' + esc(k) + '</b></td><td class="num">' + g.n + '</td><td class="num">' + g.done + '</td><td class="num">' + g.open + '</td><td class="num">' + g.ok + '</td><td class="num">' + (g.late ? '<span class="pill bad">' + g.late + '</span>' : 0) + '</td><td class="num">' + (rate === null ? '—' : rate + '%') + '</td><td class="num">' + A.fmtDur(g.w) + '</td><td class="num">' + A.fmtDur(g.p) + '</td><td class="num">' + (g.done ? A.fmtDur(g.dw / g.done) : '—') + '</td><td class="num">' + g.ret + '</td></tr>';
    }).join('') + '</tbody></table></div>';
  };

  /* ---------- Campos personalizados ---------- */
  /* Formulário da tarefa configurável: ordem, rótulo, obrigatório, oculto e regras de data */
  A.FORM_ITEMS = [
    { k: 'title', def: 'O quê (título da tarefa)', req: true, lock: true }, { k: 'why', def: 'Por quê (objetivo)' }, { k: 'how', def: 'Como (método / passos)' },
    { k: 'team', def: 'Equipe' }, { k: 'dept', def: 'Departamento', adv: true }, { k: 'owner', def: 'Responsável' },
    { k: 'date', def: 'Data de início', req: true, lock: true, date: true }, { k: 'ps', def: 'Início previsto', req: true }, { k: 'de', def: 'Data do prazo', req: true }, { k: 'pe', def: 'Término previsto (hora)', req: true }
  ];
  A.formCfg = function () {
    var f = (S.ws.rules && S.ws.rules.form) || {}, items = f.items || {}, saved = (f.order || []).filter(function (k) { return A.FORM_ITEMS.some(function (b) { return b.k === k; }) || S.fields.some(function (x) { return x.id === k; }); });
    A.FORM_ITEMS.forEach(function (b) { if (saved.indexOf(b.k) < 0) saved.push(b.k); });
    S.fields.forEach(function (x) { if (saved.indexOf(x.id) < 0) saved.push(x.id); });
    return { order: saved, items: items };
  };
  A.formItem = function (k) {
    var b = A.FORM_ITEMS.filter(function (x) { return x.k === k; })[0] || {}, c = ((S.ws.rules && S.ws.rules.form && S.ws.rules.form.items) || {})[k] || {};
    var o = { k: k, def: b.def, lock: !!b.lock, label: (c.label || '').trim(), req: b.lock ? !!b.req : (c.req === undefined ? !!b.req : !!c.req), hide: b.lock ? false : !!c.hide };
    if (b.date) { o.allowPast = c.allowPast === undefined ? true : !!c.allowPast; o.maxDays = +c.maxDays || 0; }
    return o;
  };
  A.formHtml = function () {
    var FC = A.formCfg(), h = '<section class="card"><h3>Formulário da tarefa</h3><p class="sub" style="margin-bottom:10px">Defina a ordem, o nome, o que é obrigatório e o que aparece ao criar uma tarefa. Os campos que você criou abaixo também entram na ordem.</p><div class="fm-list">';
    FC.order.forEach(function (k, i) {
      var f = S.fields.filter(function (x) { return x.id === k; })[0], mv = '<span class="fm-mv"><button class="icon-btn" data-act="fm-up" data-id="' + esc(k) + '" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + ic('up') + '</button><button class="icon-btn" data-act="fm-down" data-id="' + esc(k) + '" aria-label="Descer"' + (i === FC.order.length - 1 ? ' disabled' : '') + '>' + ic('down') + '</button></span>';
      if (f) { h += '<div class="fm-row"><div class="fm-main"><b>' + esc(f.name) + '</b><span class="muted"> · campo criado · ' + esc(A.FTYPES[f.type] || f.type) + (f.required ? ' · obrigatório' : '') + '</span></div><button class="btn sm" data-act="f-edit" data-id="' + esc(f.id) + '">' + ic('edit') + 'Editar</button>' + mv + '</div>'; return; }
      var it = A.formItem(k); if (it.k === 'dept' && !A.deptsOn()) return;
      h += '<div class="fm-row"><div class="fm-main"><input type="text" data-fi="' + k + '" data-prop="label" maxlength="60" value="' + esc(it.label || it.def) + '" aria-label="Nome do campo ' + esc(it.def) + '"></div>' +
        (it.lock ? '<span class="muted fm-lock">sempre obrigatório</span>' : '<label class="fm-ck"><input type="checkbox" data-fi="' + k + '" data-prop="req"' + (it.req ? ' checked' : '') + '> Obrigatório</label><label class="fm-ck"><input type="checkbox" data-fi="' + k + '" data-prop="show"' + (it.hide ? '' : ' checked') + '> Mostrar</label>') + mv + '</div>';
      if (k === 'date') h += '<div class="fm-sub"><label class="fm-ck"><input type="checkbox" data-fi="date" data-prop="allowPast"' + (it.allowPast ? ' checked' : '') + '> Aceitar datas que já passaram</label><label class="fm-ck">Máximo de dias à frente <input type="number" min="0" max="3650" data-fi="date" data-prop="maxDays" value="' + (it.maxDays || '') + '" placeholder="sem limite" style="width:110px"></label></div>';
    });
    return h + '</div><div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="fm-reset">Voltar ao padrão</button></div></section>';
  };
  A.fieldsHtml = function () {
    var h = '<div class="page-h"><div><h1>Campos</h1><p>Crie as listas e os campos que você usa nas tarefas — como colunas de uma planilha.</p></div><button class="btn primary" data-act="f-new">' + ic('plus') + 'Novo campo</button></div>';
    h += '<div class="card" style="margin-bottom:14px"><p class="sub"><b>Exemplos:</b> “Tipo de serviço”, “Equipe responsável”, “Prioridade”, “Cidade”, “Nº do contrato”. O campo aparece no formulário da tarefa, nos filtros do dashboard, no relatório e no Excel. O <b>responsável</b> da tarefa é escolhido entre as pessoas cadastradas em Configurações &gt; Usuários.</p></div>';
    h += A.formHtml();
    if (!S.fields.length) return h + '<div class="empty"><h3>Nenhum campo criado</h3><p>Comece criando “Tipo de serviço”.</p><div class="row"><button class="btn primary" data-act="f-new">' + ic('plus') + 'Novo campo</button></div></div>';
    h += '<div class="fcards">';
    S.fields.forEach(function (f, i) {
      h += '<article class="card fcard"><h3>' + esc(f.name) + ' <span class="pill">' + A.FTYPES[f.type] + '</span>' + (f.required ? '<span class="pill warn">Obrigatório</span>' : '') + '</h3>' + (f.hint ? '<p class="sub">' + esc(f.hint) + '</p>' : '');
      if (f.type === 'list') {
        h += '<div class="opts">' + ((f.options || []).length ? f.options.map(function (o, j) { return '<span class="opt">' + esc(o) + '<button data-act="f-optdel" data-id="' + esc(f.id) + '" data-j="' + j + '" aria-label="Remover ' + esc(o) + '">' + ic('x') + '</button></span>'; }).join('') : '<span class="sub">Nenhuma opção ainda.</span>') + '</div>' +
          '<form class="add-opt" data-form="f-optadd" data-id="' + esc(f.id) + '"><input type="text" placeholder="Nova opção…" aria-label="Nova opção de ' + esc(f.name) + '"><button class="btn sm" type="submit">' + ic('plus') + 'Adicionar</button></form>';
      }
      h += '<div class="row" style="margin-top:12px"><button class="btn sm" data-act="f-edit" data-id="' + esc(f.id) + '">' + ic('edit') + 'Editar</button>' +
        '<button class="icon-btn" data-act="f-up" data-id="' + esc(f.id) + '" aria-label="Subir"' + (i === 0 ? ' disabled' : '') + '>' + ic('up') + '</button><button class="icon-btn" data-act="f-down" data-id="' + esc(f.id) + '" aria-label="Descer"' + (i === S.fields.length - 1 ? ' disabled' : '') + '>' + ic('down') + '</button>' +
        '<span style="flex:1"></span>' + (S.confirmDel === 'f' + f.id ? '<span class="muted">Excluir?</span><button class="btn danger solid sm" data-act="f-del-yes" data-id="' + esc(f.id) + '">Sim</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="f-del" data-id="' + esc(f.id) + '" aria-label="Excluir campo">' + ic('trash') + '</button>') + '</div></article>';
    });
    return h + '</div>';
  };

  /* ---------- Configurações ---------- */
  function sw(key, title, desc) {
    return '<div class="setting"><div class="tx"><b>' + title + '</b><span>' + desc + '</span></div><label class="switch"><input type="checkbox" data-pref="' + key + '"' + (A.prefs[key] ? ' checked' : '') + ' aria-label="' + esc(title) + '"><i></i></label></div>';
  }
  A.lookHtml = function () {
    var p = A.prefs, hasImg = !!p.bgImg, sel = p.bgPreset || '';
    var rg = function (k, lab, desc, min, max, def, unit) { var v = p[k] == null ? def : p[k]; return '<div class="setting"><div class="tx"><b>' + lab + '</b><span>' + desc + '</span></div><div class="ctl rng"><input type="range" data-pref="' + k + '" min="' + min + '" max="' + max + '" value="' + v + '" aria-label="' + lab + '"><span class="num" id="rv-' + k + '">' + v + unit + '</span></div></div>'; };
    var cl = function (k, lab, desc, def) { var v = /^#[0-9a-f]{6}$/i.test(p[k]) ? p[k] : def; return '<div class="setting"><div class="tx"><b>' + lab + '</b><span>' + desc + '</span></div><div class="ctl"><input type="color" data-pref="' + k + '" value="' + v + '" aria-label="' + lab + '">' + (p[k] ? '<button class="btn sm" data-act="look-reset" data-k="' + k + '">Padrão</button>' : '') + '</div></div>'; };
    return '<section class="card"><h3>Personalizar o visual</h3><p class="sub" style="margin-bottom:8px">Temas prontos</p><div class="look-row">' +
      A.LOOKS.map(function (l, i) { return '<button type="button" class="look" data-act="look-preset" data-i="' + i + '" aria-pressed="' + (p.accent === l.c && sel === l.bg && !hasImg) + '"><i style="background:' + (l.bg ? A.BG[l.bg] : l.c) + '"></i>' + l.n + '</button>'; }).join('') + '</div>' +
      '<p class="sub" style="margin-bottom:6px">Fundo</p><div class="look-row"><button type="button" class="look" data-act="bg-set" data-v="" aria-pressed="' + (!hasImg && !sel) + '"><i style="background:var(--bg)"></i>Sem fundo</button>' +
      Object.keys(A.BG).map(function (k) { return '<button type="button" class="look" data-act="bg-set" data-v="' + k + '" aria-pressed="' + (!hasImg && sel === k) + '"><i style="background:' + A.BG[k] + '"></i>' + A.BG_NAMES[k] + '</button>'; }).join('') +
      '<label class="look" for="bg-file" style="cursor:pointer"><i style="display:grid;place-items:center;background:var(--surface2)' + (hasImg ? ';background-image:url(' + "'" + esc(A.safeImg(p.bgImg)) + "'" + ')' : '') + '">' + (hasImg ? '' : ic('camera')) + '</i>' + (hasImg ? 'Sua foto' : 'Usar foto') + '</label><input type="file" id="bg-file" accept="image/*" hidden>' +
      (hasImg ? '<button type="button" class="look" data-act="bg-set" data-v=""><i style="display:grid;place-items:center;background:var(--surface2)">' + ic('trash') + '</i>Remover foto</button>' : '') + '</div>' +
      ((hasImg || sel) ? rg('bgDim', 'Clarear / escurecer o fundo', 'Ajuda a ler o texto sobre a imagem', 0, 85, 30, '%') + rg('bgBlur', 'Desfoque do fundo', 'Suaviza a foto', 0, 20, 0, 'px') : '') +
      rg('glass', 'Transparência dos cartões', '100% = sólidos; menos deixa o fundo aparecer', 60, 100, (hasImg || sel) ? 90 : 100, '%') +
      cl('cardColor', 'Cor das janelas e cartões', 'Fundo dos cartões e janelas', '#FFFFFF') + cl('barColor', 'Cor da barra superior', 'Padrão: cor de destaque', p.accent || '#0A7C86') + cl('pageColor', 'Cor do fundo da página', 'Aparece quando não há foto', '#F3F6F7') +
      rg('radius', 'Arredondamento dos cantos', 'De retos a bem redondos', 6, 24, 14, 'px') +
      '<div class="row" style="margin-top:8px"><button class="btn sm" data-act="look-reset" data-k="all">Restaurar visual padrão</button></div></section>';
  };
  var SWATCH = ['#0A7C86', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#334155'];
  A.settingsHtml = function () {
    var p = A.prefs, g = A.isGestor();
    var h = '<div class="page-h"><div><h1>Configurações</h1><p>Deixe o sistema do seu jeito.</p></div></div><div class="settings">';
    h += '<section class="card"><h3>Aparência</h3><div class="setting"><div class="tx"><b>Tema</b><span>Claro, escuro ou igual ao aparelho</span></div><div class="seg">' + [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Auto']].map(function (x) { return '<button data-act="pref" data-k="theme" data-v="' + x[0] + '" aria-pressed="' + (p.theme === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Cor de destaque</b><span>Cabeçalho e botões principais</span></div><div class="ctl"><div class="swatches">' + SWATCH.map(function (c) { return '<button class="sw" style="background:' + c + '" data-act="pref" data-k="accent" data-v="' + c + '" aria-pressed="' + (p.accent.toLowerCase() === c.toLowerCase()) + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div><input type="color" data-pref="accent" value="' + esc(p.accent) + '" aria-label="Escolher outra cor"></div></div>' +
      '<div class="setting"><div class="tx"><b>Cor do botão de notificações</b><span>Padrão: branco</span></div><div class="ctl"><input type="color" data-pref="bell" value="' + esc(p.bell) + '" aria-label="Cor do sino"><button class="btn sm" data-act="pref" data-k="bell" data-v="#FFFFFF">Branco</button></div></div>' +
      sw('compact', 'Modo compacto', 'Menos espaço entre os itens — cabe mais na tela') +
      '<div class="setting"><div class="tx"><b>Tamanho da letra</b><span>Aumente se estiver difícil de ler</span></div><div class="seg">' + [['small', 'Pequena'], ['normal', 'Normal'], ['large', 'Grande'], ['xl', 'Maior']].map(function (o) { return '<button type="button" data-act="pref" data-k="fontSize" data-v="' + o[0] + '" aria-pressed="' + ((A.prefs.fontSize || 'normal') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Tipo de letra</b><span>O jeito das letras no sistema</span></div><div class="seg">' + [['padrao', 'Moderna'], ['classica', 'Clássica'], ['redonda', 'Arredondada']].map(function (o) { return '<button type="button" data-act="pref" data-k="fontFace" data-v="' + o[0] + '" aria-pressed="' + ((A.prefs.fontFace || 'padrao') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Espessura dos ícones</b><span>Ícones mais finos ou mais fortes</span></div><div class="seg">' + [['thin', 'Finos'], ['normal', 'Normais'], ['bold', 'Grossos']].map(function (o) { return '<button type="button" data-act="pref" data-k="iconW" data-v="' + o[0] + '" aria-pressed="' + ((A.prefs.iconW || 'normal') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Estilo do visual</b><span>Novo: barra flutuante embaixo e cantos mais redondos. Clássico: o visual de antes.</span></div><div class="seg">' + [['novo', 'Novo'], ['classic', 'Clássico']].map(function (o) { return '<button type="button" data-act="layout" data-v="' + o[0] + '"' + ' aria-pressed="' + ((A.prefs.layout === 'classic' ? 'classic' : 'novo') === o[0]) + '"' + '>' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Barra de navegação</b><span>Acompanha: fica sempre visível. Estática: rola junto com a página.</span></div><div class="seg">' + [['follow', 'Acompanha'], ['static', 'Estática']].map(function (o) { return '<button type="button" data-act="nav-mode" data-v="' + o[0] + '" aria-pressed="' + ((p.navMode || 'follow') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div></section>';
    h += A.lookHtml();
    if (g) h += '<section class="card"><h3>Manutenção dos dados</h3><div class="setting"><div class="tx"><b>Verificar e limpar dados soltos</b><span>Acha tarefas de usuários que já foram excluídos, comentários/fotos sem tarefa e vínculos quebrados.</span></div><button type="button" class="btn sm" data-act="orph-check">Verificar</button></div><div id="orph-out" class="note" style="margin-top:8px"></div></section>';
    h += '<section class="card"><h3>Segurança</h3><div class="setting"><div class="tx"><b>Sair sozinho por inatividade</b><span>Encerra a sessão neste aparelho se ninguém mexer. Protege quem esquece o sistema aberto.</span></div><div class="ctl"><select data-pref="idleMin" aria-label="Sair por inatividade">' + [[0, 'Nunca'], [15, '15 minutos'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas']].map(function (o) { return '<option value="' + o[0] + '"' + ((+p.idleMin || 0) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></div><p class="sub" style="margin-top:8px">Proteções ativas: senhas com no mínimo 8 caracteres, bloqueio temporário após várias tentativas de login, dados validados no banco e política de segurança do navegador (CSP).</p></section>';
    h += '<section class="card"><h3>Notificações</h3><div class="setting"><div class="tx"><b>Avisar antes do prazo</b><span>Tarefa aparece como “vencendo” neste tempo</span></div><select data-pref="warnMin" style="width:auto">' + [5, 10, 15, 30, 60, 120].map(function (m) { return '<option value="' + m + '"' + (p.warnMin === m ? ' selected' : '') + '>' + (m >= 60 ? m / 60 + ' h' : m + ' min') + '</option>'; }).join('') + '</select></div>' +
      '<div class="setting"><div class="tx"><b>Avisos do navegador</b><span id="perm-txt">' + A.permText() + '</span></div><button class="btn sm" data-act="n-perm">' + (p.browserNotify ? 'Desligar' : 'Ativar') + '</button></div>' +
      (DB.pushReady ? '<div class="setting"><div class="tx"><b>Avisos no celular (com o app fechado)</b><span id="push-txt">Verificando…</span></div><button class="btn sm" id="push-btn" data-act="push-toggle" disabled>…</button></div>' : '<div class="setting"><div class="tx"><b>Avisos no celular (com o app fechado)</b><span>Indisponível no momento.</span></div></div>') +
      sw('sound', 'Som ao receber aviso', 'Um “bip” curto quando algo atrasar ou estiver vencendo') +
      '<div class="setting"><div class="tx"><b>Quais avisos quero receber</b><span>Escolha o que chega no sino e no celular.</span></div></div>' +
      sw('n_atrib', 'Quando me passarem uma tarefa', 'Aviso de tarefa nova ou atribuída a você') +
      sw('n_coment', 'Quando comentarem', 'Comentários nas suas tarefas') +
      sw('n_check', 'Mudanças no checklist', 'Itens marcados ou adicionados') +
      sw('n_outros', 'Outras atualizações', 'Qualquer outra mudança nas suas tarefas') + '</section>';
    h += '<section class="card"><h3>Suporte</h3><div class="setting"><div class="tx"><b>Precisa de ajuda?</b><span>Fale com o suporte: <a href="tel:' + esc(String(window.SUPPORT_PHONE || '(71) 98475-6524').replace(/[^\d+]/g, '')) + '"><b>' + esc(window.SUPPORT_PHONE || '(71) 98475-6524') + '</b></a></span></div></div></section>';
    if (DB.mode === 'supabase') h += '<section class="card"><h3>Sincronização (uso sem internet)</h3><div class="setting"><div class="tx"><b>Quando a internet voltar</b><span>O que você fez sem conexão fica guardado no aparelho. Escolha se o sistema pergunta antes de enviar ou envia sozinho.</span></div><select data-pref="syncMode" style="width:auto" aria-label="Modo de sincronização">' + [['ask', 'Perguntar antes de enviar'], ['auto', 'Enviar automaticamente']].map(function (o) { return '<option value="' + o[0] + '"' + ((p.syncMode || 'ask') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="setting"><div class="tx"><b>Perguntar depois de</b><span>Tempo de espera, depois que a internet voltar, até aparecer a pergunta. Se tocar em “Depois”, ela volta após esse tempo.</span></div><select data-pref="syncAskMin" style="width:auto" aria-label="Tempo até perguntar">' + [[0, 'Na hora'], [1, '1 minuto'], [5, '5 minutos'], [15, '15 minutos'], [30, '30 minutos']].map(function (o) { return '<option value="' + o[0] + '"' + ((p.syncAskMin == null ? 0 : p.syncAskMin) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></section>';
    h += '<section class="card"><h3>Cronômetro das tarefas</h3><div class="setting"><div class="tx"><b>Como mostrar o tempo</b><span>Vale para o contador, o tempo previsto e os totais. Salva sozinho ao escolher. Exemplo: <b>' + A.fmtDur(((2 * 24 + 1) * 3600 + 30 * 60) * 1000) + '</b></span></div><select data-pref="timeFmt" style="width:auto" aria-label="Formato do cronômetro">' + [['clock', 'Relógio — 99:15:42'], ['full', 'Por extenso — 4 dias 3 h 15 min 42 s'], ['both', 'Os dois']].map(function (o) { return '<option value="' + o[0] + '"' + ((p.timeFmt || 'clock') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div></section>' +
    '<section class="card"><h3>Deixar mais limpo</h3>' + sw('greet', 'Saudação e frase do dia', 'Mostra “Bom dia” e uma frase motivacional no começo') + sw('cardMeta', 'Mostrar horários nos cartões', 'Previsto, início, fim e pausas') + sw('cardChips', 'Mostrar campos personalizados nos cartões', 'As etiquetas dos campos que você criou') + sw('celebrate', 'Comemorar ao concluir', 'Uma chuva de confetes quando você termina uma tarefa') + sw('showWhy', 'Mostrar “Por quê” nos cartões', 'O objetivo da tarefa') + sw('showHow', 'Mostrar “Como” nos cartões', 'O método ou passos') + sw('showHist', 'Mostrar histórico de tempo', 'Pausas e trechos trabalhados') + sw('hideDone', 'Esconder concluídas na lista', 'Elas continuam nos relatórios') + sw('confirm', 'Pedir confirmação nas ações', 'Mostra um aviso antes de salvar, iniciar, aprovar, mudar perfis ou regras. Exclusões sempre pedem confirmação') +
      '<div class="setting"><div class="tx"><b>Tela inicial</b><span>Onde o sistema abre</span></div><select data-pref="startView" style="width:auto"><option value="hoje"' + (p.startView === 'hoje' ? ' selected' : '') + '>Hoje</option><option value="tarefas"' + (p.startView === 'tarefas' ? ' selected' : '') + '>Tarefas</option><option value="dashboard"' + (p.startView === 'dashboard' ? ' selected' : '') + '>Dashboard</option><option value="relatorios"' + (p.startView === 'relatorios' ? ' selected' : '') + '>Relatórios</option></select></div></section>';
    h += '<section class="card"><h3>Minha marca</h3><p class="sub" style="margin-bottom:8px">A logo e o nome da empresa ficam em “Empresa” (para o gestor). Aqui você escolhe como eles aparecem.</p>' +
      '<div class="setting"><div class="tx"><b>Letra do nome da empresa</b><span>O estilo do nome no topo, ao lado da logo</span></div><select data-pref="brandFont" style="width:auto">' + A.BRAND_FONTS.map(function (f) { return '<option value="' + f + '"' + ((A.prefs.brandFont || 'Poppins') === f ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' +
      '<div class="setting"><div class="tx"><b>Formato da logo</b><span>Como a logo aparece no topo: solta, dentro de uma caixinha ou redonda.</span></div><div class="seg">' + [['none', 'Solta'], ['box', 'Caixinha'], ['round', 'Redonda']].map(function (o) { return '<button type="button" data-act="logo-style" data-v="' + o[0] + '" aria-pressed="' + ((['none', 'box', 'round'].indexOf(A.prefs.logoStyle) >= 0 ? A.prefs.logoStyle : 'none') === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Capa da saudação</b><span>Uma foto de fundo no cartão “Bom dia”</span></div><div class="ctl"><label class="btn sm" for="greet-cover" style="cursor:pointer">' + (p.greetCover ? 'Trocar foto' : 'Escolher foto') + '</label><input type="file" id="greet-cover" accept="image/*" class="sr">' + (p.greetCover ? '<button type="button" class="btn sm" data-act="greet-cover-del">Remover</button>' : '') + '</div></div>' +
      sw('teamColor', 'Cor por equipe nos cartões', 'Uma faixa colorida no topo do cartão, uma cor para cada equipe') + '</section>';
    var navAll = A.navItems().filter(function (n) { return n[0] !== 'config' && n[0] !== 'novidades'; }), curPk = A.chromeHtml && (function () { var pk = (p.navPick || []).filter(function (id) { return navAll.some(function (n) { return n[0] === id; }); }); navAll.forEach(function (n) { if (pk.length < 3 && pk.indexOf(n[0]) < 0) pk.push(n[0]); }); return pk.slice(0, 3); })();
    h += '<section class="card"><h3>Barra de baixo</h3>' + [0, 1, 2].map(function (i) { return '<div class="setting"><div class="tx"><b>Atalho ' + (i + 1) + '</b><span>' + ['Primeiro', 'Segundo', 'Terceiro'][i] + ' botão da barra (celular)</span></div><select data-navpick="' + i + '" style="width:auto">' + navAll.map(function (n) { return '<option value="' + n[0] + '"' + (curPk[i] === n[0] ? ' selected' : '') + '>' + n[1] + '</option>'; }).join('') + '</select></div>'; }).join('') + sw('navLabels', 'Mostrar o nome embaixo dos ícones', 'Desligue para deixar só os ícones') + '</section>';
    if (g) {
      h += '<section class="card"><h3>Empresa</h3><div class="row" style="margin-bottom:10px"><div class="logo-prev">' + (S.ws.logo ? '<img src="' + esc(A.safeImg(S.ws.logo)) + '" alt="">' : esc((S.ws.name || 'A').charAt(0).toUpperCase())) + '</div><div style="flex:1;min-width:140px"><label class="lab" for="ws-name">Nome</label><input type="text" id="ws-name" value="' + esc(S.ws.name || '') + '"></div></div>' +
        '<div class="row"><button class="btn sm" data-act="ws-save">Salvar nome</button><label class="btn sm" for="ws-logo" style="cursor:pointer">Enviar e ajustar logo</label><input type="file" id="ws-logo" accept="image/*" class="sr">' + (S.ws.logo ? '<button class="btn sm ghost danger" data-act="ws-logo-del">Remover logo</button>' : '') + '</div></section>';
      var R = A.rules();
      function rsw(k, title, desc) { return '<div class="setting"><div class="tx"><b>' + title + '</b><span>' + desc + '</span></div><label class="switch"><input type="checkbox" data-rule="' + k + '"' + (R[k] ? ' checked' : '') + ' aria-label="' + esc(title) + '"><i></i></label></div>'; }
      if (A.adv()) h += '<section class="card"><h3>Regras e permissões</h3><p class="sub" style="margin-bottom:6px">Gestor vê tudo. Supervisor vê o departamento dele. Funcionário vê só o que é dele (ou do departamento, se você marcar isso no departamento).</p>' + rsw('empDash', 'Funcionário vê o Dashboard', 'Desligado: a aba Dashboard some para funcionários') + rsw('empReports', 'Funcionário vê Relatórios', 'Mostra só as tarefas que ele pode ver') + rsw('requireAccept', 'Responsável precisa aceitar', 'Quem recebe a tarefa escolhe Aceitar ou Recusar (com motivo) antes de iniciar') +
        rsw('requireApproval', 'Conferência ao concluir', 'Quando um funcionário conclui, a tarefa vai para “Em conferência” e o gestor/supervisor aprova ou devolve') +
        rsw('dateJustify', 'Justificar mudança de prazo', 'Funcionário precisa explicar ao alterar a data ou hora do prazo (fica no histórico)') +
        rsw('empCreate', 'Funcionário pode criar tarefas', 'Ele só cria tarefas para si mesmo') + rsw('empEdit', 'Funcionário pode editar tarefas', 'Desligado: ele só inicia, pausa, conclui, marca o checklist, comenta e anexa fotos; título, prazo e demais campos ficam com gestor e supervisor') + rsw('empDup', 'Funcionário pode duplicar tarefas', 'Desligado: só gestor e supervisor duplicam') + rsw('empDelete', 'Funcionário pode excluir as que criou', 'Desligado: só gestor e supervisor excluem') + '</section>';
      h += '<section class="card"><h3>Motivos de pausa</h3><p class="sub" style="margin-bottom:10px">Lista que aparece quando alguém pausa uma tarefa. Os relatórios somam o tempo parado por motivo. Há sempre a opção “Outro motivo” para texto livre.</p><div class="opts">' + (A.pauseReasons().length ? A.pauseReasons().map(function (o, j) { return '<span class="opt">' + esc(o) + '<button data-act="pr-del" data-j="' + j + '" aria-label="Remover ' + esc(o) + '">' + ic('x') + '</button></span>'; }).join('') : '<span class="sub">Nenhum motivo — só “Outro motivo”.</span>') + '</div>' +
        '<form class="add-opt" data-form="pr-add"><input type="text" maxlength="60" placeholder="Novo motivo… ex.: Aguardando peça" aria-label="Novo motivo de pausa"><button class="btn sm" type="submit">' + ic('plus') + 'Adicionar</button></form>' +
        (Array.isArray(S.ws.pauseReasons) ? '<div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="pr-reset">Restaurar lista padrão</button></div>' : '') + '</section>';
      h += '<section class="card"><h3>Modo de uso</h3><p class="sub" style="margin-bottom:10px">Escolha como o sistema funciona para você.</p><div class="mode-opt"><button data-act="mode" data-v="comum" aria-pressed="' + !A.adv() + '"><b>Comum</b><span>Uso pessoal ou time pequeno: só tarefas, prazos, pausas e relatórios. Sem departamentos, supervisor, aceite ou conferência.</span></button><button data-act="mode" data-v="avancado" aria-pressed="' + A.adv() + '"><b>Avançado</b><span>Para empresas: departamentos, supervisor, aceite e conferência de tarefas, regras, rotinas, quadro e desempenho por funcionário.</span></button></div></section>';
      if (A.adv()) h += '<section class="card"><h3>Departamentos</h3>' + A.deptBlock().replace('class="card" style="margin-bottom:18px"', 'style=""') + '</section>';
      h += '<section class="card"><h3>Usuários</h3><div class="users">' + S.members.slice().sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt-BR'); }).map(function (m) {
        var me = m.uid === S.me.uid;
        return '<div class="user">' + A.avHtml(m.name, m.uid) + '<div class="tx"><b>' + esc(m.name) + (me ? ' (você)' : '') + '</b><span>' + esc(m.email) + '</span></div>' +
          (me ? '<span class="pill">Gestor</span>' : '<select data-role="' + esc(m.uid) + '" style="width:auto" aria-label="Perfil de ' + esc(m.name) + '">' + [['tecnico', 'Funcionário'], ['supervisor', 'Supervisor'], ['gestor', 'Gestor']].filter(function (r) { return r[0] !== 'supervisor' || A.adv() || m.role === 'supervisor'; }).map(function (r) { return '<option value="' + r[0] + '"' + (m.role === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select>' +
            (A.deptsOn() ? '<select data-udept="' + esc(m.uid) + '" style="width:auto" aria-label="Departamento de ' + esc(m.name) + '"><option value="">Sem depto.</option>' + S.departments.map(function (d) { return '<option value="' + esc(d.id) + '"' + (m.dept === d.id ? ' selected' : '') + '>' + esc(d.name) + '</option>'; }).join('') + '</select>' : '') +
            (S.confirmDel === 'u' + m.uid ? '<button class="btn danger solid sm" data-act="u-del-yes" data-id="' + esc(m.uid) + '">Remover</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="u-del" data-id="' + esc(m.uid) + '" aria-label="Remover usuário">' + ic('trash') + '</button>')) + '</div>';
      }).join('') + '</div>' + (S.invites.length ? '<div class="sub" style="margin:4px 0 6px"><b>Convites pendentes</b> — a pessoa entra com o e-mail e a senha provisória e cria a própria senha no primeiro acesso.</div><div class="users">' + S.invites.map(function (i) { return '<div class="user">' + A.avHtml(i.name, '') + '<div class="tx"><b>' + esc(i.name || i.email) + '</b><span>' + esc(i.email) + ' · ' + A.roleName(i.role) + (i.dept ? ' · ' + esc(A.deptName(i.dept)) : '') + ' · aguardando</span></div>' + (i.tmp ? '<button class="btn sm" data-act="inv-copy" data-id="' + esc(i.id) + '">Ver acesso</button>' : '') + (S.confirmDel === 'i' + i.id ? '<button class="btn danger solid sm" data-act="inv-del-yes" data-id="' + esc(i.id) + '">Cancelar convite</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="inv-del" data-id="' + esc(i.id) + '" aria-label="Cancelar convite">' + ic('trash') + '</button>') + '</div>'; }).join('') + '</div>' : '') + '<button class="btn" data-act="u-new">' + ic('plus') + 'Cadastrar usuário</button><p class="sub" style="margin-top:8px"><b>Gestor</b> vê e edita tudo e cria campos. <b>Funcionário</b> vê e edita só as tarefas dele (as que criou, as atribuídas a ele e as da equipe dele ainda sem responsável).</p></section>';
    }
    if (A.isGestor()) h += '<section class="card"><h3>Tipo de negócio</h3><p class="sub" style="margin-bottom:10px">' + (A.nicheName() ? 'Atual: <b>' + esc(A.nicheName()) + '</b>. ' : '') + 'Cada tipo traz campos, motivos de pausa e rotinas prontas para o seu dia a dia.</p><div class="row"><button class="btn sm" data-act="niche-open">' + (A.nicheName() ? 'Trocar tipo de negócio' : 'Escolher tipo de negócio') + '</button></div></section>';
    h += '<section class="card"><h3>Ajuda</h3><div class="row"><button class="btn sm" data-act="tour-start">' + ic('play') + 'Refazer o tour</button><button class="btn sm" data-act="help-open">' + ic('help') + 'Abrir a ajuda</button></div></section>';
    if (A.adv() && A.isSup() && A.myDept()) h += A.myTeamHtml();
    h += A.delCardHtml();
    h += '<section class="card"><h3>Dados</h3><div class="setting"><div class="tx"><b>Exportar tudo para Excel</b><span>Resumo, tarefas e pausas em um arquivo .xlsx</span></div><button class="btn sm primary" data-act="xlsx-all">' + ic('download') + 'Exportar</button></div>' +
      (g ? '<div class="setting"><div class="tx"><b>Carregar exemplos</b><span>Cria tarefas de exemplo para conhecer o sistema</span></div><button class="btn sm" data-act="seed">Carregar</button></div>' : '') + '</section>';
    h += '<section class="card"><h3>Minha conta</h3><div class="user" style="margin-bottom:10px">' + A.avHtml(S.me.name, S.me.uid, 'lg') + '<div class="tx"><b>' + esc(S.me.name) + '</b><span>' + esc(S.me.email) + ' · ' + A.roleName(S.me.role) + '</span></div></div><div class="row" style="margin-bottom:10px"><label class="btn sm" for="me-photo" style="cursor:pointer">' + ic('camera') + (A.prefs.photo ? 'Trocar foto' : 'Adicionar foto') + '</label><input type="file" id="me-photo" accept="image/*" class="sr">' + (A.prefs.photo ? '<button class="btn sm ghost danger" data-act="me-photo-del">Remover foto</button>' : '') + '</div>' +
      '<div class="row"><button class="btn" id="install-btn2" data-act="install"' + (S.installEvt ? '' : ' hidden') + '>Instalar como aplicativo</button><button class="btn danger" data-act="logout">' + ic('logout') + 'Sair</button></div>' +
      '<p class="sub" style="margin-top:10px">Para instalar no iPhone: abra no Safari &gt; Compartilhar &gt; “Adicionar à Tela de Início”. No Android/Chrome: menu &gt; “Instalar app”.</p></section>';
    return h + '</div>';
  };
  /* Configurações em gavetas (cada bloco abre e fecha), agrupadas por assunto */
  var SET_GROUPS = [
    ['Visual', 'Cores, tema e aparência', ['Aparência', 'Minha marca', 'Personalizar o visual', 'Barra de baixo', 'Deixar mais limpo', 'Cronômetro das tarefas']],
    ['Avisos e internet', 'Notificações e uso sem internet', ['Notificações', 'Sincronização (uso sem internet)']],
    ['Empresa e pessoas', 'Quem usa e como funciona', ['Empresa', 'Usuários', 'Minha equipe', 'Departamentos', 'Regras e permissões', 'Motivos de pausa', 'Modo de uso', 'Tipo de negócio']],
    ['Segurança e dados', 'Senhas, exportação e conta', ['Segurança', 'Senha de exclusão', 'Manutenção dos dados', 'Dados', 'Minha conta']],
    ['Ajuda e versão', 'Suporte, tour e atualizações', ['Versão e atualizações', 'Suporte', 'Ajuda']]
  ];
  var SET_DESC = { 'Minha marca': 'Logo, letra, capa e cor por equipe',  'Barra de baixo': 'Escolha os atalhos do celular',  'Aparência': 'Tema claro/escuro, cor e barra', 'Personalizar o visual': 'Temas prontos, fundo e cantos', 'Deixar mais limpo': 'Esconder o que você não usa', 'Cronômetro das tarefas': 'Como mostrar o tempo', 'Notificações': 'Prazo, som, celular e quais avisos receber', 'Sincronização (uso sem internet)': 'O que fazer quando a internet voltar', 'Empresa': 'Nome e logo', 'Usuários': 'Perfis e departamentos', 'Departamentos': 'Setores da empresa', 'Regras e permissões': 'O que cada perfil pode fazer', 'Motivos de pausa': 'Lista usada ao pausar', 'Modo de uso': 'Comum ou Avançado', 'Tipo de negócio': 'Campos e rotinas prontas', 'Segurança': 'Sair sozinho por inatividade', 'Senha de exclusão': 'Proteção ao excluir', 'Manutenção dos dados': 'Limpar dados soltos', 'Dados': 'Exportar para Excel', 'Minha conta': 'Seus dados e sair', 'Versão e atualizações': 'Ver novidades e verificar', 'Suporte': 'Fale com a gente', 'Ajuda': 'Tour guiado e ajuda' };
  var _setHtml = A.settingsHtml;
  A.settingsHtml = function () {
    var raw = _setHtml(), k = raw.indexOf('<div class="settings">'), head = raw.slice(0, k), body = raw.slice(k + 22, raw.lastIndexOf('</div>'));
    var cards = {}, order = [];
    body = body.replace(/<section class="card"><h3>([\s\S]*?)<\/h3>([\s\S]*?)<\/section>/g, function (m, t, inner) { var key = t.replace(/<[^>]+>/g, '').split(' · ')[0].trim(); cards[key] = { t: t, inner: inner }; order.push(key); return ''; });
    cards['Versão e atualizações'] = { t: 'Versão e atualizações', inner: '<div class="setting"><div class="tx"><b>Você está na versão v' + esc(A.VERSION) + '</b><span>' + (A.updAvailable && A.updAvailable() ? 'Tem versão nova disponível.' : 'Seu sistema está atualizado.') + '</span></div><div class="ctl"><a class="btn sm' + (A.updAvailable && A.updAvailable() ? ' primary' : '') + '" href="#novidades">Ver novidades</a></div></div>' }; order.push('Versão e atualizações');
    var open = S.setOpen || (S.setOpen = {}), used = {}, out = '', n = 0;
    var det = function (key) { var c = cards[key]; used[key] = 1; var o = open[key] != null ? open[key] : (key === 'Aparência' && !Object.keys(open).length); return '<details class="card set-d" data-k="' + esc(key) + '"' + (o ? ' open' : '') + '><summary><span class="set-t"><b>' + c.t + '</b><small>' + esc(SET_DESC[key] || '') + '</small></span><span class="set-ch">' + ic('chev') + '</span></summary><div class="set-b">' + c.inner + '</div></details>'; };
    SET_GROUPS.forEach(function (g) { var ks = g[2].filter(function (x) { return cards[x]; }); if (!ks.length) return; out += '<h2 class="set-g">' + g[0] + '<small>' + g[1] + '</small></h2><div class="set-l">' + ks.map(det).join('') + '</div>'; });
    var rest = order.filter(function (x) { return !used[x]; }); if (rest.length) out += '<h2 class="set-g">Outros</h2><div class="set-l">' + rest.map(det).join('') + '</div>';
    return head + '<div class="settings set-acc">' + body + out + '</div>';
  };
  /* Supervisor: usuários do próprio departamento */
  A.myTeamHtml = function () {
    var md = A.myDept(), L = S.members.filter(function (m) { return m.dept === md && m.uid !== S.me.uid; }).sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt-BR'); });
    var inv = S.invites.filter(function (i) { return i.dept === md; });
    var h = '<section class="card"><h3>Minha equipe' + (A.deptName(md) ? ' · ' + esc(A.deptName(md)) : '') + '</h3><p class="sub" style="margin-bottom:10px">Funcionários do seu departamento. Você convida e remove; perfis e outros departamentos ficam com o gestor.</p><div class="users">' +
      (L.length ? L.map(function (m) {
        return '<div class="user">' + A.avHtml(m.name, m.uid) + '<div class="tx"><b>' + esc(m.name) + '</b><span>' + esc(m.email) + ' · ' + A.roleName(m.role) + '</span></div>' +
          (m.role === 'tecnico' ? (S.confirmDel === 'u' + m.uid ? '<button class="btn danger solid sm" data-act="u-del-yes" data-id="' + esc(m.uid) + '">Remover</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="u-del" data-id="' + esc(m.uid) + '" aria-label="Remover usuário">' + ic('trash') + '</button>') : '') + '</div>';
      }).join('') : '<p class="sub">Ninguém no seu departamento ainda.</p>') + '</div>' +
      (inv.length ? '<div class="sub" style="margin:8px 0 6px"><b>Convites pendentes</b></div><div class="users">' + inv.map(function (i) {
        return '<div class="user">' + A.avHtml(i.name, '') + '<div class="tx"><b>' + esc(i.name || i.email) + '</b><span>' + esc(i.email) + ' · aguardando o primeiro acesso</span></div><button class="btn sm" data-act="inv-copy" data-id="' + esc(i.id) + '">Ver acesso</button>' +
          (S.confirmDel === 'i' + i.id ? '<button class="btn danger solid sm" data-act="inv-del-yes" data-id="' + esc(i.id) + '">Cancelar convite</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="inv-del" data-id="' + esc(i.id) + '" aria-label="Cancelar convite">' + ic('trash') + '</button>') + '</div>';
      }).join('') + '</div>' : '') +
      '<div class="row" style="margin-top:10px"><button class="btn primary sm" data-act="u-new">' + ic('plus') + 'Cadastrar funcionário' + '</button></div></section>';
    return h;
  };
  /* Senha de exclusão (só gestor e quem o gestor liberar) */
  A.delCardHtml = function () {
    var d = S.del; if (!d || !(A.isGestor() || d.canView)) return '';
    var g = A.isGestor();
    var h = '<section class="card"><h3>Senha de exclusão</h3><p class="sub" style="margin-bottom:10px">' + (g ? 'Com a senha definida, toda exclusão (tarefas, pessoas, equipes, campos, departamentos, rotinas, usuários, fotos, comentários e motivos de pausa) pede esta senha. Só você e quem você liberar abaixo conseguem vê-la.' : 'Esta é a senha pedida em qualquer exclusão. O gestor liberou você para vê-la.') + '</p>' +
      '<div class="pw-row"><input type="password" id="dpw-input" value="' + esc(d.pass || '') + '"' + (g ? '' : ' readonly') + ' autocomplete="new-password" placeholder="' + (g ? 'Defina a senha (mín. 4 caracteres)' : '') + '" aria-label="Senha de exclusão"><button type="button" class="icon-btn" data-act="dpw-eye" aria-label="Mostrar ou ocultar a senha">' + ic('eye') + '</button></div>';
    if (g) {
      var others = S.members.filter(function (m) { return m.role !== 'gestor'; }), vw = d.viewers || [];
      h += '<div class="sub" style="margin:12px 0 6px"><b>Quem pode ver a senha</b> (além de você)</div>' + (others.length ? '<div class="pick" style="display:flex;flex-wrap:wrap;gap:6px">' + others.map(function (m) {
        return '<label class="pick-i"><input type="checkbox" data-dv="' + esc(m.uid) + '"' + (vw.indexOf(m.uid) >= 0 ? ' checked' : '') + '> <span>' + esc(m.name) + ' · ' + A.roleName(m.role) + '</span></label>';
      }).join('') + '</div>' : '<p class="sub">Nenhum outro usuário ainda.</p>') +
        '<div class="row" style="margin-top:12px"><button class="btn primary sm" data-act="dpw-save">Salvar senha</button>' + (d.has ? '<button class="btn sm" data-act="dpw-off">Remover senha</button>' : '') + '</div>';
    }
    return h + '</section>';
  };
  A.permText = function () {
    if (!window.Notification) return 'Este navegador não oferece avisos.';
    if (Notification.permission === 'denied') return 'Bloqueado no navegador — libere nas permissões do site.';
    return A.prefs.browserNotify && Notification.permission === 'granted' ? 'Ligado — avisa enquanto o app estiver aberto.' : 'Receba um aviso do sistema quando algo atrasar.';
  };
})();
