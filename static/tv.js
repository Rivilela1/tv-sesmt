/* Painel da TV (chão de fábrica).
   A placa de dias sem acidentes é fixa: aparece a cada 6 telas. As outras saem de um "baralho" variado
   (fotos de antes e depois, setor da vez, quiz, você sabia, EPI em foco, dicas, lição de acidente, extintores...),
   em rodadas: cada TIPO de tela aparece uma vez por rodada (fotos e rankings 3x, setor e dica 2x), em ordem sorteada, e dentro do tipo os itens se alternam.
   Vencimento de EPI fica fora da TV por enquanto (o cadastro ainda não está atualizado).
   Teclas: → próxima, espaço pausa. ?tempo=20 muda os segundos de cada tela; ?carta=quiz mostra só um tipo. */
'use strict';

const $ = (s) => document.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = (n, casas = 0) => (n == null ? '—' : Number(n).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas }));
const reais = (v) => (v == null ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }));
const dataBR = (iso) => (iso ? iso.slice(0, 10).split('-').reverse().join('/') : '—');
const titulo = (s) => s.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase());
const frase = (s) => { const t = s.trim(); return t === t.toUpperCase() ? t.charAt(0) + t.slice(1).toLowerCase() : t; };
const plural = (n, um, varios) => `${num(n)} ${n === 1 ? um : varios}`;
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

const params = new URLSearchParams(location.search);
// No servidor os dados vêm de /api/tv; na cópia publicada no GitHub (publicar_tv.py) vêm de dados.json e fotos/
const FONTE = window.TV_FONTE || { api: '/api/tv', foto: (id) => `/tv/foto/${id}`, login: true };
const SEGUNDOS = Math.max(8, Number(params.get('tempo')) || 15);

// ------------------------------------------------------------------ conteúdo fixo (pode editar à vontade)

