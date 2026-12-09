/*
  Camada de dados. Duas implementações com a MESMA interface:
   - Supabase (Auth + Postgres) quando SUPABASE_CONFIG está preenchido;
   - Demonstração (localStorage) quando não está — serve para testar e mostrar o sistema.
  Interface: init, onAuth, onRecovery, signIn, signUp, signOut, reset, updatePassword, loadProfile,
             listen, save, create, remove, notifAdd, notifSave, notifDel, saveWs, saveMember, addMember, removeInvite, setRole, removeMember, orphansInfo, orphansFix, pushSave, pushDel, pushNotify, pushReady
*/
(function () {
  'use strict';
  var cfg = window.SUPABASE_CONFIG;
  var useSb = !!(cfg && cfg.url && cfg.anonKey);
  var DB = window.DB = { mode: useSb ? 'supabase' : 'demo' };

  function clean(o) { return JSON.parse(JSON.stringify(o)); }
  function nid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  var SUPPORT = 'Algo deu errado do nosso lado. Entre em contato com o suporte: ' + (window.SUPPORT_PHONE || '(71) 98475-6524') + '.';
  window.A_SUPPORT_MSG = SUPPORT;
  function fail(msg) { var e = new Error(msg); e.pt = true; throw e; }
  function chkEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || ''); }

  /* ====================== MODO DEMONSTRAÇÃO ====================== */
  function demo() {
    var K = 'ft_demo_';
    function rd(k, d) { try { var v = localStorage.getItem(K + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
    function wr(k, v) { try { localStorage.setItem(K + k, JSON.stringify(v)); } catch (e) { } }
    var authCbs = [], subs = [];

    function sha(s) {
      if (window.crypto && crypto.subtle && crypto.subtle.digest) {
        return crypto.subtle.digest('SHA-256', new TextEncoder().encode('ft:' + s)).then(function (b) {
          return Array.prototype.map.call(new Uint8Array(b), function (x) { return ('0' + x.toString(16)).slice(-2); }).join('');
        });
      }
      return Promise.resolve('p:' + btoa(unescape(encodeURIComponent(s))));
    }
    function users() { return rd('users', {}); }
    function wsd(wid) { var d = rd('ws_' + wid, { ws: {}, tasks: {}, fields: {}, members: {} }); ['teams', 'people', 'departments', 'comments', 'recurring', 'attachments', 'notifs'].forEach(function (k) { d[k] = d[k] || {}; }); return d; }
    function put(wid, d) { wr('ws_' + wid, d); notify(wid); }
    function orphanT(d, t) { var o = t.assignedTo; if (!o) { var nm = t.assignedName || ''; return /\(excluído\)$/.test(nm) || nm === 'Ex-funcionário'; } return !d.members[o] && !d.people[o]; }
    function goneTask(d, id) { delete d.tasks[id]; Object.keys(d.comments).forEach(function (k) { if (d.comments[k].taskId === id) delete d.comments[k]; }); Object.keys(d.attachments).forEach(function (k) { if (d.attachments[k].taskId === id) delete d.attachments[k]; }); Object.keys(d.notifs).forEach(function (k) { if (d.notifs[k].taskId === id) delete d.notifs[k]; }); }
    /* quando uma pessoa some: 'delete' apaga as tarefas dela; senão ficam sem responsável, marcadas "(excluído)" */
    function goneOwner(d, oid, mode) {
      Object.keys(d.tasks).forEach(function (k) {
        var t = d.tasks[k]; if (t.assignedTo !== oid) return;
        if (mode === 'delete') goneTask(d, k);
        else { delete t.assignedTo; var n = t.assignedName || ''; t.assignedName = !n ? 'Ex-funcionário' : /\(excluído\)$/.test(n) ? n : n + ' (excluído)'; }
      });
      Object.keys(d.teams).forEach(function (k) { var m = d.teams[k].memberIds; if (m) d.teams[k].memberIds = m.filter(function (x) { return x !== oid; }); });
      Object.keys(d.recurring).forEach(function (k) { if (d.recurring[k].assignedTo === oid) delete d.recurring[k].assignedTo; });
    }
    function push(s) {
      var d = wsd(s.wid);
      s.cb.ws(d.ws);
      ['tasks', 'fields', 'members', 'teams', 'people', 'departments', 'comments', 'recurring'].forEach(function (c) {
        if (s.cb[c]) s.cb[c](Object.keys(d[c]).map(function (k) { return d[c][k]; }));
      });
      if (s.cb.notifs) { var me = curUser(), mu = me && me.uid; s.cb.notifs(Object.keys(d.notifs).map(function (k) { return d.notifs[k]; }).filter(function (n) { return n.uid === mu; }).map(function (n) { var o = Object.assign({}, n); delete o.uid; return o; })); }
    }
    function notify(wid) { subs.forEach(function (s) { if (s.wid === wid) push(s); }); }
    function fire() {
      var email = rd('session', null), u = email && users()[email];
      authCbs.forEach(function (cb) { cb(u ? { uid: u.uid, email: u.email } : null); });
    }
    window.addEventListener('storage', function (e) {
      if (e.key && e.key.indexOf(K + 'ws_') === 0) subs.forEach(push);
      if (e.key === K + 'session') fire();
    });

    function curUser() { var email = rd('session', null); return (email && users()[email]) || null; }

    return {
      init: function () { return Promise.resolve(); },
      onAuth: function (cb) { authCbs.push(cb); setTimeout(function () { var email = rd('session', null), u = email && users()[email]; cb(u ? { uid: u.uid, email: u.email } : null); }, 0); },
      signIn: function (email, pw) {
        email = (email || '').trim().toLowerCase();
        return sha(pw).then(function (h) {
          var u = users()[email];
          if (!u || u.hash !== h) fail('E-mail ou senha incorretos.');
          wr('session', email); fire();
        });
      },
      signUp: function (o) {
        var email = (o.email || '').trim().toLowerCase();
        if (!o.company || !o.name) fail('Preencha o nome da empresa e o seu nome.');
        if (!chkEmail(email)) fail('Digite um e-mail válido.');
        if ((o.pw || '').length < 8) fail('A senha precisa ter pelo menos 8 caracteres.');
        var us = users();
        if (us[email]) fail('Este e-mail já está cadastrado.');
        return sha(o.pw).then(function (h) {
          var uid = nid(), wid = nid();
          us[email] = { uid: uid, email: email, hash: h, name: o.name.trim(), wid: wid, role: 'gestor' };
          wr('users', us);
          var d = wsd(wid);
          d.ws = { id: wid, name: o.company.trim(), createdAt: Date.now() };
          d.members[uid] = { uid: uid, name: o.name.trim(), email: email, role: 'gestor', prefs: {} };
          wr('ws_' + wid, d);
          wr('session', email); fire();
        });
      },
      signOut: function () { wr('session', null); fire(); return Promise.resolve(); },
      reset: function () { fail('Em modo demonstração não há recuperação de senha. Com o Supabase ativo, o e-mail de redefinição é enviado.'); },
      onRecovery: function () { },
      updatePassword: function (pw) {
        if ((pw || '').length < 8) fail('A senha precisa ter pelo menos 8 caracteres.');
        var email = rd('session', null), us = users(); if (!email || !us[email]) fail('Entre novamente.');
        return sha(pw).then(function (h) { us[email].hash = h; us[email].mustPw = false; wr('users', us); });
      },
      removeInvite: function () { return Promise.resolve(); },
      loadProfile: function (uid) {
        var us = users(), k = Object.keys(us).filter(function (e) { return us[e].uid === uid; })[0];
        var u = k && us[k];
        var m = u && wsd(u.wid).members[u.uid];
        return Promise.resolve(u ? { wid: u.wid, role: u.role, name: u.name, email: u.email, dept: (m && m.dept) || '', photo: (m && m.photo) || '', mustPw: !!u.mustPw } : null);
      },
      listen: function (wid, cb) {
        var s = { wid: wid, cb: cb }; subs.push(s);
        setTimeout(function () { push(s); }, 0);
        return function () { subs = subs.filter(function (x) { return x !== s; }); };
      },
      save: function (wid, coll, obj) { var d = wsd(wid); d[coll][obj.id] = clean(obj); put(wid, d); return Promise.resolve(); },
      create: function (wid, coll, obj) { var d = wsd(wid); if (d[coll][obj.id]) return Promise.resolve(false); d[coll][obj.id] = clean(obj); put(wid, d); return Promise.resolve(true); },
      remove: function (wid, coll, id, pass, mode) {
        var d = wsd(wid); if (d.delPass && d.delPass !== (pass || '')) fail('Senha de exclusão incorreta.');
        delete d[coll][id];
        if (coll === 'people') goneOwner(d, id, mode);
        if (coll === 'tasks') goneTask(d, id);
        put(wid, d); return Promise.resolve();
      },
      orphansInfo: function (wid) {
        var d = wsd(wid), n = 0, names = {}; Object.keys(d.tasks).forEach(function (k) { if (orphanT(d, d.tasks[k])) { n++; names[d.tasks[k].assignedName || '(sem nome)'] = 1; } });
        var cm = Object.keys(d.comments).filter(function (k) { return !d.tasks[d.comments[k].taskId]; }).length;
        var ph = Object.keys(d.attachments).filter(function (k) { return !d.tasks[d.attachments[k].taskId]; }).length;
        return Promise.resolve({ allowed: true, tasks: n, names: Object.keys(names), comments: cm, photos: ph, teamRefs: 0 });
      },
      orphansFix: function (wid, mode, pass) {
        var d = wsd(wid); if (d.delPass && d.delPass !== (pass || '')) fail('Senha de exclusão incorreta.');
        var ids = {}, n = 0; Object.keys(d.tasks).forEach(function (k) { var t = d.tasks[k]; if (!orphanT(d, t)) return; if (!t.assignedTo) { if (mode === 'delete') { goneTask(d, k); n++; } } else ids[t.assignedTo] = 1; });
        Object.keys(ids).forEach(function (o) { Object.keys(d.tasks).forEach(function (k) { if (d.tasks[k].assignedTo === o) n++; }); goneOwner(d, o, mode); });
        Object.keys(d.comments).forEach(function (k) { if (!d.tasks[d.comments[k].taskId]) delete d.comments[k]; });
        Object.keys(d.attachments).forEach(function (k) { if (!d.tasks[d.attachments[k].taskId]) delete d.attachments[k]; });
        put(wid, d); return Promise.resolve({ tasks: n });
      },
      delInfo: function (wid) {
        var d = wsd(wid), me = curUser(), v = me && (me.role === 'gestor' || (d.delViewers || []).indexOf(me.uid) >= 0);
        return Promise.resolve({ has: !!d.delPass, canView: !!v, pass: v ? d.delPass || '' : null, viewers: me && me.role === 'gestor' ? d.delViewers || [] : null });
      },
      setDelPass: function (wid, pass, viewers) {
        pass = pass || ''; if (pass && pass.length < 4) fail('A senha precisa ter ao menos 4 caracteres.');
        var d = wsd(wid); d.delPass = pass; d.delViewers = viewers || []; d.ws = Object.assign({}, d.ws, { rules: Object.assign({}, d.ws.rules || {}, { delLock: !!pass }) }); put(wid, d); return Promise.resolve();
      },
      checkDel: function (pass, wid) { var d = wsd(wid || (curUser() || {}).wid); return Promise.resolve(!d.delPass || d.delPass === (pass || '')); },
      saveWs: function (wid, patch) { var d = wsd(wid); d.ws = Object.assign({}, d.ws, clean(patch)); put(wid, d); return Promise.resolve(); },
      saveMember: function (wid, uid, patch) { var d = wsd(wid); d.members[uid] = Object.assign({}, d.members[uid], clean(patch)); put(wid, d); return Promise.resolve(); },
      addMember: function (wid, o) {
        var email = (o.email || '').trim().toLowerCase();
        if (!o.name) fail('Informe o nome.');
        if (!chkEmail(email)) fail('Digite um e-mail válido.');
        if ((o.pw || '').length < 8) fail('A senha precisa ter pelo menos 8 caracteres.');
        var us = users();
        if (us[email]) fail('Este e-mail já está cadastrado.');
        return sha(o.pw).then(function (h) {
          var uid = nid();
          us[email] = { uid: uid, email: email, hash: h, name: o.name.trim(), wid: wid, role: o.role || 'tecnico', mustPw: true };
          wr('users', us);
          var d = wsd(wid);
          d.members[uid] = { uid: uid, name: o.name.trim(), email: email, role: o.role || 'tecnico', dept: o.dept || '', prefs: {} };
          put(wid, d);
        });
      },
      setRole: function (wid, uid, role, dept) {
        var us = users(); Object.keys(us).forEach(function (e) { if (us[e].uid === uid) us[e].role = role; }); wr('users', us);
        return this.saveMember(wid, uid, { role: role, dept: dept || '' });
      },
      /* fotos das tarefas (no demo ficam no navegador) */
      notifAdd: function (wid, uids, obj) {
        var d = wsd(wid); uids.forEach(function (u) { var o = Object.assign({}, obj, { id: obj.id + '-' + u.slice(0, 8), uid: u }); d.notifs[o.id] = o; }); put(wid, d); return Promise.resolve();
      },
      notifSave: function (wid, list) {
        var d = wsd(wid), me = curUser(); list.forEach(function (n) { var o = d.notifs[n.id]; if (o && me && o.uid === me.uid) d.notifs[n.id] = Object.assign({}, n, { uid: o.uid }); }); put(wid, d); return Promise.resolve();
      },
      notifDel: function (wid, ids) {
        var d = wsd(wid), me = curUser(); ids.forEach(function (id) { var o = d.notifs[id]; if (o && me && o.uid === me.uid) delete d.notifs[id]; }); put(wid, d); return Promise.resolve();
      },
      listAtt: function (wid, taskId) {
        var d = wsd(wid), a = d.attachments;
        return Promise.resolve(Object.keys(a).map(function (k) { return a[k]; }).filter(function (x) { return x.taskId === taskId; })
          .map(function (x) { return { id: x.id, name: x.name, thumb: x.thumb, by: x.byUid, byName: x.byName, at: x.at, mime: x.mime || '', size: x.size || 0 }; }));
      },
      getAtt: function (wid, id) { var x = wsd(wid).attachments[id]; return Promise.resolve(x ? x.full : ''); },
      addAtt: function (wid, a) {
        var d = wsd(wid); d.attachments[a.id] = clean(a);
        try { localStorage.setItem(K + 'ws_' + wid, JSON.stringify(d)); } catch (e) { fail('Sem espaço no navegador para guardar a foto (modo demonstração).'); }
        return Promise.resolve();
      },
      delAtt: function (wid, id, pass) { var d = wsd(wid); if (d.delPass && d.delPass !== (pass || '')) fail('Senha de exclusão incorreta.'); delete d.attachments[id]; wr('ws_' + wid, d); return Promise.resolve(); },
      pushSave: function () { return Promise.resolve(); }, pushDel: function () { return Promise.resolve(); }, pushNotify: function () { return Promise.resolve(); },
      removeMember: function (wid, uid, pass, mode) {
        var d = wsd(wid); if (d.delPass && d.delPass !== (pass || '')) fail('Senha de exclusão incorreta.');
        var us = users(); Object.keys(us).forEach(function (e) { if (us[e].uid === uid) delete us[e]; }); wr('users', us);
        delete d.members[uid]; goneOwner(d, uid, mode); put(wid, d); return Promise.resolve();
      }
    };
  }

  /* ====================== SUPABASE ====================== */
  function supabaseImpl() {
    var V = '2.45.4', sb, active = null, recoveryCb = null;
    var COLL = { tasks: 1, fields: 1, teams: 1, people: 1, departments: 1, comments: 1, recurring: 1 };
    var OPTIONAL = { departments: 1, comments: 1, recurring: 1, notifs: 1 };
    var warned = {}; // tabelas novas: se o banco ainda não foi atualizado, o app segue sem elas
    function ptMsg(e) {
      var m = ((e && (e.message || e.error_description)) || String(e || '')).toLowerCase();
      if (/invalid login credentials/.test(m)) return 'E-mail ou senha incorretos.';
      if (/email not confirmed/.test(m)) return 'Confirme seu e-mail pelo link que enviamos e tente de novo.';
      if (/already registered|already been registered/.test(m)) return 'Este e-mail já está cadastrado.';
      if (/at least \d+ characters|weak/.test(m)) return 'A senha precisa ter pelo menos 6 caracteres.';
      if (/unable to validate email|invalid email|invalid format/.test(m)) return 'Digite um e-mail válido.';
      if (/rate limit|too many|security purposes/.test(m)) return 'Muitas tentativas. Aguarde um pouco e tente de novo.';
      if (/failed to fetch|network|load failed/.test(m)) return 'Sem conexão com a internet.';
      if (/row-level security|permission denied|sem permiss/.test(m)) return 'Sem permissão para essa ação.';
      if (/duplicate key|unique/.test(m)) return 'Esse registro já existe.';
      // mensagens em português (as nossas regras do banco) o usuário pode ler; o resto é técnico e fica escondido
      var raw = (e && (e.message || e.error_description)) || '';
      if (/[áàâãéêíóôõúç]|\b(você|não|só|permitido|bloqueada|funcionário|gestor)\b/i.test(raw) && !/violates|relation|column|syntax|function|jwt|pgrst|schema|constraint/i.test(raw)) return raw;
      try { console.debug('[erro técnico]', e); } catch (x) { }
      return SUPPORT;
    }
    function wrap(p) {
      return Promise.resolve(p).then(function (r) { if (r && r.error) throw r.error; return r; })
        .catch(function (e) { if (e && e.pt) throw e; var err = new Error(ptMsg(e)); err.pt = true; throw err; });
    }
    function loadScript(src) {
      return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = function () { rej(new Error('Não foi possível carregar o Supabase (sem internet?)')); }; document.head.appendChild(s); });
    }
    function mapMember(r) { return { uid: r.id, name: r.name, email: r.email, role: r.role, dept: r.dept || '', prefs: r.prefs || {} }; }
    /* ---- Fila offline: gravações sem internet ficam guardadas e seguem quando a conexão volta ---- */
    var QK = 'ft_queue', lastUid = null, flushing = false;
    function qGet() { try { return JSON.parse(localStorage.getItem(QK) || '[]'); } catch (e) { return []; } }
    function qSet(a) { try { localStorage.setItem(QK, JSON.stringify(a)); } catch (e) { } }
    function isNet(e) { return !!e && (e instanceof TypeError || /failed to fetch|network|load failed|fetch|timeout/i.test((e.message || '') + ' ' + (e.name || ''))); }
    var QCOLL = { tasks: 1, comments: 1 }, qSeen = {};
    /* cópia local dos dados: permite abrir o app sem internet (somente depois de já ter entrado uma vez) */
    var SNK = 'ft_snap', off = false, snapMem = null, snapT = null;
    function snapGet() { if (snapMem) return snapMem; try { snapMem = JSON.parse(localStorage.getItem(SNK) || 'null'); } catch (e) { } return snapMem || (snapMem = { d: {} }); }
    function snapSave() { clearTimeout(snapT); snapT = setTimeout(function () { try { localStorage.setItem(SNK, JSON.stringify(snapMem)); } catch (e) { try { var m = snapMem; m.d = {}; localStorage.setItem(SNK, JSON.stringify({ user: m.user, profile: m.profile, d: {} })); } catch (x) { } } }, 700); }
    function snapPut(k, v) { snapGet()[k] = v; snapSave(); }
    function snapClear() { snapMem = { d: {} }; clearTimeout(snapT); try { localStorage.removeItem(SNK); } catch (e) { } }
    function offErr() { return Object.assign(new Error('Você está sem internet. Esta ação precisa de conexão.'), { pt: 1 }); }
    function qEvent(o) { try { window.dispatchEvent(new CustomEvent('ft-queue', { detail: o || {} })); } catch (e) { } }
    function rawSave(wid, coll, row) {
      return Promise.resolve(sb.from(coll).update({ data: row, updated_at: new Date().toISOString() }).eq('wid', wid).eq('id', row.id).select('id')).then(function (r) {
        if (r.error) throw r.error; if (r.data && r.data.length) return;
        return Promise.resolve(sb.from(coll).insert({ wid: wid, id: row.id, data: row })).then(function (r2) { if (r2.error) throw r2.error; });
      });
    }
    function enqueue(wid, coll, row) {
      var q = qGet().filter(function (x) { return !(x.wid === wid && x.coll === coll && x.row.id === row.id); });
      q.push({ wid: wid, coll: coll, row: row, uid: lastUid, ts: Date.now(), seen: (qSeen[wid + coll] || (qGet().filter(function (x) { return x.wid === wid && x.coll === coll && x.row.id === row.id; })[0] || {}).seen || 0) }); qSet(q);
      if (active && active.push) active.push(coll); qEvent({ pending: q.length });
      return Promise.resolve();
    }
    function flushQueue() {
      if (flushing || navigator.onLine === false || !sb) return Promise.resolve();
      var items = qGet().filter(function (x) { return !x.uid || x.uid === lastUid; }); if (!items.length) return Promise.resolve();
      flushing = true; var sent = 0, failed = 0, touched = {};
      var next = function (i) {
        if (i >= items.length) return;
        var it = items[i];
        return rawSave(it.wid, it.coll, it.row).then(function () { sent++; touched[it.coll] = 1; drop(it); }, function (e) { if (isNet(e)) throw e; failed++; drop(it); }).then(function () { return next(i + 1); });
      };
      function drop(it) { qSet(qGet().filter(function (x) { return !(x.wid === it.wid && x.coll === it.coll && x.row.id === it.row.id && x.ts === it.ts); })); }
      return Promise.resolve(next(0)).catch(function () { }).then(function () { flushing = false; if (active) Object.keys(touched).forEach(function (c) { active.refresh(c); }); qEvent({ pending: qGet().length, sent: sent, failed: failed }); });
    }
    function autoOn() { return !!(window.A && window.A.prefs && window.A.prefs.syncMode === 'auto'); }
    window.addEventListener('online', function () { setTimeout(function () { if (autoOn()) flushQueue(); else if (qGet().length) qEvent({ pending: qGet().length, ask: true }); }, 400); });
    DB.queueInfo = function () { // lista o que está guardado e marca o que mudou no banco enquanto você estava sem internet
      var items = qGet().filter(function (x) { return !x.uid || x.uid === lastUid; }), out = items.map(function (x) { return { coll: x.coll, id: x.row.id, title: x.row.title || x.row.text || 'Item', conflict: false, ts: x.ts }; });
      if (!items.length || navigator.onLine === false || !sb) return Promise.resolve(out);
      var by = {}; items.forEach(function (x) { (by[x.wid + '|' + x.coll] = by[x.wid + '|' + x.coll] || []).push(x); });
      return Promise.all(Object.keys(by).map(function (k) {
        var g = by[k], ids = g.map(function (x) { return x.row.id; });
        return Promise.resolve(sb.from(g[0].coll).select('id,updated_at').eq('wid', g[0].wid).in('id', ids)).then(function (r) {
          (r.data || []).forEach(function (d) { var it = g.filter(function (x) { return x.row.id === d.id; })[0]; if (it && it.seen && new Date(d.updated_at).getTime() > it.seen) out.forEach(function (o) { if (o.id === d.id && o.coll === it.coll) o.conflict = true; }); });
        }, function () { });
      })).then(function () { return out; });
    };
    DB.queueSync = function () { return flushQueue(); };
    DB.queueDiscard = function () {
      var mine = qGet().filter(function (x) { return !x.uid || x.uid === lastUid; }), colls = {}; mine.forEach(function (x) { colls[x.coll] = 1; });
      qSet(qGet().filter(function (x) { return x.uid && x.uid !== lastUid; }));
      if (active) Object.keys(colls).forEach(function (c) { active.refresh(c); }); qEvent({ pending: qGet().length, discarded: mine.length });
    };
    DB.pending = function () { return useSb ? qGet().length : 0; };
    function colMissing(e, col) { return !!(e && new RegExp(col).test(e.message || '')); }

    return {
      hasSb: function () { return !!sb || off; },
      isOff: function () { return off; },
      init: function () {
        if (sb) return Promise.resolve();
        if (navigator.onLine === false && snapGet().user && !(window.supabase && window.supabase.createClient)) { off = true; return Promise.resolve(); }
        var cdn = function () { return loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@' + V + '/dist/umd/supabase.js'); };
        // usa a cópia do próprio site (vendor/supabase.js) só se supabase-config.js tiver SUPABASE_LOCAL = true: evita bloqueio de rastreamento do navegador; senão, CDN
        var p = window.supabase && window.supabase.createClient ? Promise.resolve() : (window.SUPABASE_LOCAL ? loadScript('vendor/supabase.js').then(function () { if (!(window.supabase && window.supabase.createClient)) return cdn(); }, cdn) : cdn());
        return p.then(function () {
          sb = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
        }).catch(function (e) {
          if (snapGet().user && navigator.onLine === false) { off = true; return; }
          /* auto-reparo: se o navegador ficou com uma versão antiga/defeituosa guardada, limpa e recarrega uma vez */
          var healed = false; try { healed = sessionStorage.getItem('ft_heal') === '1'; } catch (x) { }
          if (!healed && navigator.onLine !== false) {
            try { sessionStorage.setItem('ft_heal', '1'); } catch (x) { }
            var done = function () { location.reload(); };
            var u = navigator.serviceWorker && navigator.serviceWorker.getRegistrations ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : Promise.resolve();
            u.then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : 0; }).then(done, done);
            return new Promise(function () { });
          }
          throw e;
        });
      },
      onAuth: function (cb) {
        if (off) { var su = snapGet().user; lastUid = su.uid; window.addEventListener('online', function () { setTimeout(function () { location.reload(); }, 600); }); setTimeout(function () { cb(su); }, 0); return; }
        sb.auth.onAuthStateChange(function (ev, session) {
          lastUid = session && session.user ? session.user.id : null; if (session && session.user) snapPut('user', { uid: session.user.id, email: session.user.email }); if (lastUid) setTimeout(function () { if (autoOn()) flushQueue(); else if (qGet().length) qEvent({ pending: qGet().length, ask: true }); }, 1200);
          if (ev === 'PASSWORD_RECOVERY') { if (recoveryCb) setTimeout(recoveryCb, 0); }
          cb(session && session.user ? { uid: session.user.id, email: session.user.email } : null);
        });
      },
      onRecovery: function (cb) { recoveryCb = cb; },
      signIn: function (email, pw) {
        email = (email || '').trim();
        return sb.auth.signInWithPassword({ email: email, password: pw }).then(function (r) {
          if (!r.error) return;
          // primeiro acesso: e-mail + senha gerada pelo gestor (convite) -> cria a conta automaticamente
          return sb.rpc('invite_login', { em: email, pw: pw }).then(function (q) {
            var nm = q && q.data;
            if (!nm || typeof nm !== 'string') return wrap(Promise.resolve({ error: r.error }));
            return sb.auth.signUp({ email: email, password: pw, options: { data: { name: nm, mustPw: true } } }).then(function (u) {
              if (u.error) throw u.error;
              if (u.data && u.data.session) return;
              return sb.auth.signInWithPassword({ email: email, password: pw }).then(function (z) { if (z.error) throw z.error; });
            });
          });
        }).then(function () { });
      },
      signUp: function (o) {
        var email = (o.email || '').trim();
        if (!o.name) fail('Preencha o seu nome.');
        if (!chkEmail(email)) fail('Digite um e-mail válido.');
        if ((o.pw || '').length < 8) fail('A senha precisa ter pelo menos 8 caracteres.');
        return wrap(sb.auth.signUp({ email: email, password: o.pw, options: { data: { company: (o.company || '').trim(), name: o.name.trim() }, emailRedirectTo: location.origin + location.pathname } })).then(function (r) {
          var u = r.data && r.data.user;
          if (u && u.identities && !u.identities.length) fail('Este e-mail já está cadastrado.');
          if (!r.data.session) return 'confirm'; // confirmação de e-mail ligada: a pessoa precisa clicar no link
        });
      },
      signOut: function () { snapClear(); if (off) { setTimeout(function () { location.reload(); }, 50); return Promise.resolve(); } return sb.auth.signOut(); },
      reset: function (email) { return wrap(sb.auth.resetPasswordForEmail((email || '').trim(), { redirectTo: location.origin + location.pathname })); },
      updatePassword: function (pw) {
        if ((pw || '').length < 8) fail('A senha precisa ter pelo menos 8 caracteres.');
        return wrap(sb.auth.updateUser({ password: pw, data: { mustPw: false } }));
      },
      loadProfile: function (uid) {
        if (off) return Promise.resolve(snapGet().profile || null);
        return this._lp(uid).then(function (p) { if (p) snapPut('profile', p); return p; });
      },
      _lp: function (uid) {
        return wrap(sb.rpc('ensure_profile')).then(function (r) {
          var p = r.data; if (Array.isArray(p)) p = p[0];
          if (!(p && p.id)) return null;
          return sb.auth.getUser().then(function (g) { var md = (g.data && g.data.user && g.data.user.user_metadata) || {}; return { wid: p.wid, role: p.role, name: p.name, email: p.email, dept: p.dept || '', photo: '', mustPw: !!md.mustPw }; }, function () { return { wid: p.wid, role: p.role, name: p.name, email: p.email, dept: p.dept || '' }; });
        });
      },
      listen: function (wid, cb) {
        var timers = {}, closed = false;
        var seqs = {}, lastRows = {};
        function overlay(c, rows) {
          var q = qGet().filter(function (x) { return x.wid === wid && x.coll === c; }); if (!q.length) return rows;
          var m = {}; rows = rows.slice(); rows.forEach(function (r, i) { m[r.id] = i; });
          q.forEach(function (x) { if (m[x.row.id] != null) rows[m[x.row.id]] = x.row; else { m[x.row.id] = rows.length; rows.push(x.row); } }); return rows;
        }
        var snapD = function () { var d = snapGet().d; return d[wid] || (d[wid] = {}); };
        if (off) {
          var deliver = function (c) { var rows = snapD()[c]; if (rows === undefined || !cb[c]) return; cb[c](c === 'ws' || c === 'notifs' ? rows : overlay(c, rows)); };
          var offAll = ['ws', 'members', 'invites', 'tasks', 'fields', 'teams', 'people', 'departments', 'comments', 'recurring', 'notifs'];
          offAll.forEach(function (c) { if (snapD()[c] === undefined && cb[c] && c !== 'ws') cb[c]([]); else deliver(c); });
          active = { refresh: deliver, push: deliver };
          return function () { active = null; };
        }
        (function () { var raw = cb; cb = {}; Object.keys(raw).forEach(function (k) { cb[k] = typeof raw[k] === 'function' && k !== 'error' ? function (v) { try { snapD()[k] = v; snapSave(); } catch (e) { } return raw[k].apply(null, arguments); } : raw[k]; }); })();
        function fetchOne(c) {
          if (navigator.onLine === false) return;
          var q, my = seqs[c] = (seqs[c] || 0) + 1, stale = function () { return closed || my !== seqs[c]; }; // ignora respostas antigas que chegam fora de ordem
          if (c === 'ws') {
            var mapWs = function (r) { return r.data ? { id: r.data.id, name: r.data.name, logo: r.data.logo || '', seeded: !!r.data.seeded, pauseReasons: Array.isArray(r.data.pause_reasons) ? r.data.pause_reasons : undefined, rules: r.data.rules || undefined } : {}; };
            q = sb.from('workspaces').select('id,name,logo,seeded,pause_reasons,rules').eq('id', wid).maybeSingle().then(function (r) {
              // banco ainda sem as colunas novas (falta rodar o atualizar-banco.sql): segue com o básico
              if (r.error && (colMissing(r.error, 'pause_reasons') || colMissing(r.error, 'rules'))) return sb.from('workspaces').select('id,name,logo,seeded').eq('id', wid).maybeSingle();
              return r;
            }).then(function (r) { if (r.error) throw r.error; if (stale()) return; cb.ws(mapWs(r)); });
          }
          else if (c === 'members') q = sb.from('profiles').select('id,name,email,role,prefs,dept').eq('wid', wid).then(function (r) { if (r.error && colMissing(r.error, 'dept')) return sb.from('profiles').select('id,name,email,role,prefs').eq('wid', wid); return r; }).then(function (r) { if (r.error) throw r.error; if (stale()) return; cb.members(r.data.map(mapMember)); });
          else if (c === 'invites') q = sb.from('invites').select('id,email,name,role,dept,tmp').eq('wid', wid).then(function (r) { if (r.error && (colMissing(r.error, 'tmp') || colMissing(r.error, 'dept'))) return sb.from('invites').select('id,email,name,role').eq('wid', wid); return r; }).then(function (r) { if (r.error || stale()) return; cb.invites && cb.invites(r.data || []); });
          else if (c === 'notifs') q = sb.from('notifs').select('id,data,created_at').eq('wid', wid).order('created_at', { ascending: false }).limit(80).then(function (r) { if (r.error) { if (!stale()) cb.notifs && cb.notifs([]); return; } if (stale()) return; cb.notifs && cb.notifs(r.data.map(function (x) { return x.data; })); });
          else q = sb.from(c).select('data').eq('wid', wid).then(function (r) { if (r.error && OPTIONAL[c]) { if (!stale()) { cb[c]([]); if (!warned[c] && cb.error && !(c === 'recurring' && /permission|row-level/i.test(r.error.message || ''))) { warned[c] = 1; cb.error(new Error('Banco desatualizado: rode o atualizar-banco.sql no Supabase (faltou: ' + c + ').')); } } return; } if (r.error) throw r.error; if (stale()) return; var rows = r.data.map(function (x) { return x.data; }); lastRows[c] = rows; qSeen[wid + c] = Date.now(); cb[c](overlay(c, rows)); });
          return Promise.resolve(q).catch(function (e) { if (!closed && cb.error) cb.error(new Error(ptMsg(e))); });
        }
        function later(c) { clearTimeout(timers[c]); timers[c] = setTimeout(function () { if (!closed) fetchOne(c); }, 120); }
        var all = ['ws', 'members', 'invites', 'tasks', 'fields', 'teams', 'people', 'departments', 'comments', 'recurring', 'notifs'];
        all.forEach(fetchOne);
        var ch = sb.channel('ws-' + wid), T = { ws: ['workspaces', 'id=eq.' + wid], members: ['profiles', 'wid=eq.' + wid], invites: ['invites', 'wid=eq.' + wid] };
        all.forEach(function (c) {
          var t = T[c] || [c, 'wid=eq.' + wid];
          ch.on('postgres_changes', { event: '*', schema: 'public', table: t[0], filter: t[1] }, function () { later(c); });
        });
        ch.subscribe();
        var poll = setInterval(function () { if (!closed && !document.hidden) all.forEach(fetchOne); }, 30000); // garantia caso o tempo real esteja desligado
        active = { refresh: later, push: function (c) { if (cb[c] && lastRows[c]) cb[c](overlay(c, lastRows[c])); } };
        return function () { closed = true; clearInterval(poll); active = null; try { sb.removeChannel(ch); } catch (e) { } };
      },
      save: function (wid, coll, obj) {
        var row = clean(obj);
        if (off && !QCOLL[coll]) return Promise.reject(offErr());
        if (QCOLL[coll] && (navigator.onLine === false || off)) return enqueue(wid, coll, row);
        // atualiza primeiro (respeita as regras de técnico); se não existir, insere
        return rawSave(wid, coll, row).catch(function (e) {
          if (QCOLL[coll] && isNet(e)) return enqueue(wid, coll, row);
          return wrap(Promise.reject(e));
        }).then(function () { if (active) active.refresh(coll); });
      },
      create: function (wid, coll, obj) { // só insere; se já existir (outro aparelho criou antes), não sobrescreve
        var row = clean(obj);
        return Promise.resolve(sb.from(coll).insert({ wid: wid, id: row.id, data: row })).then(function (r) {
          if (r && r.error) { if (r.error.code === '23505' || /duplicate/i.test(r.error.message || '')) return false; throw r.error; }
          if (active) active.refresh(coll); return true;
        }).catch(function (e) { if (e && (e.code === '23505' || /duplicate/i.test(e.message || ''))) return false; var err = new Error(ptMsg(e)); err.pt = true; throw err; });
      },
      remove: function (wid, coll, id, pass, mode) { return wrap(sb.rpc('del_item', { coll: coll, rid: id, pass: pass || '', mode: mode === 'delete' ? 'delete' : 'keep' })).then(function () { if (active && COLL[coll]) active.refresh(coll); }); },
      delInfo: function () { return wrap(sb.rpc('del_info')).then(function (r) { return r.data || { has: false, canView: false }; }); },
      setDelPass: function (wid, pass, viewers) { return wrap(sb.rpc('set_del_pass', { new_pass: pass || '', new_viewers: (viewers || []).join(',') })).then(function () { if (active) active.refresh('ws'); }); },
      checkDel: function (pass) { return wrap(sb.rpc('del_pass_ok', { p: pass || '' })).then(function (r) { return r.data === true; }); },
      saveWs: function (wid, patch) {
        var p = {}; ['name', 'logo', 'seeded'].forEach(function (k) { if (patch[k] !== undefined) p[k] = patch[k]; });
        if (patch.pauseReasons !== undefined) p.pause_reasons = patch.pauseReasons;
        if (patch.rules !== undefined) p.rules = patch.rules;
        return wrap(sb.from('workspaces').update(p).eq('id', wid)).then(function () { if (active) active.refresh('ws'); });
      },
      saveMember: function (wid, uid, patch) {
        if (patch.prefs === undefined) return Promise.resolve();
        return wrap(sb.from('profiles').update({ prefs: clean(patch.prefs) }).eq('id', uid));
      },
      addMember: function (wid, o) {
        var email = (o.email || '').trim().toLowerCase();
        if (!o.name) fail('Informe o nome.');
        if (!chkEmail(email)) fail('Digite um e-mail válido.');
        var row = { wid: wid, email: email, name: o.name.trim(), role: o.role || 'tecnico', tmp: o.pw || '' }; if (o.dept) row.dept = o.dept;
        /* limpa um login antigo "órfão" do mesmo e-mail (exclusões antigas) para a senha gerada funcionar */
        var rel = Promise.resolve(sb.rpc('release_email', { p_email: email })).then(function () {}, function () {});
        return rel.then(function () { return wrap(sb.from('invites').insert(row)); }).then(function () { if (active) active.refresh('invites'); })
          .catch(function (e) { if (/duplicate|unique/i.test(e.message)) fail('Este e-mail já foi convidado.'); throw e; });
      },
      removeInvite: function (wid, id, pass) { return wrap(sb.rpc('del_invite', { inv: id, pass: pass || '' })).then(function () { if (active) active.refresh('invites'); }); },
      setRole: function (wid, uid, role, dept) {
        return wrap(sb.rpc('set_member', { target: uid, new_role: role, new_dept: dept || '' })).then(function () { if (active) active.refresh('members'); });
      },
      /* fotos das tarefas: carregadas só quando a tarefa é aberta (miniatura) e a imagem inteira só ao tocar */
      notifAdd: function (wid, uids, obj) {
        var rows = uids.map(function (u) { var o = Object.assign({}, obj, { id: obj.id + '-' + u.slice(0, 8) }); return { wid: wid, id: o.id, uid: u, data: o }; });
        return Promise.resolve(sb.from('notifs').insert(rows)).then(function (r) { if (r && r.error) return; });
      },
      notifSave: function (wid, list) {
        return Promise.all(list.map(function (n) { return sb.from('notifs').update({ data: n }).eq('wid', wid).eq('id', n.id); })).then(function () { if (active) active.refresh('notifs'); });
      },
      notifDel: function (wid, ids) {
        return Promise.resolve(sb.from('notifs').delete().eq('wid', wid).in('id', ids)).then(function () { if (active) active.refresh('notifs'); });
      },
      listAtt: function (wid, taskId) {
        return wrap(sb.from('attachments').select('id,name,thumb,by_uid,by_name,created_at,mime,size').eq('wid', wid).eq('task_id', taskId)).then(function (r) {
          return (r.data || []).map(function (x) { return { id: x.id, name: x.name, thumb: x.thumb, by: x.by_uid, byName: x.by_name, at: Date.parse(x.created_at) || 0, mime: x.mime || '', size: x.size || 0 }; });
        });
      },
      getAtt: function (wid, id) { return wrap(sb.from('attachments').select('id,full_img').eq('wid', wid).eq('id', id)).then(function (r) { return r.data && r.data[0] ? r.data[0].full_img : ''; }); },
      addAtt: function (wid, a) { return wrap(sb.from('attachments').insert({ wid: wid, id: a.id, task_id: a.taskId, name: a.name, thumb: a.thumb, full_img: a.full, by_uid: a.byUid, by_name: a.byName, mime: a.mime || '', size: a.size || 0 })); },
      delAtt: function (wid, id, pass) { return wrap(sb.rpc('del_item', { coll: 'attachments', rid: id, pass: pass || '' })); },
      removeMember: function (wid, uid, pass, mode) { return wrap(sb.rpc('del_member', { target: uid, pass: pass || '', mode: mode === 'delete' ? 'delete' : 'keep' })).then(function () { if (active) { active.refresh('members'); active.refresh('tasks'); active.refresh('teams'); } }); },
      orphansInfo: function () { return wrap(sb.rpc('orphans_info', {})).then(function (r) { return r.data || { allowed: false }; }); },
      orphansFix: function (wid, mode, pass) { return wrap(sb.rpc('orphans_fix', { mode: mode === 'delete' ? 'delete' : 'keep', pass: pass || '' })).then(function (r) { if (active) { active.refresh('tasks'); active.refresh('teams'); active.refresh('comments'); } return (r && r.data) || {}; }); },
      /* Notificações push (aparelho assina; o servidor /api/push envia) */
      pushSave: function (wid, uid, sub, tz) {
        var j = sub.toJSON ? sub.toJSON() : sub, k = j.keys || {};
        return wrap(sb.from('push_subs').upsert({ wid: wid, uid: uid, endpoint: j.endpoint, p256dh: k.p256dh, auth: k.auth, tz: tz }, { onConflict: 'endpoint' }));
      },
      pushDel: function (endpoint) { return wrap(sb.from('push_subs').delete().eq('endpoint', endpoint)); },
      pushNotify: function (uids, title, body, url) {
        if (!uids || !uids.length) return Promise.resolve();
        return Promise.resolve(sb.auth.getSession()).then(function (r) {
          var tok = r && r.data && r.data.session && r.data.session.access_token; if (!tok) return;
          return fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok }, body: JSON.stringify({ uids: uids, title: title, body: body, url: url || '#tarefas' }) });
        }).then(function () { }, function () { });
      }
    };
  }

  var impl = useSb ? supabaseImpl() : demo();
  DB.pushReady = !!(useSb && window.PUSH_PUBLIC_KEY);
  // Erros de validação sempre chegam como promessa rejeitada (nunca estouram direto na tela)
  var SAFE = { signIn: 1, signUp: 1, reset: 1, addMember: 1, loadProfile: 1, updatePassword: 1, remove: 1, removeMember: 1, orphansInfo: 1, orphansFix: 1, notifAdd: 1, notifSave: 1, notifDel: 1, delAtt: 1, setDelPass: 1 };
  Object.keys(impl).forEach(function (k) {
    var NEEDSB = { signIn: 1, signUp: 1, reset: 1, updatePassword: 1, loadProfile: 1 };
    DB[k] = SAFE[k] ? function () {
      var a = arguments;
      try {
        if (useSb && NEEDSB[k] && impl.hasSb && !impl.hasSb()) return impl.init().then(function () { return impl[k].apply(impl, a); }, function () { return Promise.reject(Object.assign(new Error('Não foi possível conectar ao servidor. Verifique sua internet e tente novamente.'), { pt: 1 })); });
        return Promise.resolve(impl[k].apply(impl, a));
      } catch (e) { return Promise.reject(e); }
    } : impl[k].bind(impl);
  });
  if (useSb) { var OFFOK = { hasSb: 1, isOff: 1, init: 1, onAuth: 1, onRecovery: 1, loadProfile: 1, listen: 1, save: 1, signOut: 1, _lp: 1 };
    Object.keys(impl).forEach(function (k) { if (OFFOK[k]) return; var orig = DB[k]; DB[k] = function () { if (impl.isOff && impl.isOff()) return Promise.reject(Object.assign(new Error('Você está sem internet. Esta ação precisa de conexão.'), { pt: 1 })); return orig.apply(this, arguments); }; }); }
  DB.isOffline = function () { return !!(impl.isOff && impl.isOff()); };
  DB.newId = nid;
})();
