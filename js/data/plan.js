// Treinos A e B. Bloco 1: dois exercícios alternados (3 rodadas). Bloco 2: um exercício, 3 séries.
export const TREINOS = {
  A: { id: 'A', nome: 'Treino A', blocos: [{ alternados: ['agachamento', 'remada'], series: 3 }, { exercicio: 'prancha', series: 3 }] },
  B: { id: 'B', nome: 'Treino B', blocos: [{ alternados: ['terra', 'flexao'], series: 3 }, { exercicio: 'caminhada', series: 3 }] },
};

export const AQUECIMENTO = [
  { id: 'marcha', nome: 'Marcha no lugar', dose: '60 s, braços acompanhando', anim: 'marcha' },
  { id: 'ombros', nome: 'Círculos de ombro', dose: '10 para a frente e 10 para trás', anim: 'ombros' },
  { id: 'gatocamelo', nome: 'Gato-camelo em pé', dose: '8 vezes, mãos nas coxas, arredondar e estender as costas devagar', anim: 'gatocamelo' },
  { id: 'dobradica', nome: 'Dobradiça do quadril com cabo de vassoura', dose: '8 vezes; cabo encostado na cabeça, no meio das costas e no fim da coluna', anim: 'dobradica' },
  { id: 'agachLivre', nome: 'Agachamento até o banco, sem peso', dose: '5 vezes, devagar', anim: 'agachamentoLivre' },
];

export const VOLTA_CALMA = 'Caminhe devagar por 3 minutos e respire fundo, soltando o ar devagar.';