const DICAS = [
  ['🦺', 'Use o EPI certo', 'Óculos, luva, protetor auricular e botina protegem você o turno inteiro.', 'EPI gasto ou estragado? Peça a troca ao SESMT.'],
  ['🔒', 'Bloqueie antes de mexer', 'Antes de qualquer manutenção: desligue, coloque cadeado e etiqueta, e teste se a energia foi mesmo cortada.', 'Nunca confie só no botão desligado.'],
  ['🪢', 'Trabalho em altura', 'Acima de 2 metros, só com cinto paraquedista preso em ponto de ancoragem e com permissão de trabalho.', 'Sem cinto preso, sem subida.'],
  ['✋', 'Mão longe do que gira', 'Nunca coloque a mão em correia, rosca, redler ou elevador em movimento.', 'Proteção de máquina não se tira. Se faltar, avise.'],
  ['🧹', 'Ordem e limpeza', 'Óleo, farelo ou grão no chão é escorregão na certa.', 'Sujou? Limpe ou sinalize na hora.'],
  ['🚚', 'Pátio e empilhadeira', 'Pedestre não anda no caminho de máquina e caminhão.', 'Olhe nos olhos do motorista antes de passar.'],
  ['🕳️', 'Espaço confinado', 'Silo, tanque, moega: só entra com permissão, medição de gases e vigia do lado de fora.', 'Na dúvida, não entre.'],
  ['🔥', 'Solda e corte', 'Trabalho a quente só com permissão, extintor do lado e área limpa de pó e farelo.', 'Pó de soja pega fogo.'],
  ['🗣️', 'Viu, falou', 'Condição insegura ou quase acidente? Avise o líder, a CIPA ou o SESMT na hora.', 'Avisar protege você e o colega.'],
  ['📵', 'Celular: da catraca para dentro, não', 'Na fábrica, da catraca para dentro, é proibido usar o celular.', 'Guarde antes de passar a catraca. Um segundo de distração basta.'],
  ['📦', 'Carregue do jeito certo', 'Dobre os joelhos, mantenha a carga perto do corpo e não gire o tronco.', 'Muito pesado? Peça ajuda ou use equipamento.'],
  ['🪜', 'Escadas e plataformas', 'Suba e desça segurando no corrimão, de frente para a escada.', 'Mãos livres: ferramenta vai na bolsa ou no cinto.'],
  ['👂', 'Proteja sua audição', 'Protetor auricular o tempo todo nas áreas sinalizadas.', 'Perda de audição não tem volta.'],
  ['💧', 'Beba água', 'No calor da fábrica, beba água várias vezes no turno.', 'Tontura ou mal-estar? Pare e avise.'],
  // --- extração, solvente e caldeira
  ['⛽', 'Área de extração: zero faísca', 'Na extração tem vapor de hexano. Isqueiro, fósforo e ferramenta que solta faísca ficam de fora.', 'Uma faísca basta para uma explosão.'],
  ['🌡️', 'Superfície quente', 'Tubulação de vapor, secador e tostador queimam ao toque, mesmo parecendo frios.', 'Use luva térmica e não se apoie em tubulação.'],
  ['♨️', 'Cuidado com o vapor', 'Vazamento de vapor pode ser invisível e causa queimadura grave.', 'Viu ou ouviu vazamento? Isole a área e avise.'],
  ['🏭', 'Caldeira é área restrita', 'Só entra na casa da caldeira quem é operador ou tem autorização.', 'Respeite a placa de acesso restrito.'],
  ['🧪', 'Produto químico', 'Antes de usar, leia o rótulo e a ficha (FISPQ). Use luva, óculos e avental indicados.', 'Nunca coloque produto em garrafa de água.'],
  ['🚿', 'Chuveiro e lava-olhos', 'Saiba onde fica o chuveiro de emergência e o lava-olhos mais perto do seu posto.', 'Respingou no olho? Lave por 15 minutos.'],
  // --- grãos, silos e moega
  ['🌾', 'Grão engole gente', 'Massa de grão em silo ou moega se comporta como areia movediça e pode soterrar em segundos.', 'Nunca ande sobre grão em silo ou moega.'],
  ['🚛', 'Moega e tombador', 'Durante a descarga, ninguém perto da grelha ou embaixo da plataforma do tombador.', 'Espere a liberação do operador.'],
  ['🌫️', 'Poeira é risco', 'Pó de soja no ar irrita os pulmões e pode pegar fogo.', 'Máscara PFF2 e limpeza sem ar comprimido.'],
  ['🧹', 'Limpe sem soprar', 'Ar comprimido para limpar espalha pó, que pode explodir ou entrar nos olhos.', 'Use aspirador ou vassoura.'],
  // --- máquinas e manutenção
  ['⚙️', 'Proteção no lugar', 'Terminou a manutenção? A proteção da correia, do acoplamento e da rosca volta antes de ligar.', 'Máquina sem proteção não liga.'],
  ['🛑', 'Conheça a emergência', 'Saiba onde fica o botão de emergência e a cordinha de parada das esteiras do seu setor.', 'Em perigo, pare primeiro e pergunte depois.'],
  ['🔧', 'Ferramenta certa', 'Ferramenta improvisada escapa, quebra e machuca.', 'Ferramenta com defeito vai para o conserto, não para a gaveta.'],
  ['💍', 'Nada solto perto de máquina', 'Anel, corrente, relógio, cabelo comprido e roupa folgada podem ser puxados por partes que giram.', 'Tire acessórios e prenda o cabelo.'],
  ['⚡', 'Eletricidade é com eletricista', 'Painel, tomada e cabo só podem ser mexidos por quem tem NR-10.', 'Fio desencapado ou painel aberto? Avise.'],
  ['🔨', 'Martelo e marreta', 'Antes de bater, veja onde está sua mão, a do colega e para onde a peça pode voar.', 'Óculos sempre, e cabo firme.'],
  ['🪚', 'Esmerilhadeira', 'Use sempre com a proteção do disco, as duas mãos e o protetor facial.', 'Disco trincado ou do tamanho errado? Não use.'],
  // --- altura, içamento, permissões
  ['🏗️', 'Carga suspensa', 'Nunca fique embaixo de carga sendo içada, nem por um segundo.', 'Isole a área antes de levantar.'],
  ['⛓️', 'Cinta e corrente', 'Confira a etiqueta de capacidade e o estado da cinta, corrente e manilha antes de içar.', 'Cinta cortada ou desfiada vai para o descarte.'],
  ['📝', 'Permissão de trabalho', 'Altura, espaço confinado, trabalho a quente e elétrica: só começa com a permissão assinada.', 'Permissão é planejamento, não papelada.'],
  ['🧗', 'Telhado e plataforma', 'Telha de fibrocimento não aguenta o peso de uma pessoa.', 'Só ande em telhado com tábua, linha de vida e cinto.'],
  // --- pátio, trânsito e circulação
  ['🚶', 'Use a faixa de pedestre', 'Dentro da fábrica, ande pelas faixas e passarelas sinalizadas.', 'Atalho pode ser o caminho do acidente.'],
  ['🔙', 'Ponto cego', 'Caminhão e pá carregadeira dando ré não enxergam quem está atrás.', 'Fique sempre no campo de visão do motorista.'],
  ['🐢', 'Velocidade dentro da fábrica', 'Respeite o limite de velocidade no pátio, de carro, moto ou bicicleta.', 'Chegar 1 minuto antes não vale um acidente.'],
  ['🦺', 'Seja visto', 'No pátio e no carregamento, use o colete refletivo, de dia e principalmente à noite.', 'Quem é visto é protegido.'],
  // --- pessoas e comportamento
  ['😴', 'Cansaço também é risco', 'Sono e cansaço diminuem a atenção como a bebida.', 'Descanse bem entre um turno e outro.'],
  ['🍺', 'Álcool e trabalho não combinam', 'Nunca trabalhe depois de beber, nem no dia seguinte se ainda estiver sob efeito.', 'Na dúvida, fale com seu líder.'],
  ['🤝', 'Cuide do colega', 'Viu um colega fazendo algo arriscado? Fale com respeito, na hora.', 'Avisar é um ato de cuidado, não de dedo-duro.'],
  ['🆕', 'Colega novo na área', 'Quem acabou de chegar ainda não conhece os riscos do setor.', 'Mostre o caminho seguro e tire as dúvidas dele.'],
  ['❓', 'Na dúvida, pergunte', 'Não sabe fazer a tarefa com segurança? Pare e pergunte ao líder ou ao SESMT.', 'Ninguém é obrigado a trabalhar em risco grave.'],
  ['⏸️', 'Direito de recusa', 'Se você vê um risco grave e iminente, pode parar a tarefa e comunicar.', 'Parar é melhor do que se machucar.'],
  ['🧠', 'Pare, pense, faça', 'Antes de começar: o que pode dar errado? Como eu me protejo?', 'Dez segundos de atenção evitam meses de afastamento.'],
  ['🩹', 'Todo ferimento conta', 'Até o corte pequeno deve ser comunicado e cuidado no ambulatório.', 'Ferimento sem cuidado pode infeccionar.'],
  ['🚪', 'Rota de fuga livre', 'Saída de emergência, extintor e hidrante nunca podem ficar obstruídos.', 'Saiba o ponto de encontro do seu setor.'],
  ['🌧️', 'Chuva no pátio', 'Piso molhado, escada e plataforma escorregam mais na chuva.', 'Diminua o passo e segure no corrimão.'],
  ['☀️', 'Sol forte', 'Trabalho ao ar livre: boné ou capacete com aba, protetor solar e água.', 'Faça pausas na sombra.'],
  // --- mais dicas (lote 3)
  ['👀', 'Olhe por onde anda', 'Tropeço em mangueira, cabo e pallet é um dos acidentes mais comuns.', 'Caminho livre, mangueira e cabo enrolados.'],
  ['🧤', 'Luva certa para cada tarefa', 'Luva de vaqueta para peso, nitrílica para óleo e químico, térmica para calor.', 'Não sabe qual usar? Pergunte ao SESMT.'],
  ['🥽', 'Óculos não é enfeite', 'Óculos na testa ou no bolso não protege nada.', 'Na área de produção, óculos no rosto o tempo todo.'],
  ['🦶', 'Botina amarrada', 'Botina desamarrada faz tropeçar e não segura o pé numa torção.', 'Amarre bem antes de começar o turno.'],
  ['⛑️', 'Capacete com jugular', 'Em escada, plataforma e altura, o capacete cai se a jugular não estiver presa.', 'Jugular no queixo quando subir.'],
  ['🔦', 'Ilumine o caminho', 'Lugar escuro esconde buraco, degrau e óleo no chão.', 'Lâmpada queimada? Abra um chamado.'],
  ['🪣', 'Derramou? Contenha', 'Óleo ou produto derramado: isole, use o kit de contenção e avise.', 'Nunca jogue no ralo.'],
  ['🛢️', 'Tambor e bombona', 'Recipiente sem rótulo ninguém sabe o que tem.', 'Tudo identificado e tampado.'],
  ['🔩', 'Peça solta é aviso', 'Parafuso faltando, chapa solta ou grade torta podem causar um acidente.', 'Viu? Aponte como condição insegura.'],
  ['🧯', 'Extintor no lugar', 'Extintor fora do suporte ou com lacre rompido não serve na hora do fogo.', 'Usou? Avise para recarregar.'],
  ['🚒', 'Alarme de incêndio', 'Ouviu o alarme? Pare, desligue o que for seguro e vá para o ponto de encontro.', 'Não volte para buscar nada.'],
  ['🏃', 'Sem correr na fábrica', 'Correr em escada, plataforma e piso com óleo é pedir para cair.', 'Andar com calma também é segurança.'],
  ['🪜', 'Escada portátil', 'Escada de mão: apoio firme, colega segurando e nunca no último degrau.', 'Escada quebrada vai para o descarte.'],
  ['🧰', 'Ferramenta no alto', 'Ferramenta solta em plataforma pode cair na cabeça de quem está embaixo.', 'Use porta-ferramenta e amarre o que puder.'],
  ['🚧', 'Respeite o isolamento', 'Fita zebrada e cone estão ali por um motivo.', 'Não passe por baixo nem tire o isolamento.'],
  ['🔊', 'Sinal sonoro', 'Buzina de ré, sirene e alarme avisam perigo.', 'Ouviu? Pare e olhe em volta.'],
  ['🏋️', 'Peso em dupla', 'Carga acima de 23 kg ou grande demais: faça em dupla ou com equipamento.', 'Coluna não tem peça de reposição.'],
  ['🧍', 'Postura no posto', 'Muito tempo na mesma posição cansa e machuca.', 'Alongue e mude de posição nas pausas.'],
  ['🪑', 'Não suba em improviso', 'Balde, cadeira, caixa e pallet não são escada.', 'Use escada ou plataforma adequada.'],
  ['🧲', 'Ponto de esmagamento', 'Entre a correia e a polia, entre a porta e o batente: mão fora!', 'Identifique os pontos de esmagamento do seu posto.'],
  ['🌀', 'Rosca transportadora', 'Nunca abra a tampa nem coloque a mão ou o pé na rosca, mesmo parada.', 'Rosca só com bloqueio e etiqueta.'],
  ['⏳', 'Pressa é inimiga', 'A maioria dos acidentes acontece quando a gente quer terminar logo.', 'Faça certo da primeira vez.'],
  ['🔁', 'Rotina engana', 'Quem faz a mesma tarefa há anos às vezes para de ver o risco.', 'Olhe sua tarefa com olhos de novato.'],
  ['📞', 'Saiba quem chamar', 'Em emergência: avise o líder, a brigada e o SESMT.', 'Saiba o ramal de emergência da fábrica.'],
  ['🩺', 'Sentiu algo? Fale', 'Dor, tontura, falta de ar ou mal-estar no trabalho devem ser comunicados.', 'Cuidar cedo evita afastamento.'],
  ['💊', 'Remédio e máquina', 'Alguns remédios dão sono e atrapalham o reflexo.', 'Tomando remédio forte? Avise seu líder.'],
  ['🧼', 'Lave as mãos', 'Antes de comer, lave as mãos: óleo, solvente e pó não fazem bem.', 'Higiene também é saúde.'],
  ['🍽️', 'Pausa é para descansar', 'Faça suas refeições e pausas fora da área de produção.', 'Volte descansado e atento.'],
  ['🌙', 'Turno da noite', 'De madrugada a atenção cai. Redobre o cuidado nas tarefas de risco.', 'Sono demais? Avise e faça uma pausa.'],
  ['🗂️', 'Siga o procedimento', 'O procedimento foi feito para você voltar para casa bem.', 'Achou que dá para melhorar? Sugira, não pule etapas.'],
  ['🎯', 'Meta: acidente zero', 'Acidente zero não é sorte: é cada um fazendo a sua parte todo dia.', 'Hoje, cuide de você e do colega.'],
  ['🏠', 'Sua família espera', 'Quem te espera em casa conta com você inteiro no fim do turno.', 'Trabalhe seguro por eles.'],
];

