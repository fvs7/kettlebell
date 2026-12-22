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

Fase 2 (gravação e comparação de vídeo, painel, sugestão de progressão, lembretes via `.ics`) e Fase 3 (postura com MediaPipe, estimativa) vêm depois do uso real da Fase 1.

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
js/anim.js         boneco SVG com cinemática direta/inversa
js/config.js       limites e padrões ajustáveis
js/data/*.js       exercícios, plano A/B, aquecimento, poses das animações
tests/             casos de teste
```

## Dados

Banco IndexedDB `kettlebell`: `profile`, `exerciseState`, `sessions`, `sets`, `meta`. Limpar os dados do Chrome ou desinstalar o app apaga tudo: exporte backups. Ao publicar uma versão nova, troque `VERSAO` em `sw.js`.
