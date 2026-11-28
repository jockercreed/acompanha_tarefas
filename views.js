/* Telas (apenas montagem de HTML a partir do estado S). Ações e eventos ficam em main.js */
(function () {
  'use strict';
  var A = window.A, esc = A.esc, ic = A.ic;

  var S = A.S = {
    me: null, wid: null, ws: {}, tasks: [], fields: [], members: [], teams: [], people: [], ready: {},
    view: 'tarefas', f: { q: '', status: 'all', period: 'month' }, dash: { period: 'week', group: 'owner' },
    rep: { from: '', to: '', group: 'owner' }, invites: [], focus: null, confirmDel: null, notifTab: 'late', authMode: 'in', installEvt: null
  };
  A.roster = function () {
    var r = S.members.map(function (m) { return { id: m.uid, name: m.name || m.email, login: true, role: m.role }; })
      .concat(S.people.map(function (p) { return { id: p.id, name: p.name, login: false, job: p.job || '', phone: p.phone || '' }; }));
    return r.sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); });
  };
  A.teamMembers = function (t) { var ids = t.memberIds || []; return A.roster().filter(function (r) { return ids.indexOf(r.id) >= 0; }); };
  A.isGestor = function () { return !!(S.me && S.me.role === 'gestor'); };
  A.DEFAULT_REASONS = ['Almoço', 'Falta de material', 'Aguardando cliente', 'Deslocamento', 'Problema no equipamento', 'Chuva / clima', 'Outra urgência'];
  A.pauseReasons = function () { return Array.isArray(S.ws.pauseReasons) ? S.ws.pauseReasons : A.DEFAULT_REASONS; };
  A.roleName = function (r) { return r === 'gestor' ? 'Gestor' : 'Funcionário'; };
  /* O gestor vê tudo; o funcionário só o que criou, o que é dele e o das equipes dele ainda sem responsável */
  A.canSee = function (t) {
    if (A.isGestor() || !S.me) return true;
    if (t.createdBy === S.me.uid || t.assignedTo === S.me.uid) return true;
    if (t.assignedTo) return false;
    var tm = t.teamId && S.teams.filter(function (x) { return x.id === t.teamId; })[0];
    return !!(tm && (tm.memberIds || []).indexOf(S.me.uid) >= 0);
  };
  A.canEdit = function (t) { return A.isGestor() || t.createdBy === S.me.uid || t.assignedTo === S.me.uid; };

  /* ---------- Login ---------- */
  A.authHtml = function (msg, busy) {
    var up = S.authMode === 'up', reset = S.authMode === 'reset', demo = DB.mode === 'demo';
    var h = '<section class="auth-hero"><div class="brand"><span class="logo">' + ic('tasks') + '</span><span class="nm">' + esc(A.appName) + '</span></div>' +
      '<h1>O que está sendo feito, como e por quê.</h1><p>Acompanhe cada tarefa do dia, com responsável, prazo, pausas e tempo real — e receba o resumo em relatórios prontos.</p>' +
      '<ul><li>' + ic('check') + 'Avisos de tarefas fora do prazo</li><li>' + ic('check') + 'Campos personalizados do seu jeito</li><li>' + ic('check') + 'Exporta para Excel quando quiser</li></ul></section>' +
      '<section class="auth-form"><form class="auth-card" id="auth-form" novalidate>';
    h += '<div><h2>' + (up ? 'Criar conta' : reset ? 'Recuperar senha' : 'Entrar') + '</h2><p class="sub">' +
      (up ? (DB.mode === 'supabase' ? 'Primeira vez? Informe o nome da empresa e você vira o gestor. Foi convidado? Deixe a empresa em branco e use o e-mail do convite.' : 'Você será o gestor e poderá cadastrar sua equipe depois.') : reset ? 'Enviaremos um link para o seu e-mail.' : 'Use seu e-mail e senha para acessar.') + '</p></div>';
    if (demo) h += '<div class="demo-note"><b>Modo demonstração.</b> Os dados ficam só neste navegador. Para uso real, configure o Supabase (veja o LEIA-ME).</div>';
    if (up) h += '<div class="fld"><label class="lab" for="a-company">' + (DB.mode === 'supabase' ? 'Nome da empresa <span class="muted" style="font-weight:500">(em branco se foi convidado)</span>' : 'Nome da empresa') + '</label><input type="text" id="a-company" autocomplete="organization" placeholder="Ex.: Fibra Rápida Telecom"></div>' +
      '<div class="fld"><label class="lab" for="a-name">Seu nome</label><input type="text" id="a-name" autocomplete="name"></div>';
    h += '<div class="fld"><label class="lab" for="a-email">E-mail</label><input type="email" id="a-email" autocomplete="email" inputmode="email"></div>';
    if (!reset) h += '<div class="fld"><label class="lab" for="a-pw">Senha</label><div class="pw"><input type="password" id="a-pw" autocomplete="' + (up ? 'new-password' : 'current-password') + '"' + (up ? ' placeholder="Mínimo 6 caracteres"' : '') + '><button type="button" class="icon-btn" data-act="pw-eye" aria-label="Mostrar senha">' + ic('eye') + '</button></div></div>';
    h += '<p class="err" id="a-err" role="alert">' + esc(msg || '') + '</p>';
    h += '<button class="btn primary block" type="submit"' + (busy ? ' disabled' : '') + '>' + (busy ? 'Aguarde…' : up ? 'Criar conta' : reset ? 'Enviar link' : 'Entrar') + '</button>';
    h += '<div class="row" style="justify-content:space-between">';
    if (up || reset) h += '<button type="button" class="link" data-act="auth-mode" data-m="in">Já tenho conta</button>';
    else h += '<button type="button" class="link" data-act="auth-mode" data-m="up">Criar conta</button><button type="button" class="link" data-act="auth-mode" data-m="reset">Esqueci a senha</button>';
    h += '</div></form></section>';
    return h;
  };

  /* ---------- Cabeçalho / navegação ---------- */
  var NAV = [['tarefas', 'Tarefas', 'tasks'], ['dashboard', 'Dashboard', 'dash'], ['relatorios', 'Relatórios', 'report'], ['equipes', 'Equipes', 'team'], ['campos', 'Campos', 'fields'], ['config', 'Ajustes', 'settings']];
  A.navItems = function () { return NAV.filter(function (n) { return (n[0] !== 'campos' && n[0] !== 'equipes') || A.isGestor(); }); };
  A.chromeHtml = function () {
    var items = A.navItems();
    return {
      tabs: items.map(function (n) { return '<a class="tab" href="#' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + ic(n[2]) + (n[0] === 'config' ? 'Configurações' : n[1]) + '</a>'; }).join(''),
      bottom: items.map(function (n) { return '<a href="#' + n[0] + '"' + (S.view === n[0] ? ' aria-current="page"' : '') + '>' + ic(n[2]) + n[1] + '</a>'; }).join(''),
      brand: (S.ws.logo ? '<img src="' + esc(S.ws.logo) + '" alt="">' : '<span class="logo">' + ic('tasks') + '</span>') + '<span class="nm">' + esc(S.ws.name || A.appName) + '</span>'
    };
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
  A.notifHtml = function (now) {
    var al = A.alerts(now), tab = S.notifTab;
    var lists = { late: al.late.concat(al.doneLate), soon: al.soon, ok: al.ok };
    var tabs = [['late', 'Fora do prazo', al.late.length + al.doneLate.length], ['soon', 'Vencendo', al.soon.length], ['ok', 'Dentro do prazo', al.ok.length]];
    var h = '<div class="notif" role="dialog" aria-label="Notificações"><div class="notif-h"><h3>Notificações</h3><button class="icon-btn" data-act="bell" aria-label="Fechar">' + ic('x') + '</button></div><div class="notif-tabs">';
    tabs.forEach(function (x) { h += '<button class="chip-btn" data-act="n-tab" data-t="' + x[0] + '" aria-pressed="' + (tab === x[0]) + '">' + x[1] + ' <span class="ct">' + x[2] + '</span></button>'; });
    h += '</div><div class="notif-list">';
    var L = lists[tab];
    if (!L.length) h += '<div class="n-empty">' + (tab === 'late' ? 'Nenhuma tarefa fora do prazo. 👏' : tab === 'soon' ? 'Nada vencendo nos próximos ' + A.prefs.warnMin + ' min.' : 'Nenhuma tarefa com prazo em andamento.') + '</div>';
    L.forEach(function (x) {
      var t = x[0], d = x[1];
      h += '<button class="n-item" data-act="n-open" data-id="' + esc(t.id) + '"><b>' + esc(t.title) + '</b><span class="pill ' + d.cls + '" style="justify-self:start">' + esc(d.label) + '</span><span class="m">' + esc(t.assignedName || 'Sem responsável') + ' · ' + A.fmtDate(t.date) + (t.pEnd ? ' · até ' + t.pEnd : '') + '</span></button>';
    });
    h += '</div><div class="notif-f"><button class="btn sm" data-act="n-perm">' + ic('bell') + (A.prefs.browserNotify && window.Notification && Notification.permission === 'granted' ? 'Avisos no navegador: ligados' : 'Ativar avisos no navegador') + '</button><button class="btn sm ghost" data-act="goto-settings">Configurar</button></div></div>';
    return h;
  };

  /* ---------- Tarefas ---------- */
  var RANK = { running: 0, paused: 1, todo: 2, done: 3 };
  A.taskBase = function () {
    var q = (S.f.q || '').toLowerCase().trim();
    return S.tasks.filter(function (t) {
      if (!A.inPeriod(t, S.f.period)) return false;
      if (!q) return true;
      var hay = [t.title, t.why, t.how, t.assignedName, t.teamName, t.result].concat(S.fields.map(function (f) { return A.cfVal(t, f); })).join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  };
  function timerHtml(t, now) {
    var w = A.worked(t, now);
    if (t.status === 'running') return '<div class="timer num"><span data-live="w" data-id="' + esc(t.id) + '">' + A.fmtClock(w) + '</span><small>trabalhando</small></div>';
    if (t.status === 'paused') return '<div class="timer num" style="color:var(--pause)">' + A.fmtClock(w) + '<small>pausada há <span data-live="p" data-id="' + esc(t.id) + '">' + A.fmtDur(A.paused(t, now) - A.pausedBefore(t, now)) + '</span></small></div>';
    if (t.status === 'done') return '<div class="timer num" style="color:var(--ok)">' + A.fmtDur(w) + '<small>trabalhado</small></div>';
    var pe = A.plannedEnd(t), ps = A.plannedStart(t);
    return '<div class="timer num" style="color:var(--muted)">' + (ps && pe ? A.fmtDur(pe - ps) : '—') + '<small>previsto</small></div>';
  }
  A.pausedBefore = function (t, now) { var s = 0, segs = t.segs || []; segs.forEach(function (g, i) { if (g.k === 'p' && !(i === segs.length - 1 && !g.e)) s += (g.e || now) - g.s; }); return s; };
  A.taskCard = function (t, now) {
    var d = A.dl(t, now), st = t.status, can = A.canEdit(t), id = esc(t.id);
    var pillCls = st === 'running' ? 'run' : st === 'paused' ? 'warn' : st === 'done' ? 'ok' : '';
    var h = '<article class="card task st-' + st + ' dl-' + d.k + (S.focus === t.id ? ' focus' : '') + '" id="t-' + id + '">';
    h += '<div class="t-top"><div style="min-width:0"><h3>' + esc(t.title) + '</h3><div class="chips"><span class="pill ' + pillCls + '">' + A.STATUS[st] + '</span>' + (t.teamName ? '<span class="pill cf">' + ic('team') + ' <b>' + esc(t.teamName) + '</b></span>' : '');
    if (d.k !== 'none' || st !== 'done') h += '<span class="pill ' + d.cls + '">' + (d.cls === 'bad' || d.cls === 'warn' ? ic('alert') : '') + esc(d.label) + '</span>';
    S.fields.forEach(function (f) { var v = A.cfVal(t, f); if (v) h += '<span class="pill cf">' + esc(f.name) + ': <b>' + esc(v) + '</b></span>'; });
    h += '</div></div>' + timerHtml(t, now) + '</div>';
    h += '<div class="meta"><span>' + ic('user') + ' <b>' + esc(t.assignedName || 'Sem responsável') + '</b></span><span>' + A.weekday(t.date) + ', ' + A.fmtDate(t.date) + '</span>' +
      (t.pStart || t.pEnd || A.multiDay(t) ? '<span>Previsto <b class="num">' + esc(t.pStart || '—') + '–' + esc(A.endLabel(t)) + '</b></span>' : '') +
      (A.startedAt(t) ? '<span>Iniciou <b class="num">' + A.fmtTime(A.startedAt(t)) + '</b></span>' : '') +
      (t.doneAt ? '<span>Terminou <b class="num">' + A.fmtTime(t.doneAt) + '</b></span>' : '') +
      (A.pauseCount(t) ? '<span>' + A.pauseCount(t) + (A.pauseCount(t) > 1 ? ' pausas' : ' pausa') + ' · parado <b>' + A.fmtDur(A.paused(t, now)) + '</b></span>' : '') + '</div>';
    var why = A.prefs.showWhy && t.why, how = A.prefs.showHow && t.how;
    if (why || how || t.result) {
      h += '<div class="wwh">' + (why ? '<div><span class="k">Por quê</span>' + esc(t.why) + '</div>' : '') + (how ? '<div><span class="k">Como</span>' + esc(t.how) + '</div>' : '') + (t.result ? '<div><span class="k">Resultado</span>' + esc(t.result) + '</div>' : '') + '</div>';
    }
    h += '<div class="t-act">';
    if (can) {
      if (st === 'todo') h += '<button class="btn primary sm" data-act="start" data-id="' + id + '">' + ic('play', 'fill') + 'Iniciar</button>';
      if (st === 'running') h += '<button class="btn warn sm" data-act="pause" data-id="' + id + '">' + ic('pause', 'fill') + 'Pausar</button><button class="btn good sm" data-act="finish" data-id="' + id + '">' + ic('check') + 'Concluir</button>';
      if (st === 'paused') h += '<button class="btn primary sm" data-act="resume" data-id="' + id + '">' + ic('play', 'fill') + 'Retomar</button><button class="btn good sm" data-act="finish" data-id="' + id + '">' + ic('check') + 'Concluir</button>';
      if (st === 'done') h += '<button class="btn sm" data-act="reopen" data-id="' + id + '">Reabrir</button>';
    }
    h += '<span class="sp"></span>';
    if (S.confirmDel === t.id) h += '<span class="muted">Excluir?</span><button class="btn danger solid sm" data-act="del-yes" data-id="' + id + '">Sim</button><button class="btn sm" data-act="del-no">Não</button>';
    else {
      h += '<button class="icon-btn" data-act="dup" data-id="' + id + '" title="Duplicar" aria-label="Duplicar">' + ic('copy') + '</button>';
      if (can) h += '<button class="icon-btn" data-act="edit" data-id="' + id + '" title="Editar" aria-label="Editar">' + ic('edit') + '</button><button class="icon-btn" data-act="del" data-id="' + id + '" title="Excluir" aria-label="Excluir">' + ic('trash') + '</button>';
    }
    h += '</div>';
    if (A.prefs.showHist && (t.segs || []).length > 1 || (A.prefs.showHist && A.pauseCount(t))) {
      h += '<details class="hist"><summary>Histórico de tempo</summary><ul>';
      t.segs.forEach(function (g) {
        h += '<li><i class="dot' + (g.k === 'p' ? ' p' : '') + '"></i><span class="num">' + A.fmtTime(g.s) + '–' + (g.e ? A.fmtTime(g.e) : 'agora') + '</span><span>' + (g.k === 'w' ? 'Trabalho' : 'Pausa') + ' · ' + A.fmtDur((g.e || now) - g.s) + (g.r ? ' · ' + esc(g.r) : '') + (g.n ? ' — ' + esc(g.n) : '') + '</span></li>';
      });
      h += '</ul></details>';
    }
    return h + '</article>';
  };
  A.tasksListHtml = function (now) {
    var base = A.taskBase(), f = S.f.status;
    var cnt = { all: base.length, todo: 0, running: 0, paused: 0, done: 0, late: 0 };
    base.forEach(function (t) { cnt[t.status]++; var k = A.dl(t, now).k; if (k === 'overdue' || k === 'done-late' || k === 'late-start') cnt.late++; });
    var list = base.filter(function (t) {
      if (f === 'all') return !(A.prefs.hideDone && t.status === 'done');
      if (f === 'late') { var k = A.dl(t, now).k; return k === 'overdue' || k === 'done-late' || k === 'late-start'; }
      return t.status === f;
    });
    list.sort(function (a, b) {
      if (RANK[a.status] !== RANK[b.status]) return RANK[a.status] - RANK[b.status];
      if (a.status === 'done') return (b.doneAt || 0) - (a.doneAt || 0);
      return (a.date + (a.pStart || '99')) < (b.date + (b.pStart || '99')) ? -1 : 1;
    });
    var chips = [['all', 'Todas'], ['todo', 'A fazer'], ['running', 'Em andamento'], ['paused', 'Pausadas'], ['done', 'Concluídas'], ['late', 'Fora do prazo']];
    var h = '<div class="chips-row" id="t-chips">' + chips.map(function (c) { return '<button class="chip-btn" data-act="t-status" data-s="' + c[0] + '" aria-pressed="' + (f === c[0]) + '">' + c[1] + ' <span class="ct">' + cnt[c[0]] + '</span></button>'; }).join('') + '</div>';
    if (!list.length) {
      h += '<div class="empty"><h3>' + (S.tasks.length ? 'Nada por aqui com esses filtros' : 'Nenhuma tarefa ainda') + '</h3><p>' + (S.tasks.length ? 'Mude o período, a busca ou a situação.' : 'Crie a primeira tarefa para começar a acompanhar o dia.') + '</p><div class="row"><button class="btn primary" data-act="new">' + ic('plus') + 'Nova tarefa</button>' + (A.isGestor() && !S.tasks.length ? '<button class="btn" data-act="seed">Carregar exemplos</button>' : '') + '</div></div>';
    } else h += '<div class="tasks">' + list.map(function (t) { return A.taskCard(t, now); }).join('') + '</div>';
    return h;
  };
  A.tasksHtml = function (now) {
    var per = [['today', 'Hoje'], ['week', '7 dias'], ['month', 'Este mês'], ['all', 'Tudo']];
    return '<div class="page-h"><div><h1>Tarefas</h1><p>O que está sendo feito, por quem, como e por quê.</p></div><button class="btn primary" data-act="new">' + ic('plus') + 'Nova tarefa</button></div>' +
      '<div class="toolbar"><div class="search">' + ic('search') + '<input type="search" id="t-q" placeholder="Buscar tarefa, pessoa, tipo…" value="' + esc(S.f.q) + '" aria-label="Buscar"></div>' +
      '<div class="seg" id="t-per">' + per.map(function (p) { return '<button data-act="t-per" data-p="' + p[0] + '" aria-pressed="' + (S.f.period === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div></div>' +
      '<div id="t-list">' + A.tasksListHtml(now) + '</div>';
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
    var n = { todo: 0, running: 0, paused: 0, done: 0 }, wt = 0, pt = 0, ok = 0, late = 0, nowLate = 0, none = 0, soon = 0, okN = 0, dw = 0;
    list.forEach(function (t) {
      n[t.status]++; wt += A.worked(t, now); pt += A.paused(t, now);
      var k = A.dl(t, now).k;
      if (t.status === 'done') dw += A.worked(t, now);
      if (k === 'done-ok') ok++; if (k === 'done-late') late++; if (k === 'overdue' || k === 'late-start') nowLate++; if (k === 'soon') soon++; if (k === 'ok') okN++; if (k === 'none') none++;
    });
    var rate = ok + late ? Math.round(ok / (ok + late) * 100) : null;
    h += '<div class="kpis">' +
      '<div class="card kpi"><div class="k">Tarefas</div><div class="v">' + list.length + '</div><div class="s">' + n.done + ' concluídas</div></div>' +
      '<div class="card kpi"><div class="k">Em andamento</div><div class="v">' + n.running + '</div><div class="s">' + n.paused + ' pausadas · ' + n.todo + ' a fazer</div></div>' +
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
    return S.tasks.filter(function (x) { return (!f || x.date >= f) && (!t || x.date <= t); });
  };
  A.reportHtml = function (now) {
    if (!S.rep.from) { var td = A.today(); S.rep.from = td.slice(0, 8) + '01'; S.rep.to = td; }
    var list = A.repTasks(), keys = A.groupKeys(S.fields), key = S.rep.group;
    var G = A.summaryTable(list, S.fields, key, now), gk = Object.keys(G).sort(function (a, b) { return key === 'day' || key === 'month' ? (a < b ? 1 : -1) : a.localeCompare(b, 'pt-BR'); });
    var label = (keys.filter(function (k) { return k[0] === key; })[0] || [0, 'Grupo'])[1];
    var h = '<div class="page-h"><div><h1>Relatórios</h1><p>Resumo padronizado por período, com exportação para Excel.</p></div><div class="row"><button class="btn primary" data-act="xlsx">' + ic('download') + 'Exportar Excel</button><button class="btn" data-act="csv">CSV</button></div></div>';
    h += '<div class="card" style="margin-bottom:14px"><div class="grid3"><div class="fld"><label class="lab" for="r-from">De</label><input type="date" id="r-from" value="' + S.rep.from + '"></div><div class="fld"><label class="lab" for="r-to">Até</label><input type="date" id="r-to" value="' + S.rep.to + '"></div>' +
      '<div class="fld"><label class="lab" for="r-group">Agrupar por</label><select id="r-group">' + keys.map(function (k) { return '<option value="' + esc(k[0]) + '"' + (key === k[0] ? ' selected' : '') + '>' + esc(k[1]) + '</option>'; }).join('') + '</select></div></div></div>';
    if (!list.length) return h + '<div class="empty"><h3>Nenhuma tarefa neste período</h3><p>Ajuste as datas acima.</p></div>';
    h += '<h3 class="sec-t">Resumo por ' + esc(label.toLowerCase()) + '</h3><div class="table-wrap" style="margin-bottom:18px"><table><thead><tr><th>' + esc(label) + '</th><th>Tarefas</th><th>Concluídas</th><th>Trabalhado</th><th>Parado</th><th>Média/concluída</th><th>Fora do prazo</th><th>No prazo</th></tr></thead><tbody>';
    var T = { n: 0, done: 0, w: 0, p: 0, late: 0, ok: 0, dw: 0 };
    gk.forEach(function (k) {
      var g = G[k]; for (var x in T) T[x] += g[x];
      h += '<tr><td><b>' + esc(key === 'day' ? A.fmtDate(k) : k) + '</b></td><td class="num">' + g.n + '</td><td class="num">' + g.done + '</td><td class="num">' + A.fmtDur(g.w) + '</td><td class="num">' + A.fmtDur(g.p) + '</td><td class="num">' + (g.done ? A.fmtDur(g.dw / g.done) : '—') + '</td><td class="num">' + (g.late ? '<span class="pill bad">' + g.late + '</span>' : 0) + '</td><td class="num">' + g.ok + '</td></tr>';
    });
    h += '<tr class="tot"><td>Total</td><td class="num">' + T.n + '</td><td class="num">' + T.done + '</td><td class="num">' + A.fmtDur(T.w) + '</td><td class="num">' + A.fmtDur(T.p) + '</td><td class="num">' + (T.done ? A.fmtDur(T.dw / T.done) : '—') + '</td><td class="num">' + T.late + '</td><td class="num">' + T.ok + '</td></tr></tbody></table></div>';
    h += '<h3 class="sec-t">Detalhe das tarefas</h3><div class="table-wrap"><table><thead><tr><th>Data</th><th>Tarefa</th><th>Responsável</th><th>Equipe</th>' + S.fields.map(function (f) { return '<th>' + esc(f.name) + '</th>'; }).join('') + '<th>Previsto</th><th>Trabalhado</th><th>Parado</th><th>Pausas</th><th>Prazo</th></tr></thead><tbody>';
    list.slice().sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; }).forEach(function (t) {
      var d = A.dl(t, now);
      h += '<tr><td class="num">' + A.fmtDate(t.date) + '</td><td class="wrap"><b>' + esc(t.title) + '</b></td><td>' + esc(t.assignedName || '—') + '</td><td>' + esc(t.teamName || '—') + '</td>' + S.fields.map(function (f) { return '<td>' + esc(A.cfVal(t, f) || '—') + '</td>'; }).join('') +
        '<td class="num">' + esc(t.pStart || '—') + '–' + esc(A.endLabel(t)) + '</td><td class="num">' + A.fmtDur(A.worked(t, now)) + '</td><td class="num">' + A.fmtDur(A.paused(t, now)) + '</td><td class="num">' + A.pauseCount(t) + '</td><td><span class="pill ' + d.cls + '">' + esc(d.label) + '</span></td></tr>';
    });
    return h + '</tbody></table></div>';
  };

  /* ---------- Equipes e pessoas ---------- */
  A.teamsHtml = function () {
    var R = A.roster(), teams = S.teams.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'pt-BR'); });
    var h = '<div class="page-h"><div><h1>Equipes e pessoas</h1><p>Quem faz as tarefas e em quais equipes cada um está.</p></div><div class="row"><button class="btn" data-act="p-new">' + ic('plus') + 'Nova pessoa</button><button class="btn primary" data-act="tm-new">' + ic('plus') + 'Nova equipe</button></div></div>';
    h += '<h3 class="sec-t">Equipes</h3>';
    if (!teams.length) h += '<div class="empty" style="margin-bottom:18px"><h3>Nenhuma equipe ainda</h3><p>Crie uma equipe e escolha os membros. Na tarefa, ao escolher a equipe, só os membros dela aparecem como responsáveis.</p><div class="row"><button class="btn primary" data-act="tm-new">' + ic('plus') + 'Nova equipe</button></div></div>';
    else {
      h += '<div class="fcards" style="margin-bottom:18px">' + teams.map(function (t) {
        var mem = A.teamMembers(t), n = S.tasks.filter(function (x) { return x.teamId === t.id; }).length;
        return '<article class="card fcard"><h3>' + ic('team') + esc(t.name) + ' <span class="pill">' + mem.length + (mem.length === 1 ? ' membro' : ' membros') + '</span></h3><p class="sub">' + n + (n === 1 ? ' tarefa' : ' tarefas') + ' nesta equipe</p>' +
          '<div class="opts">' + (mem.length ? mem.map(function (m) { return '<span class="opt">' + esc(m.name) + (m.login ? '' : ' <em class="muted">· sem login</em>') + '</span>'; }).join('') : '<span class="sub">Sem membros.</span>') + '</div>' +
          '<div class="row"><button class="btn sm" data-act="tm-edit" data-id="' + esc(t.id) + '">' + ic('edit') + 'Editar</button><span style="flex:1"></span>' +
          (S.confirmDel === 'm' + t.id ? '<span class="muted">Excluir?</span><button class="btn danger solid sm" data-act="tm-del-yes" data-id="' + esc(t.id) + '">Sim</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="tm-del" data-id="' + esc(t.id) + '" aria-label="Excluir equipe">' + ic('trash') + '</button>') + '</div></article>';
      }).join('') + '</div>';
    }
    h += '<h3 class="sec-t">Pessoas</h3>';
    if (!R.length) return h + '<div class="empty"><h3>Ninguém cadastrado</h3></div>';
    h += '<div class="card"><div class="users" style="margin:0">' + R.map(function (r) {
      var inT = teams.filter(function (t) { return (t.memberIds || []).indexOf(r.id) >= 0; }).map(function (t) { return t.name; });
      var sub = (r.login ? 'Com login · ' + A.roleName(r.role) : 'Sem login' + (r.job ? ' · ' + esc(r.job) : '') + (r.phone ? ' · ' + esc(r.phone) : '')) + (inT.length ? ' · ' + inT.map(esc).join(', ') : '');
      return '<div class="user"><span class="av">' + esc((r.name || '?').charAt(0).toUpperCase()) + '</span><div class="tx"><b>' + esc(r.name) + '</b><span>' + sub + '</span></div>' +
        (r.login ? '<span class="pill">Ver em Ajustes</span>' : '<button class="icon-btn" data-act="p-edit" data-id="' + esc(r.id) + '" aria-label="Editar">' + ic('edit') + '</button>' +
          (S.confirmDel === 'p' + r.id ? '<button class="btn danger solid sm" data-act="p-del-yes" data-id="' + esc(r.id) + '">Remover</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="p-del" data-id="' + esc(r.id) + '" aria-label="Remover">' + ic('trash') + '</button>')) + '</div>';
    }).join('') + '</div></div>';
    return h;
  };

  /* ---------- Campos personalizados ---------- */
  A.fieldsHtml = function () {
    var h = '<div class="page-h"><div><h1>Campos</h1><p>Crie as listas e os campos que você usa nas tarefas — como colunas de uma planilha.</p></div><button class="btn primary" data-act="f-new">' + ic('plus') + 'Novo campo</button></div>';
    h += '<div class="card" style="margin-bottom:14px"><p class="sub"><b>Exemplos:</b> “Tipo de serviço”, “Equipe responsável”, “Prioridade”, “Cidade”, “Nº do contrato”. O campo aparece no formulário da tarefa, nos filtros do dashboard, no relatório e no Excel. O <b>responsável</b> da tarefa é escolhido entre as pessoas cadastradas em Configurações &gt; Usuários.</p></div>';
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
  var SWATCH = ['#0A7C86', '#2563EB', '#7C3AED', '#DB2777', '#EA580C', '#16A34A', '#334155'];
  A.settingsHtml = function () {
    var p = A.prefs, g = A.isGestor();
    var h = '<div class="page-h"><div><h1>Configurações</h1><p>Deixe o sistema do seu jeito.</p></div></div><div class="settings">';
    h += '<section class="card"><h3>Aparência</h3><div class="setting"><div class="tx"><b>Tema</b><span>Claro, escuro ou igual ao aparelho</span></div><div class="seg">' + [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Auto']].map(function (x) { return '<button data-act="pref" data-k="theme" data-v="' + x[0] + '" aria-pressed="' + (p.theme === x[0]) + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="setting"><div class="tx"><b>Cor de destaque</b><span>Cabeçalho e botões principais</span></div><div class="ctl"><div class="swatches">' + SWATCH.map(function (c) { return '<button class="sw" style="background:' + c + '" data-act="pref" data-k="accent" data-v="' + c + '" aria-pressed="' + (p.accent.toLowerCase() === c.toLowerCase()) + '" aria-label="Cor ' + c + '"></button>'; }).join('') + '</div><input type="color" data-pref="accent" value="' + esc(p.accent) + '" aria-label="Escolher outra cor"></div></div>' +
      '<div class="setting"><div class="tx"><b>Cor do botão de notificações</b><span>Padrão: branco</span></div><div class="ctl"><input type="color" data-pref="bell" value="' + esc(p.bell) + '" aria-label="Cor do sino"><button class="btn sm" data-act="pref" data-k="bell" data-v="#FFFFFF">Branco</button></div></div>' +
      sw('compact', 'Modo compacto', 'Menos espaço entre os itens — cabe mais na tela') + '</section>';
    h += '<section class="card"><h3>Notificações</h3><div class="setting"><div class="tx"><b>Avisar antes do prazo</b><span>Tarefa aparece como “vencendo” neste tempo</span></div><select data-pref="warnMin" style="width:auto">' + [5, 10, 15, 30, 60, 120].map(function (m) { return '<option value="' + m + '"' + (p.warnMin === m ? ' selected' : '') + '>' + (m >= 60 ? m / 60 + ' h' : m + ' min') + '</option>'; }).join('') + '</select></div>' +
      '<div class="setting"><div class="tx"><b>Avisos do navegador</b><span id="perm-txt">' + A.permText() + '</span></div><button class="btn sm" data-act="n-perm">' + (p.browserNotify ? 'Desligar' : 'Ativar') + '</button></div>' +
      sw('sound', 'Som ao receber aviso', 'Um “bip” curto quando algo atrasar ou estiver vencendo') + '</section>';
    h += '<section class="card"><h3>Deixar mais limpo</h3>' + sw('showWhy', 'Mostrar “Por quê” nos cartões', 'O objetivo da tarefa') + sw('showHow', 'Mostrar “Como” nos cartões', 'O método ou passos') + sw('showHist', 'Mostrar histórico de tempo', 'Pausas e trechos trabalhados') + sw('hideDone', 'Esconder concluídas na lista', 'Elas continuam nos relatórios') +
      '<div class="setting"><div class="tx"><b>Tela inicial</b><span>Onde o sistema abre</span></div><select data-pref="startView" style="width:auto"><option value="tarefas"' + (p.startView === 'tarefas' ? ' selected' : '') + '>Tarefas</option><option value="dashboard"' + (p.startView === 'dashboard' ? ' selected' : '') + '>Dashboard</option><option value="relatorios"' + (p.startView === 'relatorios' ? ' selected' : '') + '>Relatórios</option></select></div></section>';
    if (g) {
      h += '<section class="card"><h3>Empresa</h3><div class="row" style="margin-bottom:10px"><div class="logo-prev">' + (S.ws.logo ? '<img src="' + esc(S.ws.logo) + '" alt="">' : esc((S.ws.name || 'A').charAt(0).toUpperCase())) + '</div><div style="flex:1;min-width:140px"><label class="lab" for="ws-name">Nome</label><input type="text" id="ws-name" value="' + esc(S.ws.name || '') + '"></div></div>' +
        '<div class="row"><button class="btn sm" data-act="ws-save">Salvar nome</button><label class="btn sm" for="ws-logo" style="cursor:pointer">Enviar logo</label><input type="file" id="ws-logo" accept="image/*" class="sr">' + (S.ws.logo ? '<button class="btn sm ghost danger" data-act="ws-logo-del">Remover logo</button>' : '') + '</div></section>';
      h += '<section class="card"><h3>Motivos de pausa</h3><p class="sub" style="margin-bottom:10px">Lista que aparece quando alguém pausa uma tarefa. Os relatórios somam o tempo parado por motivo. Há sempre a opção “Outro motivo” para texto livre.</p><div class="opts">' + (A.pauseReasons().length ? A.pauseReasons().map(function (o, j) { return '<span class="opt">' + esc(o) + '<button data-act="pr-del" data-j="' + j + '" aria-label="Remover ' + esc(o) + '">' + ic('x') + '</button></span>'; }).join('') : '<span class="sub">Nenhum motivo — só “Outro motivo”.</span>') + '</div>' +
        '<form class="add-opt" data-form="pr-add"><input type="text" maxlength="60" placeholder="Novo motivo… ex.: Aguardando peça" aria-label="Novo motivo de pausa"><button class="btn sm" type="submit">' + ic('plus') + 'Adicionar</button></form>' +
        (Array.isArray(S.ws.pauseReasons) ? '<div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="pr-reset">Restaurar lista padrão</button></div>' : '') + '</section>';
      h += '<section class="card"><h3>Usuários</h3><div class="users">' + S.members.slice().sort(function (a, b) { return (a.name || '').localeCompare(b.name || '', 'pt-BR'); }).map(function (m) {
        var me = m.uid === S.me.uid;
        return '<div class="user"><span class="av">' + esc((m.name || '?').charAt(0).toUpperCase()) + '</span><div class="tx"><b>' + esc(m.name) + (me ? ' (você)' : '') + '</b><span>' + esc(m.email) + '</span></div>' +
          (me ? '<span class="pill">Gestor</span>' : '<select data-role="' + esc(m.uid) + '" style="width:auto" aria-label="Perfil de ' + esc(m.name) + '"><option value="tecnico"' + (m.role === 'tecnico' ? ' selected' : '') + '>Funcionário</option><option value="gestor"' + (m.role === 'gestor' ? ' selected' : '') + '>Gestor</option></select>' +
            (S.confirmDel === 'u' + m.uid ? '<button class="btn danger solid sm" data-act="u-del-yes" data-id="' + esc(m.uid) + '">Remover</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="u-del" data-id="' + esc(m.uid) + '" aria-label="Remover usuário">' + ic('trash') + '</button>')) + '</div>';
      }).join('') + '</div>' + (S.invites.length ? '<div class="sub" style="margin:4px 0 6px"><b>Convites pendentes</b> — a pessoa precisa abrir o site, tocar em “Criar conta” e usar este e-mail.</div><div class="users">' + S.invites.map(function (i) { return '<div class="user"><span class="av">' + esc((i.name || i.email || '?').charAt(0).toUpperCase()) + '</span><div class="tx"><b>' + esc(i.name || i.email) + '</b><span>' + esc(i.email) + ' · ' + A.roleName(i.role) + ' · aguardando</span></div>' + (S.confirmDel === 'i' + i.id ? '<button class="btn danger solid sm" data-act="inv-del-yes" data-id="' + esc(i.id) + '">Cancelar convite</button><button class="btn sm" data-act="del-no">Não</button>' : '<button class="icon-btn" data-act="inv-del" data-id="' + esc(i.id) + '" aria-label="Cancelar convite">' + ic('trash') + '</button>') + '</div>'; }).join('') + '</div>' : '') + '<button class="btn" data-act="u-new">' + ic('plus') + 'Cadastrar usuário</button><p class="sub" style="margin-top:8px"><b>Gestor</b> vê e edita tudo e cria campos. <b>Funcionário</b> vê e edita só as tarefas dele (as que criou, as atribuídas a ele e as da equipe dele ainda sem responsável).</p></section>';
    }
    h += '<section class="card"><h3>Dados</h3><div class="setting"><div class="tx"><b>Exportar tudo para Excel</b><span>Resumo, tarefas e pausas em um arquivo .xlsx</span></div><button class="btn sm primary" data-act="xlsx-all">' + ic('download') + 'Exportar</button></div>' +
      (g ? '<div class="setting"><div class="tx"><b>Carregar exemplos</b><span>Cria tarefas de exemplo para conhecer o sistema</span></div><button class="btn sm" data-act="seed">Carregar</button></div>' : '') + '</section>';
    h += '<section class="card"><h3>Minha conta</h3><div class="user" style="margin-bottom:10px"><span class="av">' + esc((S.me.name || '?').charAt(0).toUpperCase()) + '</span><div class="tx"><b>' + esc(S.me.name) + '</b><span>' + esc(S.me.email) + ' · ' + A.roleName(S.me.role) + '</span></div></div>' +
      '<div class="row"><button class="btn" id="install-btn2" data-act="install"' + (S.installEvt ? '' : ' hidden') + '>Instalar como aplicativo</button><button class="btn danger" data-act="logout">' + ic('logout') + 'Sair</button></div>' +
      '<p class="sub" style="margin-top:10px">Para instalar no iPhone: abra no Safari &gt; Compartilhar &gt; “Adicionar à Tela de Início”. No Android/Chrome: menu &gt; “Instalar app”.</p></section>';
    return h + '</div>';
  };
  A.permText = function () {
    if (!window.Notification) return 'Este navegador não oferece avisos.';
    if (Notification.permission === 'denied') return 'Bloqueado no navegador — libere nas permissões do site.';
    return A.prefs.browserNotify && Notification.permission === 'granted' ? 'Ligado — avisa enquanto o app estiver aberto.' : 'Receba um aviso do sistema quando algo atrasar.';
  };
})();