// [pergunta, alternativas, índice da certa, explicação]
const QUIZ = [
  ['A partir de que altura o trabalho exige cinto paraquedista e permissão?', ['1 metro', '2 metros', '5 metros'], 1, 'Pela NR-35, trabalho em altura é acima de 2 metros do chão.'],
  ['Vai fazer manutenção numa máquina. O que fazer antes?', ['Desligar, bloquear com cadeado e etiqueta e testar', 'Só apertar o botão de desligar', 'Pedir para um colega segurar o botão'], 0, 'Bloqueio e etiqueta garantem que ninguém liga a máquina com você dentro.'],
  ['Qual extintor usar num painel elétrico ligado?', ['Água', 'Espuma', 'CO₂ ou pó químico (BC/ABC)'], 2, 'Água e espuma conduzem eletricidade. Em fogo elétrico: CO₂ ou pó.'],
  ['Você viu óleo no piso. O que fazer?', ['Passar por cima com cuidado', 'Esperar alguém da limpeza ver', 'Limpar ou sinalizar e avisar'], 2, 'Quem vê primeiro resolve ou avisa. O próximo pode não ver.'],
  ['Uma peça caiu perto de um colega, mas ninguém se machucou. E agora?', ['Comunicar ao líder ou ao SESMT', 'Esquecer, ninguém se feriu', 'Só falar se acontecer de novo'], 0, 'Quase acidente é aviso. Comunicar evita que vire acidente.'],
  ['Seu EPI está rasgado ou estragado. O que fazer?', ['Usar até acabar', 'Pedir a troca ao SESMT', 'Trabalhar sem até chegar outro'], 1, 'EPI danificado não protege. A troca é rápida.'],
  ['O que é preciso para entrar num silo ou tanque?', ['Só uma lanterna', 'Entrar rápido e sair logo', 'Permissão, medição de gases e vigia do lado de fora'], 2, 'Espaço confinado pode não ter oxigênio. NR-33.'],
  ['Qual o jeito certo de levantar peso do chão?', ['Curvar as costas', 'Dobrar os joelhos e manter a carga perto do corpo', 'Girar o tronco com a carga'], 1, 'A força vem das pernas, não da coluna.'],
  ['Pode usar luva perto de rolo, correia ou rosca girando?', ['Sim, protege a mão', 'Não: a luva pode enroscar e puxar a mão', 'Só se for luva de couro'], 1, 'Perto de partes que giram, a luva pode ser puxada junto com a mão.'],
  ['Onde se mira o jato do extintor?', ['No alto das chamas', 'Na base do fogo', 'Na fumaça'], 1, 'Puxe, aponte para a base, aperte e varra.'],
];

