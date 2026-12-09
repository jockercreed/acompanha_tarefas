/* Agenda (visão Dia / Semana / Mês, estilo Google Agenda). Só monta HTML; cliques ficam em main.js */
(function () {
  'use strict';
  var A = window.A, esc = A.esc, ic = A.ic, S = A.S;
  var MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  var DIAS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  var HH = 56; /* altura (px) de cada hora */
  function pd(s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addD(d, n) { var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); return x; }
  function mins(t) { if (!t) return null; var q = String(t).split(':'); return (+q[0]) * 60 + (+q[1] || 0); }
  function hm(m) { return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  S.ag = S.ag || { mode: 'week', day: A.today(), mine: true };

  A.agRange = function () {
    var a = S.ag, d = pd(a.day);
    if (a.mode === 'day') return [a.day, a.day];
    if (a.mode === 'week') { var s = addD(d, -d.getDay()); return [A.dateStr(s), A.dateStr(addD(s, 6))]; }
    var f = new Date(d.getFullYear(), d.getMonth(), 1), s2 = addD(f, -f.getDay()), l = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return [A.dateStr(s2), A.dateStr(addD(l, 6 - l.getDay()))];
  };
  A.agShift = function (n) {
    var a = S.ag, d = pd(a.day);
    if (a.mode === 'day') d = addD(d, n); else if (a.mode === 'week') d = addD(d, 7 * n); else d = new Date(d.getFullYear(), d.getMonth() + n, 1);
    a.day = A.dateStr(d);
  };
  A.agTitle = function () {
    var a = S.ag, d = pd(a.day);
    if (a.mode === 'day') return DIAS[d.getDay()] + ', ' + d.getDate() + ' de ' + MESES[d.getMonth()] + ' de ' + d.getFullYear();
    if (a.mode === 'month') return MESES[d.getMonth()] + ' de ' + d.getFullYear();
    var r = A.agRange(), s = pd(r[0]), e = pd(r[1]);
    return s.getMonth() === e.getMonth() ? s.getDate() + ' – ' + e.getDate() + ' de ' + MESES[e.getMonth()] + ' de ' + e.getFullYear() : s.getDate() + ' de ' + MESES[s.getMonth()].slice(0, 3) + ' – ' + e.getDate() + ' de ' + MESES[e.getMonth()].slice(0, 3) + ' de ' + e.getFullYear();
  };
  function mine(t) { var a = S.ag; if (!a.mine || !A.adv()) return true; return t.assignedTo === S.me.uid || (!t.assignedTo); }
  function cls(t, now) {
    if (t.status === 'done') return 'done'; if (t.status === 'review') return 'rev'; if (t.status === 'running') return 'run'; if (t.status === 'paused') return 'pau';
    var k = A.dl(t, now).k; return k === 'overdue' ? 'late' : k === 'late-start' ? 'lst' : 'todo';
  }
  /* tarefas que tocam o dia d (considera data de término) */
  function onDay(t, d) { var s = t.date || d, e = (t.dateEnd && t.dateEnd > s) ? t.dateEnd : s; return s <= d && d <= e; }
  function chip(t, now, compact) {
    var who = t.assignedName ? ' · ' + esc(t.assignedName) : '';
    return '<button class="ag-ev ' + cls(t, now) + '" data-act="detail" data-id="' + esc(t.id) + '" title="' + esc(t.title + (t.assignedName ? ' — ' + t.assignedName : '')) + '">' +
      (t.pStart ? '<b>' + esc(t.pStart) + '</b> ' : '') + '<span>' + esc(t.title) + '</span>' + (compact ? '' : '<i>' + who + '</i>') + '</button>';
  }
  function dayCol(d, list, now, ds, isToday) {
    var h = '<div class="ag-col' + (isToday ? ' today' : '') + '" data-date="' + ds + '">';
    for (var i = 0; i < 24; i++) h += '<div class="ag-slot" data-act="ag-new" data-date="' + ds + '" data-h="' + i + '" style="height:' + HH + 'px"></div>';
    list.forEach(function (it) {
      var t = it.t, s = it.s, e = it.e;
      h += '<button class="ag-blk ' + cls(t, now) + '" data-act="detail" data-id="' + esc(t.id) + '" style="top:' + (s * HH / 60) + 'px;height:' + Math.max(22, (e - s) * HH / 60 - 2) + 'px;left:' + (it.l * 100 / it.n) + '%;width:calc(' + (100 / it.n) + '% - 3px)" title="' + esc(t.title) + '">' +
        '<b>' + hm(s) + '–' + hm(e) + '</b><span>' + esc(t.title) + '</span>' + (t.assignedName && e - s >= 60 ? '<i>' + esc(t.assignedName) + '</i>' : '') + '</button>';
    });
    if (isToday) { var n = new Date(), nm = n.getHours() * 60 + n.getMinutes(); h += '<div class="ag-now" style="top:' + (nm * HH / 60) + 'px"></div>'; }
    return h + '</div>';
  }
  /* distribui blocos que se sobrepõem lado a lado */
  function layout(items) {
    items.sort(function (a, b) { return a.s - b.s || b.e - a.e; });
    var groups = [], cur = null;
    items.forEach(function (it) { if (!cur || it.s >= cur.end) { cur = { end: it.e, list: [] }; groups.push(cur); } cur.list.push(it); cur.end = Math.max(cur.end, it.e); });
    groups.forEach(function (g) { var cols = []; g.list.forEach(function (it) { var c = 0; while (cols[c] && cols[c] > it.s) c++; cols[c] = it.e; it.l = c; }); g.list.forEach(function (it) { it.n = cols.length; }); });
    return items;
  }
  function timeGrid(days, now) {
    var tdy = A.today(), allday = [], cols = '', head = '';
    days.forEach(function (d) {
      var ds = A.dateStr(d), items = [], ad = [];
      S.tasks.filter(mine).forEach(function (t) {
        if (!onDay(t, ds)) return;
        var s = mins(t.pStart), e = mins(t.pEnd), multi = t.dateEnd && t.dateEnd > t.date;
        if (s == null || multi) { ad.push(t); return; }
        if (multi && ds !== t.date) s = 0; if (e == null || (multi && ds !== t.dateEnd ? false : e <= s)) e = multi && ds !== t.dateEnd ? 24 * 60 : Math.min(24 * 60, s + 60);
        if (multi && ds === t.dateEnd && mins(t.pEnd) != null) e = Math.max(mins(t.pEnd), s + 20);
        items.push({ t: t, s: s, e: Math.max(e, s + 20) });
      });
      allday.push(ad);
      head += '<div class="ag-dh' + (ds === tdy ? ' today' : '') + '" data-act="ag-go-day" data-date="' + ds + '"><small>' + DIAS[d.getDay()].slice(0, 3).toUpperCase() + '</small><b>' + d.getDate() + '</b></div>';
      cols += dayCol(d, layout(items), now, ds, ds === tdy);
    });
    var n = days.length, g = '<div class="ag-grid n' + n + '"><div class="ag-hd"><div class="ag-gut"></div>' + head + '</div>';
    if (allday.some(function (l) { return l.length; })) {
      g += '<div class="ag-all"><div class="ag-gut"><small>dia todo / sem hora</small></div>' + allday.map(function (l) { return '<div class="ag-ad">' + l.map(function (t) { return chip(t, now, true); }).join('') + '</div>'; }).join('') + '</div>';
    }
    var lab = ''; for (var i = 0; i < 24; i++) lab += '<div class="ag-hr" style="height:' + HH + 'px"><span>' + (i ? ('0' + i).slice(-2) + ':00' : '') + '</span></div>';
    g += '<div class="ag-body" id="ag-body"><div class="ag-gut">' + lab + '</div>' + cols + '</div></div>';
    return g;
  }
  function monthGrid(now) {
    var r = A.agRange(), s = pd(r[0]), cur = pd(S.ag.day).getMonth(), tdy = A.today(), h = '<div class="ag-mon"><div class="ag-mh">' + DIAS.map(function (d) { return '<div>' + d.slice(0, 3) + '</div>'; }).join('') + '</div><div class="ag-mg">';
    for (var i = 0; i < 42; i++) {
      var d = addD(s, i), ds = A.dateStr(d); if (i >= 35 && d.getMonth() !== cur) break;
      var list = S.tasks.filter(mine).filter(function (t) { return onDay(t, ds); }).sort(function (a, b) { return (a.pStart || '99') < (b.pStart || '99') ? -1 : 1; });
      h += '<div class="ag-cell' + (d.getMonth() !== cur ? ' out' : '') + (ds === tdy ? ' today' : '') + '" data-act="ag-new" data-date="' + ds + '"><button class="ag-n" data-act="ag-go-day" data-date="' + ds + '">' + d.getDate() + '</button>' +
        list.slice(0, 3).map(function (t) { return chip(t, now, true); }).join('') + (list.length > 3 ? '<button class="ag-more" data-act="ag-go-day" data-date="' + ds + '">+' + (list.length - 3) + ' mais</button>' : '') + '</div>';
    }
    return h + '</div></div>';
  }
  A.agendaHtml = function (now) {
    if (!S.me || !S.ws) return '';
    var a = S.ag, h = '<div class="page-h"><div><h1>Agenda</h1><p>Veja o que será feito em cada dia e horário.</p></div><div class="row">' +
      (A.adv() ? '<div class="seg"><button data-act="ag-mine" data-v="1" aria-pressed="' + !!a.mine + '">Minhas</button><button data-act="ag-mine" data-v="0" aria-pressed="' + !a.mine + '">Todas</button></div>' : '') +
      (A.canCreate() ? '<button class="btn primary" data-act="ag-new" data-date="' + A.today() + '">' + ic('plus') + 'Nova tarefa</button>' : '') + '</div></div>';
    h += '<div class="ag-bar"><button class="btn" data-act="ag-today">Hoje</button><button class="icon-btn" data-act="ag-prev" aria-label="Anterior">' + ic('back') + '</button><button class="icon-btn" data-act="ag-next" aria-label="Próximo" style="transform:scaleX(-1)">' + ic('back') + '</button>' +
      '<h2 class="ag-t">' + esc(A.agTitle()) + '</h2><div class="seg">' + [['day', 'Dia'], ['week', 'Semana'], ['month', 'Mês']].map(function (m) { return '<button data-act="ag-mode" data-v="' + m[0] + '" aria-pressed="' + (a.mode === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div></div>';
    if (a.mode === 'month') return h + monthGrid(now);
    var r = A.agRange(), s = pd(r[0]), days = []; if (a.mode === 'day') days = [pd(a.day)]; else for (var i = 0; i < 7; i++) days.push(addD(s, i));
    return h + timeGrid(days, now);
  };
})();
