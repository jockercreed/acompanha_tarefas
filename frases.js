/* Saudação e frases motivacionais do Acompanha */
(function () {
  'use strict';
  var A = window.A, S = A.S;
  A.FRASES = [
    'Um passo de cada vez já leva você longe.', 'Hoje é um ótimo dia para riscar algo da lista.', 'Foco no que importa: o resto espera.',
    'Quem começa, já está na frente de quem só pensa.', 'Pequenas tarefas feitas viram grandes resultados.', 'Seu esforço de hoje é o resultado de amanhã.',
    'Não precisa ser perfeito, precisa ser feito.', 'Organização é o primeiro passo para ficar tranquilo.', 'Comece pelo mais difícil e o dia fica leve.',
    'Cada tarefa concluída é uma vitória. Comemore!', 'Constância vence talento quando o talento não aparece.', 'Respire, organize e vá em frente.',
    'O segredo é começar. O resto vem no caminho.', 'Você dá conta, e o dia está só começando.', 'Dê o seu melhor hoje, sem pressa e sem parar.',
    'Trabalho bem feito é a melhor propaganda.', 'Um dia produtivo começa com um bom plano.', 'Foque no progresso, não na perfeição.',
    'Hoje vai dar certo. Vamos juntos!', 'Quem cuida dos detalhes constrói a confiança.', 'A disciplina de hoje é a liberdade de amanhã.',
    'Pausa também faz parte do trabalho. Cuide de você.', 'Faça o que precisa ser feito, com calma e atenção.', 'Todo grande projeto começou com uma pequena tarefa.',
    'Seu time conta com você, e você pode contar com o seu time.', 'Menos pendências, mais paz de espírito.', 'O que você faz hoje faz diferença amanhã.',
    'Acredite: você está mais perto do que imagina.', 'Prioridade primeiro, pressa depois.', 'Um dia de cada vez, uma tarefa de cada vez.',
    'A vitória é a soma de muitas pequenas entregas.', 'Quem planeja, chega mais longe e mais descansado.', 'Que o seu dia seja leve e produtivo!',
    'Não espere a motivação: comece, e ela chega.', 'Bom trabalho não precisa de barulho, precisa de constância.', 'Hoje você pode surpreender até a si mesmo.',
    'Tarefa clara, cabeça tranquila.', 'Orgulhe-se de cada passo, mesmo os pequenos.', 'Você é capaz de mais do que pensa.',
    'Cumprir o combinado é uma forma de respeito.', 'Comece agora. Seu eu do fim do dia agradece.', 'Capriche no começo e o final se resolve sozinho.',
    'Quem faz com amor faz melhor.', 'Cada pendência resolvida é um peso a menos.', 'O sucesso mora na rotina bem cuidada.',
    'Mantenha o ritmo: devagar e sempre.', 'Hoje é dia de avançar, mesmo que pouquinho.', 'Boas equipes são feitas de pessoas que se ajudam.',
    'Se cansou, descanse. Desistir é que não.', 'Um bom dia de trabalho começa com uma boa lista.', 'Faça hoje o que o seu futuro vai agradecer.',
    'Seu trabalho importa, e muita gente percebe.', 'O importante é não parar de caminhar.', 'Concentre-se em uma coisa por vez e faça bem feito.',
    'Cuidar do tempo é cuidar da vida.', 'Hoje é uma nova chance de fazer melhor.', 'Coragem para começar, paciência para terminar.',
    'Quem acompanha de perto, resolve mais rápido.', 'A pressa é inimiga da qualidade. Vá com calma e firmeza.', 'Seja gentil com você e firme com o prazo.',
    'Mais um dia, mais uma chance de brilhar.', 'Persistência transforma o impossível em rotina.', 'Cada entrega é uma prova da sua dedicação.',
    'Olhe para trás e veja o quanto você já fez!', 'Quem organiza o dia, manda no tempo.', 'Vá com tudo, mas lembre de beber água.',
    'Excelência é um hábito, não um acaso.', 'Que cada tarefa de hoje termine com um sorriso.', 'Bora fazer acontecer!',
    'Tudo o que é grande começa devagar.', 'A sua dedicação inspira quem trabalha com você.', 'Hoje, escolha o progresso.',
    'Resolva o urgente, planeje o importante.', 'Tranquilo: uma tarefa por vez resolve tudo.', 'Você já venceu o primeiro desafio: chegar até aqui.',
    'Tarefa feita é cabeça livre.', 'Ninguém constrói nada grande sozinho. Valorize seu time.', 'Que o seu dia renda e ainda sobre tempo para respirar.',
    'Metas pequenas, conquistas grandes.', 'O melhor momento para começar é agora.', 'Confie no processo e siga em frente.',
    'Organizar hoje é descansar amanhã.', 'Quem não desiste, chega.', 'A vida é feita de rotinas bem vividas.',
    'Faça com atenção: o cliente sente a diferença.', 'Sua evolução é visível. Continue!', 'Seja o motivo de o dia do seu time ser melhor.',
    'Prazo curto pede foco, não desespero.', 'Um café, uma lista e vamos nessa!', 'Hoje seu único trabalho é dar o próximo passo.',
    'Cada tarefa registrada é um problema a menos para lembrar.', 'Fé no que você faz e capricho em cada detalhe.', 'Sorria: você está construindo algo bom.',
    'O que se acompanha, se melhora.', 'Quem planeja a semana respira o mês inteiro.', 'Que a sua energia hoje seja do tamanho dos seus planos.',
    'Valorize o caminho: ele também faz parte da conquista.', 'Disposição é escolha. Escolha começar bem.', 'Só vence o dia quem entra nele.',
    'Resultados vêm para quem faz o simples bem feito.', 'Você é parte importante do resultado da equipe.', 'Não compare o seu começo com o meio de ninguém.',
    'Aprender com o erro também é avançar.', 'Foco, fé e finalização.', 'Hoje é dia de ser a sua melhor versão de ontem.',
    'Fazer o básico bem feito já é fazer a diferença.', 'Uma agenda em ordem é uma mente em paz.', 'Seu esforço não passa despercebido.',
    'Continue. O melhor ainda vem.', 'Trabalhe com calma: o cansaço também atrasa.', 'Pequenos hábitos, grandes mudanças.',
    'Que o seu dia tenha boas conversas e tarefas concluídas.', 'Mostre serviço com educação e capricho.', 'Quem cuida do hoje não se perde no amanhã.',
    'A cada tarefa concluída, o seu time agradece.', 'A confiança nasce de pequenas promessas cumpridas.', 'Nada de dia perdido: sempre dá para avançar um pouco.',
    'Se está difícil, divida em partes menores.', 'Agradeça pelo que já deu certo e siga.', 'Você tem o que precisa para começar agora.',
    'Gentileza e pontualidade: uma dupla imbatível.', 'Faça a sua parte e deixe o dia fluir.', 'Mais um dia para fazer um bom trabalho.',
    'Quem aprende a esperar sabe a hora de agir.', 'Sua rotina é o seu superpoder.', 'Vamos juntos fazer deste dia um dia bom!'
  ];
  A.primeiroNome = function () { var n = ((S && S.me && S.me.name) || '').trim().split(/\s+/)[0] || ''; return n.charAt(0).toUpperCase() + n.slice(1); };
  A.saudacao = function () { var h = new Date().getHours(); return h < 5 ? ['Boa madrugada', '🌙'] : h < 12 ? ['Bom dia', '☀️'] : h < 18 ? ['Boa tarde', '🌤️'] : ['Boa noite', '🌙']; };
  /* Uma frase por login: sorteia ao entrar e mantém até sair; nunca repete a última. */
  A.fraseNova = function () {
    var n = A.FRASES.length, last = -1, i;
    try { last = parseInt(localStorage.getItem('ft_frase_ult'), 10); } catch (e) { }
    do { i = Math.floor(Math.random() * n); } while (i === last && n > 1);
    try { sessionStorage.setItem('ft_frase', String(i)); localStorage.setItem('ft_frase_ult', String(i)); } catch (e) { }
    return i;
  };
  A.fraseAtual = function () {
    var i = NaN; try { i = parseInt(sessionStorage.getItem('ft_frase'), 10); } catch (e) { }
    if (!(i >= 0 && i < A.FRASES.length)) i = A.fraseNova();
    return A.FRASES[i];
  };
  A.saudacaoHtml = function () {
    if (A.prefs.greet === false) return '';
    var g = A.saudacao(), nm = A.primeiroNome();
    var cv = A.safeImg(A.prefs.greetCover || '');
    return '<section class="greet' + (cv ? ' cover' : '') + '" aria-label="Saudação"' + (cv ? ' style="background-image:linear-gradient(135deg, rgba(0,0,0,.55), rgba(0,0,0,.2)), url(\'' + A.esc(cv) + '\')"' : '') + '><div class="g-tx"><h2>' + g[0] + (nm ? ', ' + A.esc(nm) : '') + '</h2><p>' + A.esc(A.fraseAtual()) + '</p></div><button type="button" class="g-n" data-act="frase-nova" aria-label="Outra frase" title="Outra frase">' + A.ic('spark') + '</button></section>';
  };
})();