const VOCE_SABIA = [
  ['💥', 'Pó de soja e farelo suspenso no ar pode pegar fogo e até explodir.', 'Limpeza também é prevenção de incêndio.'],
  ['👂', 'Ruído forte todos os dias causa perda de audição que não tem cura.', 'Protetor auricular desde o primeiro minuto.'],
  ['🪜', 'Uma queda de 2 metros já pode matar.', 'Por isso altura exige cinto preso e permissão.'],
  ['🧯', 'Um extintor portátil esvazia em poucos segundos.', 'Mire na base do fogo e não desperdice o jato.'],
  ['⚙️', 'Máquina parada pode voltar a funcionar se não estiver bloqueada.', 'Bloqueio e etiqueta em toda manutenção.'],
  ['👀', 'Um cisco de metal no olho pode causar lesão permanente.', 'Óculos de proteção em toda a área de produção.'],
  ['🫁', 'O ar dentro de silos e tanques pode não ter oxigênio, mesmo parecendo normal.', 'Só entre com medição de gases.'],
];

// EPI em foco: [ícone, nome, para que serve, como usar]
const EPIS = [
  ['👂', 'Protetor auricular', 'Protege a audição nas áreas de ruído.', ['Enrole o plugue bem fininho', 'Puxe a orelha para cima e para trás e coloque', 'Segure uns segundos até ele expandir']],
  ['🥽', 'Óculos de proteção', 'Protegem contra poeira, cavaco e respingo.', ['Use sempre na área de produção', 'Limpe só com pano macio', 'Riscado ou quebrado? Troque']],
  ['🧤', 'Luvas', 'Protegem contra corte, calor e produto químico.', ['Cada tarefa tem a luva certa', 'Nunca perto de partes que giram', 'Furada ou gasta? Troque']],
  ['👢', 'Botina de segurança', 'Protege os pés de queda de peso e de escorregão.', ['Bico de proteção e sola em bom estado', 'Cadarço sempre amarrado', 'Sola lisa? Peça outra']],
  ['⛑️', 'Capacete', 'Protege a cabeça de batidas e objetos caindo.', ['Ajuste a carneira na cabeça', 'Em altura, jugular presa no queixo', 'Levou pancada forte? Troque']],
  ['😷', 'Máscara PFF2', 'Protege os pulmões do pó de soja e farelo.', ['Molde o clipe no nariz', 'Tem que vedar bem no rosto', 'Suja ou úmida? Troque']],
  ['🪢', 'Cinto paraquedista', 'Segura você numa queda em altura.', ['Inspecione antes de usar', 'Prenda o talabarte acima da cabeça', 'Só em ponto de ancoragem firme']],
];

const ICONE_CORPO = { 'Mãos e dedos': '✋', 'Pés e tornozelos': '🦶', 'Cabeça, rosto e olhos': '👁️', 'Pernas e joelhos': '🦵',
                      'Braços e ombros': '💪', 'Costas e coluna': '🧍', 'Outras partes': '➕', 'Não informado': '❔' };
const LICAO_CORPO = [
  [/m[aã]o|dedo|polegar|punho/i, '✋', 'Luva certa para cada tarefa e mão longe de pontos de esmagamento e de partes que giram.'],
  [/p[eé]\b|p[eé]s|tornozelo|calcanhar/i, '🦶', 'Botina sempre e atenção a degraus, buracos e piso molhado. Olhe onde pisa.'],
  [/cabe[cç]a|face|rosto|olho|testa|nariz|boca/i, '🥽', 'Óculos e capacete o tempo todo na área. Ferramenta e peça podem escapar.'],
  [/perna|coxa|joelho|canela/i, '🪜', 'Suba e desça de escadas, plataformas e caminhões com três pontos de apoio, sem pressa.'],
  [/bra[cç]o|ombro|cotovelo/i, '💪', 'Não force: peça ajuda para peso e use a ferramenta certa.'],
  [/costa|coluna|lombar/i, '📦', 'Dobre os joelhos para levantar e peça ajuda para peso.'],
];
const AGENTES_FOGO = {
  'CO2': ['Elétrico e líquidos', 'B C'], 'ABC': ['Serve para quase tudo', 'A B C'], 'Água': ['Papel, madeira, pano', 'A'],
  'BC': ['Elétrico e líquidos', 'B C'], 'LGE': ['Óleo e combustível', 'A B'], 'Espuma (LGE)': ['Óleo e combustível', 'A B'], 'K': ['Óleo de cozinha', 'K'],
};

// ------------------------------------------------------------------ gráficos

Chart.defaults.font.size = 20;
Chart.defaults.font.family = 'system-ui, "Segoe UI", sans-serif';
Chart.defaults.color = '#3a3a37';
Chart.defaults.animation = false;
Chart.defaults.maintainAspectRatio = false;
Chart.defaults.plugins.tooltip.enabled = false;
const rotulos = {
  id: 'rotulos',
  afterDatasetsDraw(ch) {
    const { ctx } = ch;
    const horizontal = ch.options.indexAxis === 'y';
    ctx.save();
    ctx.font = 'bold 22px system-ui, "Segoe UI", sans-serif';
    ctx.fillStyle = '#1b1b19';
    ch.data.datasets.forEach((ds, i) => ch.getDatasetMeta(i).data.forEach((barra, j) => {
      const v = ds.data[j];
      if (!v) return;
      const txt = ds.formato ? ds.formato(v) : num(v);
      if (horizontal) { ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, barra.x + 10, barra.y); }
      else { ctx.textAlign = 'center'; ctx.textBaseline = 'bottom'; ctx.fillText(txt, barra.x, barra.y - 4); }
    }));
    ctx.restore();
  },
};
let graficoAtual = null;
function barras(canvas, labels, dados, cor, { horizontal = false, formato = null } = {}) {
  graficoAtual = new Chart(canvas, {
    type: 'bar',
    data: { labels, datasets: [{ data: dados, backgroundColor: cor, borderRadius: 6, maxBarThickness: horizontal ? 42 : 64, formato }] },
    options: {
      indexAxis: horizontal ? 'y' : 'x',
      layout: { padding: { top: 32, right: 70 } },
      plugins: { legend: { display: false } },
      scales: horizontal
        ? { x: { display: false, beginAtZero: true }, y: { grid: { display: false }, ticks: { font: { size: 24, weight: 600 } } } }
        : { x: { grid: { display: false }, ticks: { font: { size: 22 } } }, y: { beginAtZero: true, grid: { color: '#ebeae4' }, ticks: { precision: 0 } } },
    },
    plugins: [rotulos],
  });
}

