/* Programa de 7 dias para o Modo TV. ES5 de propósito: roda em navegador de TV antigo.
   Versão "original": sequência de um PDF de 7 dias de kettlebell para iniciantes.
   Vídeos: YouTube Shorts do canal do autor do PDF (ids tirados dos links do PDF). */
var TV_EX = {
  // aquecimento geral do PDF
  aqAgach:   { nome: 'Agachamento com o peso do corpo', fig: 'gobletLivreSemPeso' },
  bomDia:    { nome: 'Bom dia (mãos atrás da cabeça)', fig: 'bomDia' },
  torcao:    { nome: 'Torção de tronco ajoelhado', fig: 'torcao' },
  pelvica:   { nome: 'Elevação pélvica unilateral', fig: 'pelvica' },
  ombros:    { nome: 'Rotação de ombros', fig: 'ombros' },
  polichinelo: { nome: 'Polichinelos', fig: 'polichinelo' },
  aqDia:     { nome: 'Aquecimento do dia (vídeo)', fig: 'marcha', video: 'y147BNBX8dM' },
  // exercícios do PDF
  swing:     { nome: 'Swing com as duas mãos', fig: 'swing', video: '8_myTJ8-g9k', alerta: 'swing' },
  goblet:    { nome: 'Agachamento goblet', fig: 'gobletLivre', video: '56IQbDHoLtE' },
  press:     { nome: 'Desenvolvimento acima da cabeça, duas mãos', fig: 'press', video: 'Nc-I2P4VIJ4', alerta: 'press' },
  remada2:   { nome: 'Remada com as duas mãos', fig: 'remada2', video: 'u-n28614kgQ' },
  pranchaChao: { nome: 'Prancha no chão', fig: 'pranchaChao', video: 'OLyQoph8qZQ' },
  rdl:       { nome: 'Levantamento terra romeno (RDL)', fig: 'rdl', video: '9cLk3HYyIyw' },
  abdInfra:  { nome: 'Abdominal infra', fig: 'abdInfra', video: 'TYu9l5ypaWc' },
  terraChao: { nome: 'Levantamento terra com as duas mãos', fig: 'terraChao', video: 'BR3y8B1Ms7c' },
  highPull:  { nome: 'High pull com parada no chão', fig: 'highPull', video: 'zNzhUo7nkfk', alerta: 'explosivo' },
  thruster:  { nome: 'Thruster (agachamento + desenvolvimento)', fig: 'thruster', alerta: 'explosivo' },
  // versão adaptada (exercícios do app)
  marcha:    { nome: 'Marcha no lugar', fig: 'marcha' },
  gatocamelo:{ nome: 'Gato-camelo em pé', fig: 'gatocamelo' },
  dobradica: { nome: 'Dobradiça do quadril com cabo de vassoura', fig: 'dobradica' },
  agachBanco:{ nome: 'Agachamento até o banco, sem peso', fig: 'agachamentoLivre' },
  terraElev: { nome: 'Terra com kettlebell elevado', fig: 'terra' },
  gobletBanco: { nome: 'Agachamento goblet até o banco', fig: 'agachamento' },
  flexaoParede: { nome: 'Flexão na parede', fig: 'flexao' },
  remadaApoio: { nome: 'Remada unilateral apoiada no banco', fig: 'remada' },
  pranchaInc: { nome: 'Prancha inclinada na bancada', fig: 'prancha' },
  caminhada: { nome: 'Caminhada com peso numa mão', fig: 'caminhada' },
  caminhadaLeve: { nome: 'Caminhada leve, se o médico liberar', fig: 'marcha' },
  descanso:  { nome: 'Descanso', fig: 'descanso' }
};

var TV_ALERTAS = {
  swing: 'Fora do seu plano por enquanto: swing bloqueado até o terra do chão estar sólido e sem dor (3 a 4 semanas).',
  press: 'Cuidado com a lombar: não arqueie as costas ao subir o peso.',
  explosivo: 'Movimento rápido: fora do seu plano por enquanto.'
};

