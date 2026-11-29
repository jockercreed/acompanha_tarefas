/* Pacotes por tipo de negócio: campos, motivos de pausa e rotinas prontas */
(function () {
  var A = window.A;
  function L(name, options, hint) { return { name: name, type: 'list', options: options, hint: hint || '', required: false }; }
  function R(title, freq, ps, pe, check, days) { return { title: title, freq: freq, days: days || [1, 2, 3, 4, 5, 6], pStart: ps, pEnd: pe, checklist: check }; }
  var PRIO = L('Prioridade', ['Baixa', 'Normal', 'Alta', 'Urgente'], 'Quão urgente é.');
  A.NICHES = [
    { id: 'geral', name: 'Geral', icon: '✔', desc: 'Serviços e atividades em geral (instalação, manutenção, suporte).',
      fields: [L('Tipo de serviço', ['Instalação', 'Manutenção', 'Suporte técnico', 'Troca de equipamento', 'Vistoria'], 'O tipo de atividade que será feita.'), PRIO],
      reasons: ['Almoço', 'Falta de material', 'Aguardando cliente', 'Deslocamento', 'Problema no equipamento', 'Chuva / clima', 'Outra urgência'], routines: [] },
    { id: 'padaria', name: 'Padaria e confeitaria', icon: '🥖', desc: 'Produção, fornadas, encomendas e limpeza.',
      fields: [L('Tipo de produção', ['Pães', 'Bolos', 'Salgados', 'Doces', 'Encomenda', 'Limpeza']), L('Turno', ['Madrugada', 'Manhã', 'Tarde']), PRIO],
      reasons: ['Aguardando forno', 'Falta de ingrediente', 'Massa descansando', 'Intervalo', 'Limpeza', 'Equipamento parado'],
      routines: [R('Abrir a produção', 'daily', '04:00', '05:00', ['Ligar fornos', 'Conferir ingredientes', 'Separar bandejas']), R('Limpeza de fim de dia', 'daily', '18:00', '19:00', ['Limpar bancadas', 'Higienizar fornos', 'Guardar ingredientes', 'Retirar o lixo']), R('Conferir estoque de farinha e fermento', 'weekly', '15:00', '15:30', ['Contar sacos', 'Anotar o que falta'], [1, 4])] },
    { id: 'roupas', name: 'Loja de roupas', icon: '👗', desc: 'Vitrine, estoque, reposição e atendimento.',
      fields: [L('Setor', ['Vitrine', 'Estoque', 'Provador', 'Caixa', 'Atendimento']), L('Tipo de tarefa', ['Reposição', 'Etiquetagem', 'Troca / devolução', 'Pedido de cliente', 'Limpeza']), PRIO],
      reasons: ['Atendendo cliente', 'Aguardando mercadoria', 'Intervalo', 'Falta de etiqueta', 'Reunião'],
      routines: [R('Montar a vitrine', 'weekly', '08:00', '09:00', ['Trocar peças', 'Conferir iluminação', 'Limpar o vidro'], [1]), R('Abertura da loja', 'daily', '08:30', '09:00', ['Ligar luzes e caixa', 'Organizar araras', 'Conferir provadores']), R('Reposição de estoque', 'daily', '16:00', '16:30', ['Repor tamanhos em falta', 'Etiquetar chegadas'])] },
    { id: 'restaurante', name: 'Restaurante e lanchonete', icon: '🍽', desc: 'Cozinha, salão, estoque e higiene.',
      fields: [L('Área', ['Cozinha', 'Salão', 'Caixa', 'Estoque', 'Delivery']), L('Tipo de tarefa', ['Preparo', 'Limpeza', 'Compra', 'Atendimento', 'Manutenção']), PRIO],
      reasons: ['Pico de pedidos', 'Falta de insumo', 'Intervalo', 'Equipamento parado', 'Aguardando entregador'],
      routines: [R('Mise en place', 'daily', '09:00', '11:00', ['Cortar e porcionar', 'Preparar molhos', 'Conferir validade']), R('Fechamento da cozinha', 'daily', '22:00', '23:00', ['Limpar chapa e fogão', 'Guardar alimentos', 'Retirar o lixo']), R('Limpeza da coifa', 'weekly', '15:00', '16:00', ['Desmontar filtros', 'Lavar'], [1])] },
    { id: 'salao', name: 'Salão e barbearia', icon: '✂', desc: 'Atendimentos, higienização e produtos.',
      fields: [L('Serviço', ['Corte', 'Coloração', 'Escova', 'Barba', 'Manicure', 'Tratamento']), L('Cadeira / sala', ['1', '2', '3', '4']), PRIO],
      reasons: ['Aguardando cliente', 'Produto agindo', 'Intervalo', 'Falta de produto', 'Higienização'],
      routines: [R('Higienizar ferramentas', 'daily', '08:30', '09:00', ['Esterilizar tesouras', 'Lavar pentes', 'Trocar toalhas']), R('Conferir produtos', 'weekly', '17:00', '17:30', ['Contar estoque', 'Anotar reposição'], [5])] },
    { id: 'oficina', name: 'Oficina mecânica', icon: '🔧', desc: 'Ordens de serviço, peças e entregas de veículos.',
      fields: [L('Tipo de serviço', ['Revisão', 'Freios', 'Suspensão', 'Elétrica', 'Motor', 'Troca de óleo', 'Funilaria']), L('Situação da peça', ['Em estoque', 'Pedida', 'Chegou', 'Não precisa']), PRIO],
      reasons: ['Aguardando peça', 'Aguardando aprovação do cliente', 'Almoço', 'Falta de ferramenta', 'Teste de rodagem'],
      routines: [R('Organizar a oficina', 'daily', '17:30', '18:00', ['Guardar ferramentas', 'Limpar o piso', 'Descartar óleo usado'])] },
    { id: 'clinica', name: 'Clínica e consultório', icon: '🩺', desc: 'Rotinas de atendimento, limpeza e materiais.',
      fields: [L('Setor', ['Recepção', 'Consultório', 'Sala de procedimento', 'Esterilização', 'Administrativo']), L('Tipo de tarefa', ['Limpeza', 'Reposição de material', 'Confirmação de consulta', 'Documentação']), PRIO],
      reasons: ['Atendendo paciente', 'Aguardando material', 'Intervalo', 'Reunião', 'Manutenção de equipamento'],
      routines: [R('Esterilizar instrumentos', 'daily', '07:30', '08:00', ['Lavar', 'Embalar', 'Autoclave']), R('Confirmar consultas do dia seguinte', 'daily', '16:30', '17:30', ['Ligar ou enviar mensagem', 'Anotar faltas'], [1, 2, 3, 4, 5]), R('Conferir validade de materiais', 'weekly', '17:00', '17:30', ['Verificar caixas', 'Descartar vencidos'], [5])] },
    { id: 'limpeza', name: 'Limpeza e conservação', icon: '🧹', desc: 'Roteiros por local, produtos e vistoria.',
      fields: [L('Local', ['Recepção', 'Banheiros', 'Salas', 'Cozinha / copa', 'Área externa', 'Vidros']), L('Tipo de limpeza', ['Diária', 'Pesada', 'Pós-obra', 'Vidros', 'Jardinagem']), PRIO],
      reasons: ['Local ocupado', 'Falta de produto', 'Deslocamento', 'Intervalo', 'Aguardando liberação'],
      routines: [R('Roteiro diário de limpeza', 'daily', '06:00', '08:00', ['Banheiros', 'Pisos', 'Lixeiras', 'Reposição de papel e sabão']), R('Limpeza pesada', 'weekly', '13:00', '17:00', ['Rejuntes', 'Vidros', 'Área externa'], [6])] },
    { id: 'construcao', name: 'Obras e construção', icon: '🏗', desc: 'Frentes de obra, equipes e materiais.',
      fields: [L('Etapa da obra', ['Fundação', 'Alvenaria', 'Hidráulica', 'Elétrica', 'Reboco', 'Pintura', 'Acabamento']), L('Local', ['Bloco A', 'Bloco B', 'Área externa']), PRIO],
      reasons: ['Chuva', 'Falta de material', 'Aguardando liberação', 'Equipamento quebrado', 'Aguardando outra equipe'],
      routines: [R('Diálogo de segurança', 'daily', '07:00', '07:15', ['Conferir EPIs', 'Orientações do dia']), R('Conferir materiais', 'weekly', '16:00', '17:00', ['Contar estoque', 'Pedir o que falta'], [5])] },
    { id: 'escritorio', name: 'Escritório e serviços', icon: '💼', desc: 'Demandas, prazos de clientes e rotinas administrativas.',
      fields: [L('Cliente / área', ['Financeiro', 'Jurídico', 'RH', 'Comercial', 'Atendimento']), L('Tipo de demanda', ['Documento', 'Reunião', 'Relatório', 'Atendimento', 'Pagamento']), PRIO],
      reasons: ['Aguardando cliente', 'Aguardando documento', 'Reunião', 'Intervalo', 'Dependência de outra área'],
      routines: [R('Conferir pendências do dia', 'daily', '08:30', '09:00', ['Revisar prazos', 'Priorizar demandas'], [1, 2, 3, 4, 5]), R('Relatório semanal', 'weekly', '16:00', '17:00', ['Consolidar entregas', 'Enviar à gestão'], [5])] }
  ];
  A.nicheById = function (id) { return A.NICHES.filter(function (n) { return n.id === id; })[0]; };
  A.nicheName = function () { var id = ((window.A.S.ws || {}).rules || {}).niche, n = id && A.nicheById(id); return n ? n.name : ''; };
  A.nicheOptionsHtml = function (sel) {
    return '<div class="niche-grid">' + A.NICHES.map(function (n) {
      return '<label class="niche"><input type="radio" name="niche" value="' + n.id + '"' + (sel === n.id ? ' checked' : '') + '><span class="ni"><b>' + n.icon + ' ' + A.esc(n.name) + '</b><small>' + A.esc(n.desc) + '</small></span></label>';
    }).join('') + '</div>';
  };
})();