// ------------------------------------------------------------------ placa (fixa)

function telaPlaca(p) {
  const sem = p.dias == null;
  $('#p-rot-dias').textContent = p.criterio === 'afastamento' ? 'DIAS SEM ACIDENTES COM AFASTAMENTO' : 'DIAS SEM ACIDENTES';
  $('#p-dias').textContent = sem ? '—' : num(p.dias);
  $('#p-recorde').textContent = num(p.recorde);
  $('#p-msg-dias').textContent = sem ? 'Nenhum acidente registrado'
    : (p.novo_recorde ? '🏆 NOVO RECORDE! PARABÉNS A TODOS!' : `FALTAM ${num(p.faltam_recorde)} DIAS PARA BATER O RECORDE`);
  $('#p-caixa-dias').classList.toggle('recorde', p.novo_recorde);
  $('#p-msg-recorde').textContent = !sem && p.dias > p.recorde_base ? 'ESTAMOS FAZENDO HISTÓRIA!' : `RECORDE ANTERIOR: ${num(p.recorde_base)} DIAS`;
  $('#p-ultimo').textContent = p.ultimo ? dataBR(p.ultimo.data) : '—';
  $('#p-ultimo-sub').textContent = p.ultimo ? p.ultimo.dia_semana : '';
  const pct = Math.min(1, p.progresso);
  $('#p-prog').textContent = `${num(pct * 100)}%`;
  $('#p-barra').style.width = `${pct * 100}%`;
  $('#p-marco').textContent = `${num(p.marco)} DIAS`;
  $('#p-marco-sub').textContent = `faltam ${num(p.faltam_marco)} dias`;
}

// ------------------------------------------------------------------ baralho de telas variadas
// Cada carta: { tipo, nome, html(d), depois?(el, d), segundos? }. Montado de novo quando os dados chegam.

function cab(tit, sub, seloHtml) {
  return `<div class="corrigiu-cab"><div><h2 class="tv-h2">${tit}</h2>${sub ? `<p class="tv-sub">${sub}</p>` : ''}</div>${seloHtml || ''}</div>`;
}
const selo = (n, rot, cor = '') => `<div class="selo-num ${cor}"><b>${n}</b><span>${rot}</span></div>`;