// item: [exercício, alvo]  — alvo é texto: "10", "30 s", "10 cada lado"
var TV_PROGRAMAS = {
  original: {
    nome: 'Original do PDF',
    descricao: 'A sequência como está no PDF. O PDF não diz o descanso entre rounds; o app usa o tempo que você escolher.',
    aquecimento: [['aqAgach', '20'], ['bomDia', '20'], ['torcao', '10 cada lado'], ['pelvica', '10 cada lado'], ['ombros', '10 cada sentido'], ['polichinelo', '40']],
    boasVindas: 'czhNMLYUuOM',
    dias: [
      { n: 1, rounds: 3, itens: [['aqDia', 'preparação'], ['swing', '10'], ['goblet', '10'], ['press', '8'], ['remada2', '8'], ['pranchaChao', '30 s']] },
      { n: 2, rounds: 3, itens: [['aqDia', 'preparação'], ['swing', '12'], ['rdl', '12'], ['goblet', '12'], ['press', '10'], ['remada2', '10'], ['abdInfra', '10']] },
      { n: 3, descanso: true },
      { n: 4, rounds: 4, itens: [['aqDia', 'preparação'], ['swing', '12'], ['goblet', '12'], ['press', '8'], ['remada2', '8'], ['terraChao', '10'], ['pranchaChao', '45 s']] },
      { n: 5, rounds: 4, itens: [['aqDia', 'preparação'], ['swing', '12'], ['rdl', '12'], ['goblet', '12'], ['press', '10'], ['remada2', '10'], ['highPull', '8'], ['pranchaChao', '45 s']] },
      { n: 6, rounds: 5, itens: [['aqDia', 'preparação'], ['terraChao', '10'], ['highPull', '10'], ['swing', '10'], ['press', '10'], ['remada2', '10'], ['abdInfra', '10']] },
      { n: 7, descanso: true },
      { n: 8, rounds: 1, desafio: true, nota: 'Desafio: faça em sequência, sem soltar o kettlebell.', videoDia: 'JmQ8tc3NVw4',
        itens: [['aqDia', 'preparação'], ['swing', '3'], ['goblet', '3'], ['highPull', '3'], ['remada2', '3'], ['terraChao', '3'], ['thruster', '3']] }
    ]
  },
  adaptado: {
    nome: 'Adaptada ao seu plano',
    descricao: 'Mesma ideia, com as versões com apoio do app, treino em dias alternados e no máximo 3 rounds. Pare com 2 a 3 repetições de sobra.',
    aquecimento: [['marcha', '60 s'], ['ombros', '10 + 10'], ['gatocamelo', '8'], ['dobradica', '8'], ['agachBanco', '5']],
    dias: [
      { n: 1, rounds: 3, itens: [['terraElev', '10'], ['gobletBanco', '8 a 10'], ['flexaoParede', '8'], ['remadaApoio', '8 cada lado'], ['pranchaInc', '20 a 30 s']] },
      { n: 2, descanso: true, ativo: true, itens: [['caminhadaLeve', '15 a 20 min']] },
      { n: 3, rounds: 3, itens: [['terraElev', '10'], ['gobletBanco', '8 a 10'], ['flexaoParede', '8 a 10'], ['remadaApoio', '8 a 10 cada lado'], ['caminhada', '20 a 30 s cada lado'], ['pranchaInc', '20 a 30 s']] },
      { n: 4, descanso: true },
      { n: 5, rounds: 3, itens: [['terraElev', '10'], ['gobletBanco', '10'], ['flexaoParede', '8 a 10'], ['remadaApoio', '10 cada lado'], ['caminhada', '30 s cada lado'], ['pranchaInc', '30 s']] },
      { n: 6, descanso: true, ativo: true, itens: [['caminhadaLeve', '15 a 20 min']] },
      { n: 7, descanso: true },
      { n: 8, bloqueado: true, nota: 'O desafio usa swing, high pull e thruster. Fica para depois que o swing for liberado. Neste dia, repita o Dia 1.' }
    ]
  }
};

var TV_MUDANCAS = [
  ['Swing', 'Terra com kettlebell elevado', 'Swing é explosivo e cobra a lombar. Seu plano só libera depois que o terra do chão estiver sólido e sem dor.'],
  ['RDL', 'Caminhada com peso numa mão', 'O RDL desce mais com o joelho quase reto. A caminhada trabalha o tronco sem dobrar a coluna.'],
  ['Desenvolvimento acima da cabeça', 'Flexão na parede', 'Empurrar acima da cabeça tende a arquear a lombar quando o abdômen cansa. Na parede, o empurrar tem apoio.'],
  ['Remada com as duas mãos', 'Remada apoiada no banco', 'Com a mão no banco, a lombar não segura o tronco inclinado sozinha.'],
  ['High pull e thruster', 'Fora por enquanto', 'Movimentos rápidos; entram depois do swing.'],
  ['Prancha no chão e abdominal infra', 'Prancha inclinada', 'Evita deitar e levantar do chão e reduz a carga na lombar.'],
  ['Polichinelos', 'Marcha no lugar', 'Menos impacto nos joelhos.'],
  ['Aquecimento no chão (torção ajoelhado, elevação pélvica)', 'Aquecimento em pé do app', 'Sem descer ao chão.'],
  ['Dias 1 e 2 seguidos, até 5 rounds', 'Dias alternados, até 3 rounds', 'Cabe nos seus 25 minutos e dá tempo de recuperar.']
];

function tvListaYoutube(dia, prog) {
  var ids = [];
  var p = TV_PROGRAMAS[prog];
  if (dia.videoDia) return 'https://www.youtube.com/watch_videos?video_ids=' + TV_EX.aqDia.video + ',' + dia.videoDia;
  if (prog === 'original' && dia.n === 1) ids.push(p.boasVindas);
  for (var i = 0; i < (dia.itens || []).length; i++) {
    var v = TV_EX[dia.itens[i][0]].video;
    if (v && ids.indexOf(v) < 0) ids.push(v);
  }
  return ids.length > 1 ? 'https://www.youtube.com/watch_videos?video_ids=' + ids.join(',') : null;
}
