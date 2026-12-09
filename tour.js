/* Assistente de ajuda flutuante + tour guiado */
(function () {
  var A = window.A, S = A.S, esc = A.esc, ic = A.ic, $ = A.$;
  var tour = null;

  function vis(sel) { var l = A.$$(sel); for (var i = 0; i < l.length; i++) { var r = l[i].getBoundingClientRect(); if (r.width > 0 && r.height > 0) return l[i]; } return null; }
  function steps() {
    var g = A.isGestor(), sp = A.isSup(), mgr = g || sp, adv = A.adv();
    var L = [];
    L.push({ t: 'Bem-vindo ao ' + A.appName, x: 'Este tour mostra, em poucos passos, como usar o sistema. Você pode sair quando quiser em “Pular tour” e refazê-lo depois pelo botão de ajuda.' });
    L.push({ view: 'tarefas', sel: ['#bottom', '#tabs'], t: 'Menu principal', x: 'Aqui ficam as telas do sistema: Hoje, ' + (mgr ? 'Tarefas, ' + (A.canView('dashboard') ? 'Dashboard, ' : '') + 'Relatórios, Equipes' + (g ? ', Campos' : '') + ' e Configurações.' : 'Tarefas, ' + (A.canView('relatorios') ? 'Relatórios ' : '') + 'e Configurações.') });
    L.push({ view: 'agenda', sel: ['.ag-grid', '.ag-mon', '#main'], t: 'Agenda', x: 'Veja as tarefas por dia, semana ou mês, como numa agenda. Toque em um horário vazio para criar uma tarefa já com data e hora; toque em uma tarefa para abrir.' });
    L.push({ view: 'hoje', sel: ['.h-stats', '#main'], t: 'Hoje', x: 'Seu dia em um só lugar: o que está em andamento (com cronômetro), o que está atrasado, o que é para hoje e as pendências. ' + (mgr ? 'Use Minhas / Todas para alternar entre as suas e as da equipe.' : 'Dá para iniciar, pausar e concluir direto daqui.') });
    if (A.canCreate()) L.push({ view: 'tarefas', sel: ['.page-h [data-act=new]', '[data-act=new]'], t: 'Criar uma tarefa', x: 'Toque aqui para criar. Informe o quê, por quê, como, quem faz e o prazo (campos com * são obrigatórios). Nas abas Checklist e Anexos você já deixa a lista de a fazeres e os arquivos (PDF, Excel, Word, fotos…) para quem recebe.' });
    L.push({ view: 'tarefas', sel: ['.task'], t: 'Cartão da tarefa', x: 'Cada cartão mostra o status e o tempo. Use Iniciar, Pausar (com o motivo) e Concluir. Toque no título para abrir o checklist, as fotos e os comentários.', opt: true });
    L.push({ view: 'tarefas', sel: ['#bell-btn'], t: 'Avisos', x: 'O sino mostra, na aba Minhas tarefas, tudo que for atribuído a você ou mudar nas suas tarefas, e avisa sobre atrasos, prazos chegando' + (adv ? ' e pendências de aceite ou conferência' : '') + '. Em Configurações você pode ativar os avisos no celular.' });
    if (mgr) L.push({ view: 'tarefas', sel: ['[data-act=sel-toggle]'], t: 'Ações em lote', x: 'Toque em Selecionar (ou tecla S) para marcar várias tarefas e mudar responsável, data, concluir ou excluir de uma vez.', opt: true });
    if (A.canView('dashboard')) L.push({ view: 'dashboard', sel: ['.tab[href="#dashboard"]', '#main'], t: 'Dashboard', x: 'Um resumo do que está em andamento, atrasado e concluído, com filtros por período, responsável e campos.' });
    if (A.canView('relatorios')) L.push({ view: 'relatorios', sel: ['#main'], t: 'Relatórios', x: 'Tempo trabalhado, tempo parado por motivo e produtividade por período. Dá para exportar para o Excel.' });
    if (A.canView('equipes')) L.push({ view: 'equipes', sel: ['#main'], t: mgr && !g ? 'Minha equipe' : 'Equipes e pessoas', x: g ? 'Cadastre pessoas (com ou sem login), monte equipes' + (adv ? ' e crie departamentos' : '') + '.' : 'Aqui você cuida das pessoas e equipes do seu departamento.' });
    if (g) L.push({ view: 'campos', sel: ['#main'], t: 'Campos e formulário', x: 'Crie campos próprios e configure o formulário da tarefa: ordem, nomes, obrigatórios, o que aparece e as regras de data.' });
    if (adv && A.canView('rotinas')) L.push({ view: 'rotinas', sel: ['#main'], t: 'Rotinas', x: 'Tarefas que se repetem (todo dia, toda semana…) são criadas sozinhas.', opt: true });
    L.push({ view: 'config', sel: ['#main'], t: 'Configurações', x: g ? 'Aqui você define o modo de uso, regras, o formato do cronômetro, permissões, motivos de pausa, logo, usuários, senha de exclusão, limpeza de dados e muito mais.' : 'Ajuste o tema, o formato do cronômetro, os avisos e a sua foto de perfil.' });
    L.push({ view: 'config', sel: ['#me-btn'], t: 'Sua conta', x: 'Toque na sua foto ou inicial para ir às suas configurações e trocar a foto.' });
    L.push({ sel: ['#help-fab'], t: 'Precisa de ajuda?', x: 'Este botão fica sempre aqui. Ele abre o tour, respostas rápidas e o assistente de dúvidas.', last: true });
    return L;
  }

  /* ---------- Perguntas frequentes ---------- */
  function faq() {
    var g = A.isGestor(), mgr = g || A.isSup();
    var Q = [
      ['Como inicio, pauso e concluo uma tarefa?', 'No cartão da tarefa toque em Iniciar. Para parar um momento use Pausar e escolha o motivo. Ao terminar toque em Concluir.'],
      ['Para que serve o checklist, as fotos e os comentários?', 'Toque no título da tarefa para abrir os detalhes. Lá você marca etapas, anexa fotos do serviço e conversa com a equipe.'],
      ['Como sei que saiu versão nova?', 'Aparece um aviso no topo com o botão Atualizar agora. Em Mais > Novidades você vê o histórico do que mudou em cada versão.'],
      ['Posso usar sem internet?', 'Dá para abrir o sistema e continuar registrando tarefas: o que você fizer fica guardado no aparelho (aparece um aviso no topo) e é enviado sozinho quando a internet voltar.'],
      ['Como mando uma tarefa ou relatório por e-mail?', 'Abra os Detalhes da tarefa e toque em E-mail (ou em Relatórios > E-mail). Abrimos o seu app de e-mail com o texto pronto; é só escolher o destinatário.'],
      ['O que é a aba Agenda?', 'Um calendário com visão de Dia, Semana e Mês mostrando que atividade será feita em cada data e horário. Toque num horário vazio para criar tarefa ali.'],
      ['O que é a aba Hoje?', 'É o seu dia em um só lugar: o que está em andamento, atrasado, para hoje e as pendências. Dá para iniciar, pausar e concluir direto dela.'],
      ['Como recebo avisos das minhas tarefas?', 'O sino (aba Minhas tarefas) mostra quando uma tarefa é atribuída a você ou muda. Para receber também no celular, ative em Configurações → Avisos no celular (push).'],
      ['Posso anexar PDF, Excel ou Word na tarefa?', 'Sim. Na criação (aba Anexos) ou nos detalhes da tarefa. Aceita PDF, Excel, Word, PowerPoint, CSV, TXT, ZIP e fotos, até 5 MB cada.'],
      ['Como mudo o formato do cronômetro?', 'Configurações → Cronômetro das tarefas: relógio (01:30:00), por extenso (1 h 30 min) ou ambos. Já salva sozinho.'],
      ['Quais são os atalhos do teclado?', 'No computador: N nova tarefa, / buscar, G e depois H, T, D, R, E ou C para navegar, S selecionar várias e ? para ver a lista.'],
      ['Como mudo para o tema escuro?', 'Toque no ícone de lua/sol no topo da tela.'],
      ['Como troco a minha foto?', 'Vá em Configurações → Minha conta → Adicionar foto. Você pode arrastar e dar zoom para ajustar o corte.'],
      ['Como instalo no celular?', 'Em Configurações há o botão Instalar como aplicativo. No iPhone use Compartilhar → Adicionar à Tela de Início.'],
      ['Esqueci a senha. E agora?', 'Na tela de login toque em “Esqueci a senha” e siga o e-mail. Se foi o gestor que criou seu acesso, peça uma nova senha provisória.']
    ];
    if (A.canCreate()) Q.push(['Como crio uma tarefa?', 'Na aba Tarefas toque em Nova tarefa, preencha o formulário e confirme.']);
    if (g) {
      Q.push(['Como cadastro um funcionário?', 'Configurações → Usuários → Cadastrar. O sistema gera uma senha provisória. Passe o e-mail e a senha; no primeiro acesso a pessoa cria a própria senha.']);
      Q.push(['Como mudo o que aparece no formulário da tarefa?', 'Aba Campos → Formulário da tarefa. Lá você troca nomes, ordem, obrigatórios e regras de data.']);
      Q.push(['Como protejo as exclusões com senha?', 'Configurações → Senha de exclusão. Defina a senha e escolha quem pode vê-la (o olho mostra ou oculta).']);
      Q.push(['Como mudo várias tarefas de uma vez?', 'Em Tarefas toque em Selecionar (ou tecla S), marque as tarefas e use a barra de baixo: Responsável, Data, Concluir ou Excluir.']);
      Q.push(['Excluí um usuário e as tarefas dele continuam. E agora?', 'Ao excluir você escolhe manter ou apagar as tarefas. Para apagar depois: Configurações → Manutenção dos dados → Verificar → Limpar e excluir. Também dá para excluir uma a uma em Relatórios → Detalhe.']);
      Q.push(['Como escolho o tipo de negócio?', 'Configurações → Tipo de negócio. Cada tipo traz campos, motivos de pausa e rotinas prontas.']);
      Q.push(['O que é o modo Comum e o Avançado?', 'Comum é só para tarefas, sem departamentos, aceite e conferência. Avançado liga supervisores, aceite, conferência e regras. Troque em Configurações → Modo de uso.']);
      Q.push(['Posso impedir o funcionário de editar tarefas?', 'Sim. Em Configurações → Regras e permissões desligue “Funcionário pode editar tarefas”.']);
    }
    if (A.isSup()) Q.push(['Como gerencio minha equipe?', 'Em Configurações → Minha equipe você cadastra e remove funcionários do seu departamento. Na aba Equipes você cuida de pessoas e equipes.']);
    if (!mgr) Q.push(['Por que não vejo todas as tarefas?', 'Funcionários veem só as tarefas atribuídas a eles. O gestor e o supervisor acompanham o restante.']);
    return Q;
  }

  /* ---------- Botão flutuante e painel ---------- */
  A.helpMount = function () {
    if (!S.me) return A.helpUnmount();
    if ($('#help-fab')) return;
    var b = document.createElement('button'); b.id = 'help-fab'; b.type = 'button'; b.setAttribute('aria-label', 'Ajuda e tour'); b.title = 'Ajuda e tour'; b.innerHTML = ic('help');
    b.addEventListener('click', function () { var tp = $('#help-tip'); if (tp) tp.remove(); var p = $('#help-panel'); if (p) closePanel(); else openPanel(); });
    document.body.appendChild(b);
    if (!A.prefs.tourDone && !tour) autoStart(0);
    fabApply(b); window.addEventListener('resize', function () { var x = $('#help-fab'); if (x) fabApply(x); });
    fabDrag(b);
  };
  A.helpUnmount = function () { var b = $('#help-fab'); if (b) b.remove(); closePanel(); endTour(true); };
  function closePanel() { var p = $('#help-panel'); if (p) p.remove(); }
  function autoStart(n) {
    setTimeout(function () {
      if (A.prefs.tourDone || tour || !S.me) return;
      if ($('#modal-root').firstChild || $('#cf') || $('#niche-form') || $('#loader.on') || $('#boot:not([hidden])')) { if (n < 40) autoStart(n + 1); return; }
      startTour();
    }, n ? 1500 : 1800);
  }
  /* botão flutuante arrastável: gruda sempre numa das bordas */
  function fabEdge() { var e = A.prefs.fabPos; if (!e || !e.e) return { e: 'right', p: 0.82 }; if (e.e === 'top' || e.e === 'bottom') return { e: e.p > .5 ? 'right' : 'left', p: .82 }; return e; }
  function fabApply(b) {
    var pos = fabEdge(), W = window.innerWidth, H = window.innerHeight, sz = 44, m = 10, top = 64, bot = W < 900 ? 76 : 16, st = b.style;
    st.left = st.right = st.top = st.bottom = 'auto';
    var vy = Math.round(top + pos.p * Math.max(0, H - top - bot - sz)), vx = Math.round(m + pos.p * Math.max(0, W - 2 * m - sz));
    if (pos.e === 'left') { st.left = m + 'px'; st.top = vy + 'px'; }
    else if (pos.e === 'right') { st.right = m + 'px'; st.top = vy + 'px'; }

    document.body.setAttribute('data-fab', pos.e);
  }
  A.fabPlace = function (el) {
    var f = $('#help-fab'); if (!f || !el) return; var r = f.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, st = el.style;
    st.left = st.right = st.top = st.bottom = 'auto';
    if (r.left + r.width / 2 > W / 2) st.right = Math.max(8, W - r.right) + 'px'; else st.left = Math.max(8, r.left) + 'px';
    if (r.top + r.height / 2 > H / 2) { st.bottom = (H - r.top + 10) + 'px'; st.maxHeight = Math.max(160, r.top - 24) + 'px'; } else { st.top = (r.bottom + 10) + 'px'; st.maxHeight = Math.max(160, H - r.bottom - 24) + 'px'; }
  };
  function fabDrag(b) {
    var sx, sy, ox, oy, moved = false, down = false;
    b.style.touchAction = 'none';
    b.addEventListener('pointerdown', function (e) { down = true; moved = false; sx = e.clientX; sy = e.clientY; var r = b.getBoundingClientRect(); ox = r.left; oy = r.top; try { b.setPointerCapture(e.pointerId); } catch (x) { } });
    b.addEventListener('pointermove', function (e) {
      if (!down) return; var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 8) return;
      if (!moved) { moved = true; b.classList.add('drag'); var tp = $('#help-tip'); if (tp) tp.remove(); closePanel(); }
      b.style.right = b.style.bottom = 'auto'; b.style.left = (ox + dx) + 'px'; b.style.top = (oy + dy) + 'px';
    });
    function up() {
      if (!down) return; down = false; b.classList.remove('drag'); if (!moved) return;
      var r = b.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var e = cx < W / 2 ? 'left' : 'right', top = 64, bot = W < 900 ? 76 : 16, p = (r.top - top) / Math.max(1, H - top - bot - r.height);
      p = Math.max(0, Math.min(1, p)); A.savePrefs({ fabPos: { e: e, p: p } }); b.style.transition = 'left .18s,right .18s,top .18s,bottom .18s'; fabApply(b); setTimeout(function () { b.style.transition = ''; }, 250);
      b.setAttribute('data-moved', '1'); setTimeout(function () { b.removeAttribute('data-moved'); }, 300);
    }
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up);
    b.addEventListener('click', function (e) { if (b.getAttribute('data-moved')) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  }
  function offer() {
    if (A.prefs.tourDone || !S.me || $('#help-panel') || tour || $('#help-tip')) return;
    var f = $('#help-fab'); if (!f) return; 
    var t = document.createElement('div'); t.id = 'help-tip'; t.textContent = 'Novo por aqui? Toque para conhecer o sistema.';
    t.addEventListener('click', function () { t.remove(); openPanel('Quer conhecer o sistema em poucos passos?'); });
    document.body.appendChild(t); A.fabPlace(t); setTimeout(function () { if (t.parentNode) t.remove(); }, 12000);
  }
  function openPanel(greet) {
    closePanel();
    var p = document.createElement('div'); p.id = 'help-panel'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', 'Ajuda');
    p.innerHTML = '<div class="hp-h"><b>' + esc(greet || 'Como posso ajudar?') + '</b><button type="button" class="icon-btn" data-hp="close" aria-label="Fechar">' + ic('x') + '</button></div>' +
      '<div class="hp-b"><button type="button" class="btn primary" data-hp="tour">' + ic('play') + 'Fazer o tour guiado</button>' +
      '<div class="fld" style="margin-top:12px"><label class="lab" for="hp-q">Buscar uma dúvida</label><input type="search" id="hp-q" placeholder="Ex.: senha, foto, prazo…" autocomplete="off"></div><div id="hp-list" class="hp-list"></div></div>';
    document.body.appendChild(p); A.fabPlace(p);
    function list() {
      var q = ($('#hp-q').value || '').toLowerCase().trim(), L = faq().filter(function (x) { return !q || (x[0] + ' ' + x[1]).toLowerCase().indexOf(q) >= 0; });
      $('#hp-list').innerHTML = L.length ? L.map(function (x) { return '<details><summary>' + esc(x[0]) + '</summary><p>' + esc(x[1]) + '</p></details>'; }).join('') : '<p class="sub">Nada encontrado. Tente outra palavra ou faça o tour.</p>';
    }
    list();
    p.addEventListener('input', function (e) { if (e.target.id === 'hp-q') list(); });
    p.addEventListener('click', function (e) {
      var b = e.target.closest('[data-hp]'); if (!b) return; var a = b.getAttribute('data-hp');
      if (a === 'close') { closePanel(); if (!A.prefs.tourDone) A.savePrefs({ tourDone: true }); }
      if (a === 'tour') { closePanel(); startTour(); }
    });
  }

  /* ---------- Tour ---------- */
  function startTour() { endTour(true); A.savePrefs({ tourDone: true }); tour = { i: 0, L: steps() }; show(); }
  function endTour(silent) {
    var o = $('#tour-ov'); if (o) o.remove(); var c = $('#tour-card'); if (c) c.remove(); window.removeEventListener('resize', place); document.removeEventListener('keydown', onKey, true);
    tour = null;
  }
  function onKey(e) { if (!tour) return; if (e.key === 'Escape') { e.stopPropagation(); endTour(); } else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); }
  function go(d) {
    if (!tour) return; var n = tour.i + d;
    if (n < 0) return; if (n >= tour.L.length) return endTour();
    tour.i = n; show();
  }
  function target(st) { if (!st.sel) return null; for (var i = 0; i < st.sel.length; i++) { var e = vis(st.sel[i]); if (e) return e; } return null; }
  function show() {
    var st = tour.L[tour.i];
    function render() {
      if (!tour) return;
      var el = target(st);
      if (st.opt && !el) { tour.L.splice(tour.i, 1); if (tour.i >= tour.L.length) return endTour(); st = tour.L[tour.i]; return show(); }
      if (el) { var r0 = el.getBoundingClientRect(); if (r0.height < innerHeight * .8 && (r0.top < 60 || r0.bottom > innerHeight - 20)) el.scrollIntoView({ block: 'center' }); }
      drawCard(st, el);
    }
    if (st.view && S.view !== st.view) { location.hash = '#' + st.view; setTimeout(render, 450); } else setTimeout(render, 60);
  }
  function drawCard(st, el) {
    var ov = $('#tour-ov'), c = $('#tour-card');
    if (!ov) { ov = document.createElement('div'); ov.id = 'tour-ov'; document.body.appendChild(ov); ov.addEventListener('click', function (e) { e.stopPropagation(); }); }
    if (!c) {
      c = document.createElement('div'); c.id = 'tour-card'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-modal', 'true'); document.body.appendChild(c);
      c.addEventListener('click', function (e) { var b = e.target.closest('[data-tr]'); if (!b) return; var a = b.getAttribute('data-tr'); if (a === 'next') go(1); else if (a === 'back') go(-1); else endTour(); });
      document.addEventListener('keydown', onKey, true); window.addEventListener('resize', place);
    }
    tour.el = el;
    var n = tour.L.length, last = tour.i === n - 1;
    c.innerHTML = '<div class="tr-n">' + (tour.i + 1) + ' DE ' + n + '</div><h3>' + esc(st.t) + '</h3><p>' + esc(st.x) + '</p><div class="tr-f"><button type="button" class="tr-skip" data-tr="skip">' + (last ? '' : 'Pular tour') + '</button><span class="tr-bt">' + (tour.i > 0 ? '<button type="button" class="btn sm" data-tr="back">Voltar</button>' : '') + '<button type="button" class="btn primary sm" data-tr="next">' + (last ? 'Concluir' : 'Próximo') + '</button></span></div>';
    place(); var nb = c.querySelector('[data-tr=next]'); if (nb) nb.focus();
  }
  function place() {
    if (!tour) return; var ov = $('#tour-ov'), c = $('#tour-card'); if (!ov || !c) return;
    var el = tour.el, vw = innerWidth, vh = innerHeight;
    if (el) {
      var r = el.getBoundingClientRect(), pad = 6;
      ov.className = 'hl'; ov.style.cssText = 'left:' + (r.left - pad) + 'px;top:' + (r.top - pad) + 'px;width:' + (r.width + pad * 2) + 'px;height:' + (r.height + pad * 2) + 'px';
    } else { ov.className = ''; ov.style.cssText = ''; }
    var cw = Math.min(360, vw - 24); c.style.width = cw + 'px';
    var ch = c.offsetHeight, x, y;
    if (!el) { x = (vw - cw) / 2; y = Math.max(12, (vh - ch) / 2); }
    else {
      var rr = el.getBoundingClientRect(), big = rr.height > vh * .6;
      x = Math.min(Math.max(12, rr.left + rr.width / 2 - cw / 2), vw - cw - 12);
      if (big) { y = vh - ch - 16; }
      else if (rr.bottom + 14 + ch < vh) y = rr.bottom + 14;
      else if (rr.top - 14 - ch > 0) y = rr.top - 14 - ch;
      else y = vh - ch - 16;
    }
    c.style.left = x + 'px'; c.style.top = Math.max(8, y) + 'px';
  }
  A.startTour = startTour; A.openHelp = openPanel;
})();