function montarBaralho(d) {
  const cartas = [];
  const o = d.ocorrencias, a = d.acidentes, p = d.placa, f = d.incendio, e = d.epis;

  // dicas, quiz, você sabia, EPI em foco
  DICAS.forEach(([ic, tit, txt, ref]) => cartas.push({ tipo: 'dica', nome: 'Dica de segurança', html: () => `
    <div class="dica"><div class="dica-icone">${ic}</div><div><span class="dica-rot">DICA DE SEGURANÇA</span>
      <h2>${esc(tit)}</h2><p>${esc(txt)}</p><p class="reforco">${esc(ref)}</p></div></div>` }));
  QUIZ.forEach(([perg, alts, certa, expl]) => cartas.push({ tipo: 'quiz', nome: 'Teste seu conhecimento', segundos: SEGUNDOS + 8, html: () => `
    <div class="quiz"><span class="dica-rot">❓ TESTE SEU CONHECIMENTO</span><h2>${esc(perg)}</h2>
      <div class="alternativas">${alts.map((t, i) => `<div class="alt ${i === certa ? 'certa' : ''}"><b>${'ABC'[i]}</b><span>${esc(t)}</span></div>`).join('')}</div>
      <p class="quiz-expl">✅ ${esc(expl)}</p><div class="quiz-tempo">Pense na resposta… ela aparece em instantes</div></div>`,
    depois: (el) => setTimeout(() => el.querySelector('.quiz')?.classList.add('revelado'), Math.round((SEGUNDOS + 8) * 0.5 * 1000)) }));
  VOCE_SABIA.forEach(([ic, txt, ref]) => cartas.push({ tipo: 'sabia', nome: 'Você sabia?', html: () => `
    <div class="sabia"><div class="sabia-icone">${ic}</div><span class="dica-rot">💡 VOCÊ SABIA?</span>
      <h2>${esc(txt)}</h2><p class="reforco">${esc(ref)}</p></div>` }));
  EPIS.forEach(([ic, nome, serve, passos]) => cartas.push({ tipo: 'epi', nome: 'EPI em foco', html: () => `
    <div class="epi-dia"><div class="epi-icone">${ic}</div><div><span class="dica-rot">EPI EM FOCO</span><h2>${esc(nome)}</h2>
      <p class="epi-serve">${esc(serve)}</p><ol>${passos.map((x) => `<li>${esc(x)}</li>`).join('')}</ol></div></div>` }));

  // antes e depois: uma correção por tela, foto grande
  o.corrigidas.forEach((c) => cartas.push({ tipo: 'antes', nome: 'Você apontou, a gente corrigiu', html: () => `
    ${cab('Você apontou, a gente corrigiu 👍', `<b>${esc(c.setor)}</b> · ${esc(frase(c.descricao))}`, selo(num(o.condicoes_corrigidas), `corrigidas em ${d.ano}`))}
    <div class="fotos-par grande"><div><img src="${FONTE.foto(c.antes)}" alt=""><em class="antes">ANTES</em></div>
      <div><img src="${FONTE.foto(c.depois)}" alt=""><em class="depois">DEPOIS</em></div></div>
    <p class="chamada">Corrigido em ${dataBR(c.concluida)}. Viu algo errado? <b>Avise seu líder, a CIPA ou o SESMT.</b></p>` }));

  // setor da vez
  o.setores_todos.forEach((s) => cartas.push({ tipo: 'setor', nome: 'Setor da vez', html: () => {
    const pct = s.total ? Math.round((s.concluidas / s.total) * 100) : 0;
    return `${cab(`📍 Setor da vez: ${esc(s.setor)}`, `Apontamentos de atos e condições inseguras em ${d.ano}`)}
      <div class="setor-vez">
        <div class="anel" style="--p:${pct}"><div><b>${pct}%</b><span>resolvido</span></div></div>
        <div class="setor-num">
          <div class="linha-res verde"><span class="ic">✅</span><b>${num(s.concluidas)}</b><span class="txt">${s.concluidas === 1 ? 'apontamento resolvido' : 'apontamentos resolvidos'}</span></div>
          <div class="linha-res ${s.abertas ? 'amarelo' : 'verde'}"><span class="ic">${s.abertas ? '🔧' : '🎉'}</span><b>${num(s.abertas)}</b><span class="txt">${s.abertas ? 'ainda em correção' : 'nada em aberto. Parabéns, equipe!'}</span></div>
          ${s.tempo_medio != null ? `<div class="linha-res azul"><span class="ic">⏱️</span><b>${num(s.tempo_medio)}</b><span class="txt">dias, em média, para resolver</span></div>` : ''}
        </div>
      </div>
      <p class="chamada">Quem trabalha no setor é quem mais enxerga o risco. <b>Continue apontando!</b></p>`;
  } }));

  // ranking de quem mais apontou condições inseguras (incentivo); aparece mais vezes no baralho
  const rk = o.ranking || [];
  if (rk.length >= 3) {
    const medalha = ['🥇', '🥈', '🥉'];
    const carta = { tipo: 'ranking', nome: 'Ranking dos olhos atentos', html: () => `
      ${cab(`🏆 Ranking dos olhos atentos ${d.ano}`, 'Quem mais apontou condições inseguras. Cada apontamento pode ter evitado um acidente!')}
      <div class="ranking">
        <div class="podio">${[1, 0, 2].map((i) => `<div class="degrau d${i + 1}"><span>${medalha[i]}</span><b>${esc(rk[i].nome)}</b>
          <div class="bloco"><em>${num(rk[i].total)}</em><small>${rk[i].total === 1 ? 'apontamento' : 'apontamentos'}</small></div></div>`).join('')}</div>
        <ol class="rk-lista" start="4">${rk.slice(3, 10).map((x) => `<li><span>${esc(x.nome)}</span><b>${num(x.total)}</b></li>`).join('')}
          <li class="rk-voce"><span>👉 Você também pode estar aqui!</span></li></ol>
      </div>
      <p class="chamada">Viu um risco? <b>Aponte para o líder, a CIPA ou o SESMT</b> e entre para o ranking.</p>` };
    cartas.push(carta);
  }

  // ranking por setor: onde mais se aponta condição insegura
  const rs = o.ranking_setores || [];
  if (rs.length >= 3) {
    const maior = rs[0].total;
    const medalha = ['🥇', '🥈', '🥉'];
    cartas.push({ tipo: 'ranking-setor', nome: 'Ranking dos setores', html: () => `
      ${cab(`🏭 Setores que mais apontam riscos ${d.ano}`, 'Condições inseguras apontadas em cada setor. Setor que aponta é setor que se cuida!')}
      <div class="rk-setores">${rs.map((s, i) => `
        <div class="rk-setor ${i < 3 ? 'top' : ''}"><span class="pos">${medalha[i] || `${i + 1}º`}</span><span class="nome">${esc(s.setor)}</span>
          <div class="trilho"><i style="width:${(s.total / maior) * 100}%"><em>${num(s.total)}</em></i></div>
          <small>${num(s.resolvidos)} ${s.resolvidos === 1 ? 'resolvido' : 'resolvidos'}</small></div>`).join('')}</div>
      <p class="chamada">O seu setor pode chegar ao topo. <b>Viu um risco? Aponte!</b></p>` });
  }

  // lição de cada acidente do ano (sem nome)
  a.ultimos.forEach((x) => {
    const [, ic, licao] = LICAO_CORPO.find(([rx]) => rx.test(x.parte_corpo || '')) || [null, '🦺', 'Pare, pense e faça com segurança. Nenhuma tarefa é tão urgente.'];
    const dias = Math.round((new Date(d.hoje) - new Date(x.data)) / 864e5);
    cartas.push({ tipo: 'licao', nome: 'Aprendendo com o que aconteceu', html: () => `
      <div class="licao"><span class="dica-rot">📌 APRENDENDO COM O QUE ACONTECEU</span>
        <p class="licao-fato">Há <b>${num(dias)} dias</b>, em ${dataBR(x.data)}, um colega do setor <b>${esc(titulo(x.setor || '—'))}</b>
          se machucou: <b>${esc((x.parte_corpo || 'lesão').toLowerCase())}</b>${x.gravidade ? `, ${esc(x.gravidade.toLowerCase())}` : ''}.</p>
        <div class="licao-dica"><span>${ic}</span><p>${esc(licao)}</p></div>
        <p class="tv-sub">Acidente não é azar: sempre tem uma causa que dá para evitar.</p></div>` });
  });

  // telas únicas com números
  if (a.partes.length) cartas.push({ tipo: 'corpo', nome: 'Onde nos machucamos', html: () => `
    ${cab(`Onde nos machucamos em ${d.ano}`, 'Cada número aqui é um colega que se feriu. Todos poderiam ter sido evitados.', selo(num(a.total), 'acidentes no ano', 'laranja'))}
    <div class="corpo-grade">${a.partes.map(([g, n]) => `<div class="corpo-card"><span>${ICONE_CORPO[g] || '➕'}</span><b>${num(n)}</b><em>${esc(g)}</em></div>`).join('')}</div>` });

  const abertas = o.setores.filter((s) => s.abertas).sort((x, y) => y.abertas - x.abertas);
  if (abertas.length) cartas.push({ tipo: 'correcao', nome: 'Em correção nos setores', html: () => `
    ${cab('O que ainda estamos corrigindo', 'Apontamentos em aberto por setor. Perto desses pontos, redobre o cuidado.', selo(num(o.abertas), 'em aberto', 'amarelo'))}
    <div class="caixa alta"><div class="grafico"><canvas></canvas></div></div>`,
    depois: (el) => barras(el.querySelector('canvas'), abertas.map((s) => s.setor), abertas.map((s) => s.abertas), '#f2a900', { horizontal: true }) });

  const m = Number(d.hoje.slice(5, 7)) - 1;
  cartas.push({ tipo: 'mes', nome: `${titulo(MESES_LONGOS[m])} até agora`, html: () => {
    const ac = a.por_mes[m] || 0;
    const ap = (o.por_mes.condicao[m] || 0) + (o.por_mes.ato[m] || 0);
    return `${cab(`📅 ${titulo(MESES_LONGOS[m])} até agora`, 'O que a fábrica fez pela segurança neste mês')}
      <div class="mes-grade">
        <div class="mes-card ${ac ? 'vermelho' : 'verde'}"><span>${ac ? '🚑' : '🏆'}</span><b>${num(ac)}</b><em>${ac === 1 ? 'acidente' : 'acidentes'}</em></div>
        <div class="mes-card azul"><span>👀</span><b>${num(ap)}</b><em>riscos apontados</em></div>
        <div class="mes-card verde"><span>🔧</span><b>${num(o.corrigidas_no_mes)}</b><em>corrigidos</em></div>
        <div class="mes-card laranja"><span>⚠️</span><b>${num(o.quase_no_mes)}</b><em>quase acidentes avisados</em></div>
      </div>
      <p class="chamada">${ap ? 'Obrigado a quem apontou! <b>Cada aviso é um acidente a menos.</b>' : 'Viu um risco? <b>Seja o primeiro a apontar este mês.</b>'}</p>`;
  } });

  if (p.dias != null && p.faltam_marco <= 15) cartas.push({ tipo: 'meta', nome: 'Rumo à próxima meta', html: () => `
    <div class="meta-tela"><span class="dica-rot">🎯 RUMO À PRÓXIMA META</span>
      <h2>Faltam <b>${plural(p.faltam_marco, 'dia', 'dias')}</b><br>para chegarmos a <b>${num(p.marco)} dias</b> sem acidentes!</h2>
      <div class="meta-barra"><i style="width:${Math.min(100, (p.dias / p.marco) * 100)}%"></i><span>${num(p.dias)} / ${num(p.marco)}</span></div>
      <p class="tv-sub">Vamos juntos. Cuide de você e do colega do lado.</p></div>` });

  cartas.push({ tipo: 'quase', nome: 'Quase acidente', html: () => `
    <div class="quase"><div class="quase-icone">⚠️</div><h2>Quase acidente é um aviso.<br>Não espere virar acidente.</h2>
      <p>Algo caiu perto de alguém? Alguém escorregou e não se machucou? Uma peça soltou?<br>
        <b>Conte para o SESMT ou para o seu líder.</b> É assim que a gente corrige antes de alguém se ferir.</p>
      <div class="quase-num"><b>${num(o.quase.total)}</b><span>${o.quase.total === 1 ? 'quase acidente registrado' : 'quase acidentes registrados'} em ${d.ano}</span></div></div>` });

  cartas.push({ tipo: 'fogo', nome: 'Em caso de incêndio', html: () => `
    ${cab('🔥 Em caso de incêndio', 'Grite “FOGO!”, avise a brigada e, se for seguro, use o extintor:', selo(f.perc_em_dia == null ? '—' : `${f.perc_em_dia}%`, 'dos extintores e hidrantes em dia', 'verde'))}
    <div class="passos"><div><b>1</b><span>PUXE</span><small>o pino de segurança</small></div><div><b>2</b><span>APONTE</span><small>para a base do fogo</small></div>
      <div><b>3</b><span>APERTE</span><small>o gatilho</small></div><div><b>4</b><span>VARRA</span><small>de um lado para o outro</small></div></div>
    <p class="chamada">Saiba onde fica o extintor mais perto do seu posto. <b>Não deixe nada na frente dele.</b></p>` });

  if (f.agentes.length) cartas.push({ tipo: 'extintor', nome: 'Conheça os extintores', html: () => `
    ${cab('🧯 Conheça os extintores da fábrica', `Temos ${num(f.extintores)} extintores e ${num(f.hidrantes)} hidrantes. Cada extintor serve para um tipo de fogo:`)}
    <div class="ext-grade">${f.agentes.slice(0, 6).map(([ag, n]) => {
      const [uso, cls] = AGENTES_FOGO[ag] || ['Veja a etiqueta', '?'];
      return `<div class="ext-card"><b>${esc(ag)}</b><span class="classes">${cls.split(' ').map((c) => `<i>${c}</i>`).join('')}</span><em>${esc(uso)}</em><small>${num(n)} na fábrica</small></div>`;
    }).join('')}</div>
    <p class="chamada"><b>A</b> = papel, madeira, pano • <b>B</b> = óleo e combustível • <b>C</b> = equipamento elétrico ligado</p>` });

  // investimento em EPI (o custo fica; vencimento de EPI só volta quando o cadastro estiver atualizado)
  if (e.custo_meses.some((v) => v)) cartas.push({ tipo: 'custo-epi', nome: 'Investimento em EPI', html: () => `
    ${cab(`🦺 Investimento em EPI em ${d.ano}`, 'A empresa investe na sua proteção. Use, cuide e peça a troca quando precisar.', selo(reais(e.custo_total), 'no ano', 'verde'))}
    <div class="caixa alta"><div class="grafico"><canvas></canvas></div></div>`,
    depois: (el) => barras(el.querySelector('canvas'), d.meses.slice(0, e.custo_meses.length), e.custo_meses.map((v) => v || 0), '#15803d',
      { formato: (v) => `${num(v / 1000, 1)} mil` }) });

  cartas.push({ tipo: 'lideranca', nome: 'Números do SESMT', html: () => {
    const at = d.atestados;
    return `${cab(`📊 Números do SESMT em ${d.ano}`, 'Resumo para a liderança')}
      <div class="kpis">
        <div class="kpi"><b>${num(o.total)}</b><span>apontamentos de risco</span><small>${o.perc_concluidas ?? '—'}% resolvidos</small></div>
        <div class="kpi"><b>${num(d.internas.total)}</b><span>ocorrências internas</span></div>
        <div class="kpi"><b>${num(at.dias_perdidos)}</b><span>dias de afastamento</span><small>${num(at.atestados)} atestados</small></div>
        <div class="kpi"><b>${reais(e.custo_total)}</b><span>investidos em EPI</span>${e.custo_media ? `<small>média de ${reais(e.custo_media)}/mês</small>` : ''}</div>
      </div>
      <div class="caixa alta"><h3>Dias de afastamento por mês</h3><div class="grafico"><canvas></canvas></div></div>`;
  }, depois: (el) => barras(el.querySelector('canvas'), d.atestados.por_mes.map((x) => d.meses[Number(x.mes.slice(5, 7)) - 1]),
    d.atestados.por_mes.map((x) => x.dias), '#2a78d6') });

  return cartas;
}

