# Kettlebell — treino em casa (PWA)

App pessoal para treino com kettlebell em casa: treino guiado, fichas com animação, cronômetro de descanso, registro de séries e backup. Funciona offline depois da primeira abertura. **Sem login, sem servidor, sem envio de dados: tudo fica no IndexedDB do celular.**

> O app não dá diagnóstico nem substitui orientação profissional. Pare e procure atendimento se sentir dor no peito, tontura ou falta de ar fora do normal.

## Fase 1 (esta versão)

- Perfil local com aviso de confirmar com o médico quando há lesão, condição ou tratamento.
- Aquecimento obrigatório (5 itens em pé) antes do primeiro exercício.
- Treinos A e B alternados: dois exercícios alternados por 3 rodadas + um exercício por 3 séries.
  - A: agachamento goblet até o banco ↔ remada apoiada; prancha inclinada.
  - B: terra com kettlebell elevado ↔ flexão na parede; caminhada com peso numa mão.
- Tela do exercício com animação SVG original em loop, alvo e acesso à ficha.
- Cronômetro de descanso (padrão 75 s, ajustável) com bip e vibração aos 10 s e no fim; cronômetro próprio para exercícios por tempo (por lado quando unilateral).
- Tela sempre ligada durante o treino (Screen Wake Lock).
- Registro por série: reps ou segundos (por lado), carga, esforço 1–10, dor 0–10 e local, observação.
- Regras de dor (em `js/config.js`, não são critério clínico):
  - dor 1–3: sugere reduzir amplitude ou usar a versão mais fácil;
  - dor ≥ 4 ou aumentando: o exercício sai do treino do dia;
  - qualquer dor: progressão daquele exercício travada até 2 sessões seguidas sem dor.
- Botão "Parar treino" em todas as telas do treino, com tela de alerta (ligar 192) para dor no peito, tontura, falta de ar, ou dor lombar irradiando/formigamento/perda de força.
- Fichas: passo a passo, erros comuns, respiração, mais fácil/mais difícil, escolha da versão em uso e campo para link de vídeo de referência (vazio por padrão; só aceita `https://`).
- Swing bloqueado, com os critérios de liberação visíveis.
- Histórico de treinos e séries.
- Backup: exportar e importar JSON (substituir ou mesclar sem duplicar), lembrete após 14 dias.

## Fase 2 (versão 2.0)

- **Boneco 3D** (Three.js, no aparelho): manequim articulado com juntas à mostra, músculos principais em vermelho e secundários em salmão, juntas em foco destacadas, vistas 3/4, lado e frente, "início e fim" lado a lado, câmera lenta e giro com o dedo. Sem WebGL, volta para o desenho 2D.
- **Pontos-chave** de cada exercício embaixo do boneco.
- **Filmar a série**: câmera traseira ou frontal, contagem de 5 ou 10 s, até 90 s, salvo no IndexedDB. Filmando durante o treino, o vídeo fica ligado à série registrada.
- **Rever e comparar**: 1x, 0,5x, 0,25x, quadro a quadro; comparação lado a lado com um vídeo seu marcado como referência ou com o boneco.
- **Compartilhar**: folha de compartilhamento do Android (WhatsApp, e-mail…) para alguém conferir a técnica. Nada sai do aparelho sem você escolher o destino. Sem suporte, o vídeo é baixado.
- **Painel**: calendário do mês, treinos na semana, semanas seguidas na meta, séries por semana (8 semanas) e evolução por exercício com marcação de dor e troca de versão.
- **Progressão sugerida**: sobe repetições até o topo da faixa; depois descida em 3 s; depois pausa de 2 s; depois a próxima versão do exercício. Não avança com esforço 9+ e trava com dor nas 2 últimas sessões. Você aplica com um toque.
- **Lembretes**: gera um arquivo `.ics` semanal (dias e horário escolhidos, aviso 15 min antes) para importar no Google Agenda. Uma PWA sem servidor não consegue agendar notificações próprias com confiabilidade.

