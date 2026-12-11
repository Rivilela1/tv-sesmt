/* Música ambiente da TV: playlist de lo-fi gravado (static/musicas/*.mp3).
   Faixas do Pixabay (licença Pixabay: uso livre, inclusive em empresa, sem precisar dar crédito;
   não pode revender/redistribuir o arquivo puro). Lista com artista e página de origem em static/musicas/LEIAME.txt.
   Toca em ordem sorteada, sem repetir até tocar todas, com passagem suave (crossfade) entre uma e outra.
   Navegadores só tocam som depois de um clique ou tecla na página (ou com o atalho de quiosque, ver LEIAME).
   Tecla M liga/desliga, tecla N pula para a próxima; ?musica=0 começa desligada;
   ?volume=0.5 muda o volume (0 a 1; padrão 0.45). */
'use strict';

(() => {
  const params = new URLSearchParams(location.search);
  const VOLUME = Math.min(1, Math.max(0, Number(params.get('volume')) || 0.45));
  const CRUZA = 5;  // segundos de passagem de uma faixa para a outra
  // a pasta das músicas fica ao lado deste arquivo (/static/ no servidor, static/ na cópia do GitHub)
  const PASTA = (document.currentScript?.src || '').replace(/tv-musica\.js.*$/, 'musicas/');

  const FAIXAS = [
    ['01', 'Ukulele Upbeat Positive Pop Rock', 'ikoliks'],
    ['02', 'Ukulele Music', 'SigmaMusicArt'],
    ['03', 'Happy Music', 'kulishov'],
    ['04', 'Happy Pictures', 'lemonmusicstudio'],
    ['05', 'Seven Funs', 'DayNigthMorning'],
    ['06', 'Happy Music', 'kulishov'],
    ['07', 'Happy Music', 'Monume'],
    ['08', 'Happy Ukulele', 'ElectroAnimals'],
    ['09', 'Positive Children', 'AudioCopper'],
    ['10', 'Uplifting Ukulele', 'Sonican'],
    ['11', 'Upbeat Ukulele Loop', 'Sonican'],
    ['12', 'Happy Whistling Ukulele', 'CreativeFoxMusic'],
    ['13', 'Whistle Ukulele Cute Music', 'STAROSTIN'],
    ['14', 'Cute Whistle Ukulele Music', 'STAROSTIN'],
    ['15', 'Cute Joyful Ukulele Music', 'ViacheslavStarostin'],
    ['16', 'Upbeat', 'Sub_Clair'],
    ['17', 'Upbeat Instrumental', 'Sub_Clair'],
    ['18', 'Acoustic Music', 'lNPLUSMUSIC'],
    ['19', 'Happy Uplifting Indie-Rock', 'Denis-Pavlov-Music'],
    ['20', 'Energetic Work', 'SergeQuadrado'],
    ['21', 'Acoustic Music', 'ikoliks_aj'],
    ['22', 'Funny Shopping', 'SergeQuadrado'],
    ['23', 'The Happy Weekend', 'Diamond_Tunes'],
    ['24', 'Happy Summer Beach Party', 'bearstockmusic'],
    ['25', 'Indie Rock Happy Song', 'Newsense_Studio'],
    ['26', 'Pop Rock Commercial', 'Twisterium'],
    ['27', 'Upbeat Happy Corporate', 'kornevmusic'],
    ['28', 'Pop Rock', 'Kulakovka'],
    ['29', 'Upbeat Rock', 'lNPLUSMUSIC'],
    ['30', 'Upbeat Rock', 'ikoliks_aj'],
    ['31', 'Happy Upbeat Music', 'JonasBlakewood'],
    ['32', 'Upbeat', 'Verclub_Music'],
    ['33', 'Pop Rock', 'AlexGrohl'],
  ].map(([arq, nome, autor]) => ({ src: `${PASTA}${arq}.mp3`, nome, autor }));

  let ligada = params.get('musica') !== '0' && localStorage.getItem('tv-musica') !== 'off';
  let fila = [], atual = null, faixaAtual = null, liberada = false, cruzando = false;
  const players = [new Audio(), new Audio()];
  players.forEach((p) => { p.preload = 'auto'; p.volume = 0; });

  function proximaFaixa() {
    if (!fila.length) {
      fila = [...FAIXAS].sort(() => Math.random() - 0.5);
      if (faixaAtual && fila[0] === faixaAtual) fila.push(fila.shift());  // não repete a mesma em seguida
    }
    return fila.shift();
  }

  // muda o volume de um player aos poucos
  function rampa(p, alvo, segundos, fim) {
    clearInterval(p._rampa);
    const de = p.volume, passos = Math.max(1, Math.round(segundos * 10));
    let i = 0;
    p._rampa = setInterval(() => {
      i += 1;
      p.volume = Math.min(1, Math.max(0, de + (alvo - de) * (i / passos)));
      if (i >= passos) { clearInterval(p._rampa); if (fim) fim(); }
    }, 100);
  }

  async function tocar(faixa, entrada) {
    const novo = players.find((p) => p !== atual) || players[0];
    const velho = atual;
    novo.src = faixa.src;
    novo.currentTime = 0;
    novo.volume = 0;
    try {
      await novo.play();
    } catch {
      liberada = false; mostrar(); return false;  // navegador ainda bloqueando o som
    }
    liberada = true;
    atual = novo; faixaAtual = faixa;
    rampa(novo, VOLUME, entrada);
    if (velho) rampa(velho, 0, entrada, () => velho.pause());
    mostrar();
    return true;
  }

  async function ligar() {
    if (atual && liberada) {
      try { await atual.play(); } catch { liberada = false; mostrar(); return; }
      rampa(atual, VOLUME, 1.5); mostrar(); return;
    }
    await tocar(faixaAtual || proximaFaixa(), 2);
  }

  function desligar() {
    if (atual) rampa(atual, 0, 0.8, () => atual.pause());
    mostrar();
  }

  function pular() {
    if (!ligada || !liberada) return;
    cruzando = true;
    tocar(proximaFaixa(), 2).finally(() => { cruzando = false; });
  }

  function alternar() {
    ligada = !ligada;
    localStorage.setItem('tv-musica', ligada ? 'on' : 'off');
    if (ligada) ligar(); else desligar();
  }

  // perto do fim da faixa, já entra a próxima por cima (crossfade); se der erro no arquivo, pula
  players.forEach((p) => {
    p.addEventListener('timeupdate', () => {
      if (p !== atual || !ligada || cruzando || !p.duration) return;
      if (p.duration - p.currentTime <= CRUZA) {
        cruzando = true;
        tocar(proximaFaixa(), CRUZA).finally(() => setTimeout(() => { cruzando = false; }, 1000));
      }
    });
    p.addEventListener('ended', () => { if (p === atual && ligada && !cruzando) pular(); });
    p.addEventListener('error', () => { if (p === atual && ligada) setTimeout(pular, 2000); });
  });

  // botão no rodapé
  const botao = document.createElement('button');
  botao.className = 'tv-musica';
  botao.type = 'button';
  botao.addEventListener('click', (ev) => { ev.stopPropagation(); if (ligada && !liberada) ligar(); else alternar(); });
  function mostrar() {
    const bloqueada = ligada && !liberada;
    botao.textContent = !ligada ? '🔇 Música desligada'
      : (bloqueada ? '🔈 Aperte OK ou clique para ligar a música' : `🎵 ${faixaAtual ? `${faixaAtual.nome} · ${faixaAtual.autor}` : 'Música ligada'}`);
    botao.classList.toggle('pedindo', bloqueada);
  }
  document.querySelector('.tv-rodape')?.insertBefore(botao, document.querySelector('.tv-rodape .tv-progresso'));
  mostrar();
  setTimeout(() => botao.focus(), 500);

  // o primeiro clique ou tecla em qualquer lugar destrava o som
  const destravar = () => { if (ligada && !liberada) ligar(); };
  document.addEventListener('click', destravar);
  document.addEventListener('pointerdown', destravar);
  document.addEventListener('touchstart', destravar);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'm' || ev.key === 'M') alternar();
    else if (ev.key === 'n' || ev.key === 'N') pular();
    else destravar();
  });
  window.tvMusica = { players, pular };  // para conferir pelo console
  if (ligada) ligar();
})();