// Sorteio em duas camadas, para nunca ficar repetitivo:
//  1) a ordem dos TIPOS de tela é embaralhada e cada tipo aparece uma vez por rodada
//     (fotos de antes e depois 5 vezes, os dois rankings 3 vezes, setor da vez e dica 2 vezes, nunca seguidas) — só depois de passar por todos os tipos a rodada recomeça;
//  2) dentro de cada tipo, os itens (cada dica, cada pergunta, cada foto...) saem de uma pilha embaralhada
//     e só repetem quando a pilha acaba.
const PESO_TIPO = { antes: 5, setor: 2, dica: 2, ranking: 3, 'ranking-setor': 3 };
// tipos do mesmo grupo nunca aparecem seguidos (duas educativas, ou os dois rankings)
const GRUPOS_TV = [['dica', 'quiz', 'sabia', 'epi'], ['ranking', 'ranking-setor']];
const misturar = (v) => { v = [...v]; for (let i = v.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };

function novaRodada(tipos, ultimo) {
  const lista = tipos.flatMap((tp) => Array(PESO_TIPO[tp] || 1).fill(tp));
  for (let tent = 0; tent < 2000; tent += 1) {
    const v = misturar(lista);
    const junto = (x, y) => x === y || GRUPOS_TV.some((g) => g.includes(x) && g.includes(y));
    if (!junto(v[0], ultimo) && v.every((tp, i) => !i || !junto(tp, v[i - 1]))) return v;
  }
  return misturar(lista);
}

// ------------------------------------------------------------------ rodízio: placa e 5 cartas, placa, ...

let dadosTV = null;
let baralho = [];
let rodada = [];      // tipos que faltam nesta rodada
let pilhas = {};      // tipo -> itens que faltam desse tipo
let ultimoTipo = null;
let passoAtual = params.get('carta') ? 0 : -1;  // com ?carta= já começa mostrando a tela pedida
let duracao = SEGUNDOS;
let inicioTela = Date.now();
let pausado = false;

function proximaCarta() {
  const so = params.get('carta');  // ?carta=quiz mostra só esse tipo (para conferir uma tela)
  if (so) { const v = baralho.filter((c) => c.tipo === so); if (v.length) return v[Math.floor(Math.random() * v.length)]; }
  const tipos = [...new Set(baralho.map((c) => c.tipo))];
  rodada = rodada.filter((tp) => tipos.includes(tp));
  if (!rodada.length) rodada = novaRodada(tipos, ultimoTipo);
  const tp = rodada.shift();
  const doTipo = baralho.filter((c) => c.tipo === tp);
  if (!pilhas[tp] || !pilhas[tp].length) pilhas[tp] = misturar(doTipo.map((_, i) => i));
  const c = doTipo[pilhas[tp].shift()];
  ultimoTipo = tp;
  return c;
}

function mostrarPlaca() {
  $('#tela-placa').classList.add('ativa');
  $('#tela-var').classList.remove('ativa');
  $('#tv-nome-tela').textContent = 'Dias sem acidentes';
  duracao = SEGUNDOS;
}

function mostrarCarta() {
  if (!baralho.length) { mostrarPlaca(); return; }
  const c = proximaCarta();
  const el = $('#tela-var');
  if (graficoAtual) { graficoAtual.destroy(); graficoAtual = null; }
  el.className = `tv-tela carta-${c.tipo}`;
  el.innerHTML = c.html(dadosTV);
  $('#tela-placa').classList.remove('ativa');
  void el.offsetWidth;  // reinicia a animação de entrada
  el.classList.add('ativa');
  $('#tv-nome-tela').textContent = c.nome;
  if (c.depois) c.depois(el, dadosTV);
  duracao = c.segundos || SEGUNDOS;
}

function avancar() {
  passoAtual = (passoAtual + 1) % 6;  // placa e depois 5 telas variadas
  if (passoAtual === 0) mostrarPlaca(); else mostrarCarta();
  inicioTela = Date.now();
}

const contarTipos = (v) => v.reduce((m, c) => { m[c.tipo] = (m[c.tipo] || 0) + 1; return m; }, {});

let versaoPagina = null;
async function carregar() {
  const r = await fetch(FONTE.api, { headers: { Accept: 'application/json' }, cache: 'no-store' });
  if (FONTE.login && (r.status === 401 || r.redirected)) { location.href = '/login?prox=/tv'; return; }
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  dadosTV = await r.json();
  // cópia do GitHub: se a página foi publicada de novo (tela ou música nova), recarrega sozinha
  if (dadosTV.versao_pagina) {
    if (!versaoPagina) versaoPagina = dadosTV.versao_pagina;
    else if (dadosTV.versao_pagina !== versaoPagina) { location.reload(); return; }
  }
  telaPlaca(dadosTV.placa);
  const antes = contarTipos(baralho);
  baralho = montarBaralho(dadosTV);
  // a cada 5 min os dados são relidos: as pilhas continuam (senão as mesmas dicas/fotos se repetem e outras
  // nunca aparecem); só recomeça a pilha do tipo cuja quantidade de itens mudou
  const depois = contarTipos(baralho);
  Object.keys(pilhas).forEach((tp) => { if (antes[tp] !== depois[tp]) delete pilhas[tp]; });
  $('#tv-atualizado').textContent = `Atualizado às ${new Date().toLocaleTimeString('pt-BR', { timeStyle: 'short' })}`;
}

function relogio() {
  const agora = new Date();
  $('#tv-hora').textContent = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const d = agora.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
  $('#tv-data').textContent = d.charAt(0).toUpperCase() + d.slice(1);
}

function tique() {
  const decorrido = (Date.now() - inicioTela) / 1000;
  $('#tv-progresso').style.width = pausado ? '0' : `${Math.min(100, (decorrido / duracao) * 100)}%`;
  if (!pausado && decorrido >= duracao) avancar();
}

document.addEventListener('keydown', (ev) => {
  if (ev.key === 'ArrowRight') avancar();
  else if (ev.key === ' ') { pausado = !pausado; document.body.classList.toggle('pausado', pausado); inicioTela = Date.now(); }
});

relogio();
setInterval(relogio, 15000);
carregar().then(avancar).catch((e) => { avancar(); $('#tv-atualizado').textContent = `Sem conexão com o sistema (${e.message}) — tentando de novo`; });
setInterval(() => carregar().catch(() => { $('#tv-atualizado').textContent = 'Sem conexão com o sistema — mostrando os últimos números'; }), 5 * 60 * 1000);
setInterval(tique, 250);
// recarrega a página de madrugada, para pegar versões novas do sistema
setInterval(() => { if (new Date().getHours() === 4 && performance.now() > 3600e3) location.reload(); }, 600e3);