## Versão 2.1

- Escolha o Treino A ou B na tela inicial (o app ainda marca o sugerido pela alternância).
- **Ver os exercícios**: navega exercício a exercício do treino escolhido, com o boneco 3D e o passo a passo, sem registrar nada.
- No treino: **Voltar** e **Pular** entre os passos sem registrar. Registrar de novo a mesma série substitui o registro anterior.

Os vídeos **não** entram no backup JSON (são grandes): baixe ou compartilhe os que quiser guardar.

Fase 3 (experimental, depois do uso da Fase 2): detecção de postura no aparelho (MediaPipe) para contar repetições e apontar possíveis desvios, sempre como estimativa.

## Versão 2.2: programa de 7 dias na TV

- `tv.html`: página à parte, em JavaScript ES5 sem módulos, para abrir no navegador da TV (Samsung/Tizen) ou espelhar o celular. Letras grandes, boneco animado, contador de rounds, cronômetro com bipe e descanso entre rounds de 60, 90 ou 120 s (o PDF não diz o descanso).
- Controle remoto: setas para escolher e para passar de exercício, OK para iniciar o tempo ou avançar, Voltar para sair.
- Duas versões lado a lado: a original de um PDF de 7 dias para iniciantes e a adaptada ao plano do app (sem swing, high pull e thruster até o swing ser liberado; dias alternados; até 3 rounds). A tela "O que mudou e por quê" explica cada troca.
- Cada dia da versão original tem um link "Abrir os vídeos no YouTube" (`watch_videos`, lista temporária com os Shorts do autor do PDF, na ordem do dia).
- Não lê nem grava os dados do app.
- Os quadros do boneco vêm de `tools/gerar-tv-figs.mjs`, que gera `tv/figs.js` a partir de `js/data/anims.js` e `js/data/anims-programa.js`. Rode de novo ao mudar uma animação.

## Instalar no Android

1. Abra `https://fvs7.github.io/kettlebell/` no Chrome.
2. Menu ⋮ → **Instalar app** (ou **Adicionar à tela inicial**).
3. Abra pelo ícone. Depois da primeira abertura funciona sem internet.

Atualizações: quando houver versão nova, o app mostra "Nova versão disponível" na tela inicial.

## Rodar localmente

Qualquer servidor estático serve. Exemplo:

```bash
python3 -m http.server 8080
# abra http://localhost:8080
```

Para testar no celular sem publicar: ative a depuração USB no Android, conecte o cabo, abra `chrome://inspect` no PC e use **Port forwarding** (8080 → localhost:8080). O Chrome trata `localhost` como seguro, então service worker e wake lock funcionam.

## Testes

- No navegador: abra `tests.html`.
- No Node 20+: `node tests/run-node.mjs`.

## Estrutura

```
index.html, manifest.webmanifest, sw.js
css/app.css
js/app.js          telas, roteador (hash) e fluxo do treino
js/db.js           IndexedDB, exportar/importar
js/rules.js        regras puras: passos do treino, dor, progressão travada, swing, backup
js/device.js       som (Web Audio), vibração, wake lock, cronômetro
js/anim.js         poses: cinemática direta/inversa, boneco SVG 2D e juntas 3D
js/mannequin3d.js  boneco 3D (Three.js) com músculos e juntas
js/video.js        câmera, gravação, compartilhar e baixar
vendor/            three.module.min.js r160 (licença MIT em THREE-LICENSE.txt)
js/config.js       limites e padrões ajustáveis
js/data/*.js       exercícios, plano A/B, aquecimento, poses das animações
tests/             casos de teste
```

## Dados

Banco IndexedDB `kettlebell`: `profile`, `exerciseState`, `sessions`, `sets`, `meta` e `videos`. Limpar os dados do Chrome ou desinstalar o app apaga tudo: exporte backups. Ao publicar uma versão nova, troque `VERSAO` em `sw.js`.
