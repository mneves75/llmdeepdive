/**
 * Figures for track 26 — LLM APIs & Prompt Engineering.
 */
import type { Figure } from './types'

/** 26.2: elapsed time (s) vs tokens visible to the user (300 ms TTFT, 50 tokens/s, 400 tokens). */
const streamingAxes = {
  xAxis: {
    label: { en: 'Elapsed time', 'pt-br': 'Tempo decorrido' },
    scale: 'linear',
    min: 0,
    max: 9,
    unit: 's',
  },
  yAxis: {
    label: { en: 'Tokens shown to user', 'pt-br': 'Tokens exibidos ao usuário' },
    scale: 'linear',
    min: 0,
    max: 400,
  },
} as const

const blockingSeries = {
  label: { en: 'Without streaming', 'pt-br': 'Sem streaming' },
  points: [[0, 0], [2.3, 0], [4.3, 0], [6.3, 0], [8.29, 0], [8.3, 400]],
} as const

const streamingSeries = {
  label: { en: 'SSE streaming', 'pt-br': 'Streaming SSE' },
  points: [[0, 0], [0.29, 0], [0.3, 1], [2.3, 100], [4.3, 200], [6.3, 300], [8.3, 400]],
} as const

export const TRACK_26_FIGURES = {
  '26-1-stateless-request-cycle': {
    lesson: '26.1-stateless-apis-and-conversation-state',
    title: {
      en: 'A multi-turn chat resends the entire prefix every time',
      'pt-br': 'Um chat multi-turno reenvia todo o prefixo a cada chamada',
    },
    caption: {
      en: 'Stateless completion APIs keep no memory between HTTP requests. The client stores the message log, sends system plus prior turns plus the new prompt, and pays input tokens for the full prefix unless prefix caching hits.',
      'pt-br': 'APIs stateless não guardam memória entre requisições HTTP. O cliente armazena o histórico, envia system mais turnos anteriores mais o novo prompt e paga tokens de entrada pelo prefixo inteiro salvo acerto no cache de prefixo.',
    },
    body: {
      kind: 'flow',
      steps: [
        { label: { en: 'Client state store', 'pt-br': 'Estado no cliente' }, detail: { en: 'system + turns 1..t', 'pt-br': 'system + turnos 1..t' }, pigment: 'muted' },
        { label: { en: 'HTTP POST full message array', 'pt-br': 'HTTP POST com lista completa' }, detail: { en: 'stateless boundary', 'pt-br': 'fronteira stateless' }, pigment: 'accent' },
        { label: { en: 'Prefix cache lookup + prefill', 'pt-br': 'Busca no cache de prefixo + prefill' }, detail: { en: 'cached_tokens vs fresh suffix', 'pt-br': 'cached_tokens vs sufixo novo' }, pigment: 'caution' },
        { label: { en: 'Assistant delta appended', 'pt-br': 'Resposta anexada ao histórico' }, detail: { en: 'turn t reply persisted by app', 'pt-br': 'resposta do turno t salva pela aplicação' }, pigment: 'success' },
      ],
    },
  },

  /**
   * 26.2 compares non-streaming, SSE streaming, and early cancellation on the
   * same 300 ms TTFT, 50 tokens/s, 400-token request. Replaces the two-bullet
   * wait-time walkthrough in prose.
   */
  '26-2-streaming-vs-blocking': {
    lesson: '26.2-streaming-sse-and-cancellation',
    title: {
      en: 'Visible tokens over time: blocking, streaming, and early stop',
      'pt-br': 'Tokens visíveis no tempo: bloqueante, streaming e parada antecipada',
    },
    caption: {
      en: 'Same 300 ms prefill and 50 tokens/s decode for a 400-token answer. Streaming reveals the first token at 0.3 s instead of 8.3 s without speeding up the GPU, and cancelling early stops future decode work while prefill and already-emitted tokens stay billed.',
      'pt-br': 'O mesmo prefill de 300 ms e decode a 50 tokens/s para uma resposta de 400 tokens. O streaming revela o primeiro token em 0,3 s em vez de 8,3 s sem acelerar a GPU, e cancelar cedo interrompe o decode restante enquanto o prefill e os tokens já emitidos seguem cobrados.',
    },
    steps: [
      {
        label: { en: 'Without streaming', 'pt-br': 'Sem streaming' },
        caption: {
          en: 'The server holds all 400 tokens until decode finishes. The screen stays blank for 8.3 s, then receives the whole answer in one jump.',
          'pt-br': 'O servidor retém todos os 400 tokens até o fim do decode. A tela fica vazia por 8,3 s e recebe a resposta inteira de uma vez.',
        },
        body: {
          kind: 'plot',
          ...streamingAxes,
          series: [
            {
              ...blockingSeries,
              pigment: 'danger',
              marks: [{ at: [8.3, 400], label: { en: 'All 400 at 8.3 s', 'pt-br': 'Todos os 400 em 8,3 s' } }],
            },
          ],
        },
      },
      {
        label: { en: 'With SSE streaming', 'pt-br': 'Com streaming SSE' },
        caption: {
          en: 'Prefill finishes at 0.3 s (TTFT) and each next token arrives every 20 ms (ITL). Reading starts 8 seconds sooner even though total completion stays 8.3 s.',
          'pt-br': 'O prefill termina em 0,3 s (TTFT) e cada token seguinte chega a cada 20 ms (ITL). A leitura começa 8 segundos antes, embora a conclusão total continue em 8,3 s.',
        },
        body: {
          kind: 'plot',
          ...streamingAxes,
          series: [
            { ...blockingSeries, pigment: 'muted' },
            {
              ...streamingSeries,
              pigment: 'accent',
              marks: [{ at: [4.3, 200], label: { en: '50 tokens/s after 0.3 s TTFT', 'pt-br': '50 tokens/s após 0,3 s de TTFT' } }],
            },
          ],
        },
      },
      {
        label: { en: 'Stopped at 100 tokens', 'pt-br': 'Parado aos 100 tokens' },
        caption: {
          en: 'Aborting the stream at 2.3 s frees the GPU and avoids generating most of the remaining 300 tokens (up to 6.0 s saved). The 0.3 s prefill, the 100 emitted tokens, and any tokens generated while cancellation is in transit remain billed.',
          'pt-br': 'Abortar o stream em 2,3 s libera a GPU e evita gerar a maior parte dos 300 tokens restantes (até 6,0 s economizados). O prefill de 0,3 s, os 100 tokens emitidos e quaisquer tokens gerados enquanto o cancelamento está em trânsito continuam cobrados.',
        },
        body: {
          kind: 'plot',
          ...streamingAxes,
          series: [
            { ...streamingSeries, pigment: 'muted' },
            {
              label: { en: 'Aborted at token 100', 'pt-br': 'Abortado no token 100' },
              pigment: 'success',
              points: [[0, 0], [0.29, 0], [0.3, 1], [2.3, 100]],
              marks: [{ at: [2.3, 100], label: { en: 'Abort at 2.3 s (100+ billed)', 'pt-br': 'Aborto em 2,3 s (100+ cobrados)' } }],
            },
          ],
        },
      },
    ],
  },

  '26-3-constrained-decoding-loop': {
    lesson: '26.3-structured-outputs-and-constrained-decoding',
    title: {
      en: 'Constrained decoding masks invalid tokens before sampling',
      'pt-br': 'A decodificação restrita mascara tokens inválidos antes da amostragem',
    },
    caption: {
      en: 'A compiled JSON Schema grammar (a finite-state machine for flat schemas or a context-free grammar for recursive ones) masks illegal token logits to negative infinity at every decode step, enforcing valid syntax barring truncation or refusal while application validators check semantic invariants.',
      'pt-br': 'Uma gramática compilada do JSON Schema (máquina de estados para esquemas planos ou gramática livre de contexto para esquemas recursivos) mascara tokens ilegais para menos infinito em cada passo, garantindo sintaxe válida salvo truncamento ou recusa enquanto validadores checam regras semânticas.',
    },
    body: {
      kind: 'flow',
      steps: [
        { label: { en: 'Schema compiled to grammar', 'pt-br': 'Schema compilado em gramática' }, detail: { en: 'FSM or CFG allowed token set', 'pt-br': 'tokens permitidos por FSM ou CFG' }, pigment: 'accent' },
        { label: { en: 'Logit mask applied', 'pt-br': 'Máscara aplicada aos logits' }, detail: { en: 'illegal tokens → -∞', 'pt-br': 'tokens ilegais → -∞' }, pigment: 'caution' },
        { label: { en: 'Token sampled & state advances', 'pt-br': 'Token amostrado e estado avança' }, detail: { en: 'schema-valid unless truncated/refused', 'pt-br': 'válido salvo truncamento ou recusa' }, pigment: 'accent' },
        { label: { en: 'Semantic domain check', 'pt-br': 'Validação semântica de domínio' }, detail: { en: 'accept / repair / reject', 'pt-br': 'aceitar / reparar / rejeitar' }, pigment: 'success' },
      ],
    },
  },

  /**
   * 26.3 contrasts writing a JSON object token by token under a grammar mask
   * with scoring closed questions in one forward pass (Gemini Decision 2,
   * Google Decisions API docs and announcement, 2026-12-15).
   */
  '26-3-constrained-vs-decisions': {
    lesson: '26.3-structured-outputs-and-constrained-decoding',
    title: {
      en: 'Writing a JSON answer versus scoring closed questions',
      'pt-br': 'Escrever uma resposta JSON ou pontuar perguntas fechadas',
    },
    caption: {
      en: 'Constrained decoding repeats a step for every token it writes, so it can return extracted values and tool arguments. A Decisions API stops after reading the input, so it can only return probabilities over answers you listed.',
      'pt-br': 'A decodificação restrita repete um passo para cada token que escreve e por isso consegue devolver valores extraídos e argumentos de ferramenta. Uma API de decisão para depois de ler a entrada e por isso só devolve probabilidades sobre respostas que você listou.',
    },
    steps: [
      {
        label: { en: 'Constrained decoding', 'pt-br': 'Decodificação restrita' },
        caption: {
          en: 'The model reads the input once, then loops: mask, sample, append. Time and output cost grow with the length of the object.',
          'pt-br': 'O modelo lê a entrada uma vez e entra em um laço: mascarar, amostrar, anexar. O tempo e o custo de saída crescem com o tamanho do objeto.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Input + JSON Schema', 'pt-br': 'Entrada + JSON Schema' }, detail: { en: 'schema compiled to a grammar', 'pt-br': 'schema compilado em gramática' }, pigment: 'muted' },
            { label: { en: 'Read the input', 'pt-br': 'Ler a entrada' }, detail: { en: 'one prefill pass', 'pt-br': 'uma passagem de prefill' }, pigment: 'accent' },
            { label: { en: 'Write token by token', 'pt-br': 'Escrever token por token' }, detail: { en: 'one masked step per output token', 'pt-br': 'um passo mascarado por token de saída' }, pigment: 'caution' },
            { label: { en: 'JSON object', 'pt-br': 'Objeto JSON' }, detail: { en: 'can hold free text and tool arguments', 'pt-br': 'aceita texto livre e argumentos de ferramenta' }, pigment: 'success' },
          ],
        },
      },
      {
        label: { en: 'Decisions API', 'pt-br': 'API de decisão' },
        caption: {
          en: 'The model reads the input once and scores every question in that same pass. Nothing is written, so there are 0 output tokens to wait for or pay for.',
          'pt-br': 'O modelo lê a entrada uma vez e pontua todas as perguntas nessa mesma passagem. Nada é escrito, então há 0 tokens de saída para esperar ou pagar.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Shared input + questions', 'pt-br': 'Entrada compartilhada + perguntas' }, detail: { en: '1 to 1,000 of type noul, choice or score', 'pt-br': 'de 1 a 1.000, tipo noul, choice ou score' }, pigment: 'muted' },
            { label: { en: 'Read and score together', 'pt-br': 'Ler e pontuar juntos' }, detail: { en: 'one forward pass, no writing loop', 'pt-br': 'uma passagem direta, sem laço de escrita' }, pigment: 'accent' },
            { label: { en: 'Probabilities + confidence', 'pt-br': 'Probabilidades + confiança' }, detail: { en: '0 output tokens, about 120–170 ms', 'pt-br': '0 tokens de saída, cerca de 120–170 ms' }, pigment: 'success' },
            { label: { en: 'Your code decides', 'pt-br': 'Seu código decide' }, detail: { en: 'act above a cutoff, escalate below it', 'pt-br': 'age acima do corte, escala abaixo dele' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 26.4 contrasts an unbounded 50-worker burst against a client-side pacer
   * sized by Little's Law (~2 workers for 500 RPM, 100,000 TPM, 2,000 tokens,
   * 2.0 s latency). Replaces the burst narrative and the step-by-step bucket
   * reconciliation walk-through in prose.
   */
  '26-4-dual-quota-pacer': {
    lesson: '26.4-async-concurrency-rate-limits-and-batching',
    title: {
      en: 'Unpaced burst versus client-side dual-quota pacing',
      'pt-br': 'Rajada sem controle versus cadência dupla no cliente',
    },
    caption: {
      en: 'For a 500 RPM, 100,000 TPM quota with 2,000-token, 2.0 s calls, Little’s Law sets steady-state concurrency near 2 workers. Pacing requests before they leave your process prevents HTTP 429 retry storms.',
      'pt-br': 'Numa cota de 500 RPM e 100.000 TPM com chamadas de 2.000 tokens e 2,0 s, a Lei de Little fixa a concorrência perto de 2 workers. Cadenciar antes do envio evita tempestades de erros HTTP 429.',
    },
    steps: [
      {
        label: { en: 'Unpaced burst (50 workers)', 'pt-br': 'Rajada sem freio (50 workers)' },
        caption: {
          en: 'Launching 50 parallel calls sends 100,000 tokens in the first second, exhausting the minute budget immediately; under a fixed-window reset that forces up to 58 seconds of HTTP 429 retries.',
          'pt-br': 'Disparar 50 chamadas paralelas envia 100.000 tokens no primeiro segundo, esgotando o orçamento do minuto de imediato; numa janela fixa isso força até 58 segundos de novas tentativas após HTTP 429.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '50 parallel calls', 'pt-br': '50 chamadas paralelas' }, detail: { en: 'unbounded async loop', 'pt-br': 'laço assíncrono sem limite' }, pigment: 'muted' },
            { label: { en: '100,000 tokens in 1 s', 'pt-br': '100.000 tokens em 1 s' }, detail: { en: 'minute TPM bucket empties at once', 'pt-br': 'balde de TPM do minuto zera na hora' }, pigment: 'danger' },
            { label: { en: 'HTTP 429 wall', 'pt-br': 'Barreira de HTTP 429' }, detail: { en: 'wasted sockets and p99 spikes', 'pt-br': 'conexões perdidas e pico de p99' }, pigment: 'danger' },
            { label: { en: 'Retry storm until reset', 'pt-br': 'Tempestade até o reset' }, detail: { en: 'up to 58 s under fixed-window quota', 'pt-br': 'até 58 s em janela fixa de minuto' }, pigment: 'caution' },
          ],
        },
      },
      {
        label: { en: 'Paced client (~2 workers)', 'pt-br': 'Cliente cadenciado (~2 workers)' },
        caption: {
          en: 'A semaphore bounds open sockets while local RPM and TPM buckets reserve estimated input plus max_tokens before dispatch, then credit back unused output tokens when real usage returns.',
          'pt-br': 'Um semáforo limita conexões abertas enquanto baldes locais de RPM e TPM reservam entrada estimada mais max_tokens antes do envio e estornam tokens não usados quando o uso real retorna.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Semaphore gate', 'pt-br': 'Portão de semáforo' }, detail: { en: 'caps simultaneous open sockets', 'pt-br': 'limita sockets abertos simultâneos' }, pigment: 'accent' },
            { label: { en: 'RPM & TPM buckets', 'pt-br': 'Baldes de RPM e TPM' }, detail: { en: 'reserve input + max_tokens first', 'pt-br': 'reservam entrada + max_tokens antes' }, pigment: 'accent' },
            { label: { en: 'API call + headers', 'pt-br': 'Chamada à API + cabeçalhos' }, detail: { en: 'read remaining tokens and Retry-After', 'pt-br': 'lê saldo restante e Retry-After' }, pigment: 'caution' },
            { label: { en: 'Reconcile usage', 'pt-br': 'Reconciliar uso real' }, detail: { en: 'refund unused output to TPM bucket', 'pt-br': 'devolve saída não usada ao balde TPM' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 26.5 shows the 4,000-token static prefix + 500-token dynamic suffix worked
   * example as a top-down stack: putting a live timestamp on line 1 invalidates
   * all 4,500 tokens (USD 13.50 / 1,000 calls); moving it to the bottom caches
   * 89% of input tokens at a 90% discount (USD 2.70 / 1,000 calls). Replaces
   * the two prose comparison bullets in Section 3.
   */
  '26-5-prompt-prefix-stack': {
    lesson: '26.5-prompt-engineering-hierarchy-and-caching',
    title: {
      en: 'Prompt layout: one volatile byte at the top breaks the whole prefix cache',
      'pt-br': 'Layout do prompt: um byte volátil no topo invalida todo o cache de prefixo',
    },
    caption: {
      en: 'Worked example: 4,000-token static prefix plus 500-token dynamic suffix at USD 3.00/M uncached and USD 0.30/M cached reads. Bar widths show each band’s share of the 4,500 input tokens.',
      'pt-br': 'Exemplo resolvido: prefixo estático de 4.000 tokens mais sufixo dinâmico de 500 tokens a USD 3,00/M sem cache e USD 0,30/M em cache. A largura das barras mostra a fatia de cada bloco nos 4.500 tokens de entrada.',
    },
    steps: [
      {
        label: { en: 'Timestamp on line 1 (0% cached)', 'pt-br': 'Horário na linha 1 (0% em cache)' },
        caption: {
          en: 'Putting a live clock timestamp on line 1 changes token 1 on every call. Because causal attention depends on every earlier token, all 4,500 tokens recompute at full price: USD 0.0135/call (USD 13.50 per 1,000 calls).',
          'pt-br': 'Colocar um relógio ao vivo na linha 1 muda o token 1 a cada chamada. Como a atenção causal depende de todos os tokens anteriores, os 4.500 tokens são recalculados a preço cheio: USD 0,0135/chamada (USD 13,50 por 1.000 chamadas).',
        },
        body: {
          kind: 'stack',
          direction: 'down',
          steps: [
            {
              label: { en: 'Line 1 timestamp + static prefix (4,000 tokens)', 'pt-br': 'Horário na linha 1 + prefixo estático (4.000 tokens)' },
              detail: { en: 'System policy, tool schemas, examples — invalidated by token 1 (USD 3.00/M)', 'pt-br': 'Política de sistema, schemas de ferramentas, exemplos — invalidados no token 1 (USD 3,00/M)' },
              pigment: 'danger',
              weight: 4000,
            },
            {
              label: { en: 'Dynamic user turn (500 tokens)', 'pt-br': 'Turno dinâmico do usuário (500 tokens)' },
              detail: { en: 'Current question and retrieved chunks — computed fresh (USD 3.00/M)', 'pt-br': 'Pergunta atual e trechos recuperados — calculados do zero (USD 3,00/M)' },
              pigment: 'danger',
              weight: 500,
            },
          ],
        },
      },
      {
        label: { en: 'Stable top, volatile bottom (89% cached)', 'pt-br': 'Estável no topo, volátil na base (89% em cache)' },
        caption: {
          en: 'Moving the timestamp into the user turn leaves the first 4,000 tokens byte-identical across calls. Only the 500-token suffix recomputes: USD 0.0027/call (USD 2.70 per 1,000 calls — an 80% cost drop).',
          'pt-br': 'Mover o horário para o turno do usuário mantém os primeiros 4.000 tokens idênticos byte a byte. Só o sufixo de 500 tokens é recalculado: USD 0,0027/chamada (USD 2,70 por 1.000 chamadas — queda de 80% no custo).',
        },
        body: {
          kind: 'stack',
          direction: 'down',
          steps: [
            {
              label: { en: 'Static prefix (4,000 tokens)', 'pt-br': 'Prefixo estático (4.000 tokens)' },
              detail: { en: 'System policy → sorted tool schemas → fixed examples — KV cache hit (USD 0.30/M)', 'pt-br': 'Política de sistema → schemas ordenados → exemplos fixos — acerto no KV cache (USD 0,30/M)' },
              pigment: 'success',
              weight: 4000,
            },
            {
              label: { en: 'Volatile suffix (500 tokens)', 'pt-br': 'Sufixo volátil (500 tokens)' },
              detail: { en: 'User question, retrieved chunks, live timestamp — computed fresh (USD 3.00/M)', 'pt-br': 'Pergunta do usuário, trechos recuperados, horário ao vivo — calculados do zero (USD 3,00/M)' },
              pigment: 'caution',
              weight: 500,
            },
          ],
        },
      },
    ],
  },

  /**
   * 26.1 execution trace: walks the exact worked 3-turn token growth
   * (500 → 800 → 1,100 input tokens) and prefix-cache reuse on an immutable
   * system prompt.
   */
  'exec-stateless-http-replay': {
    lesson: '26.1-stateless-apis-and-conversation-state',
    title: { en: 'Stateless HTTP replay across three chat turns', 'pt-br': 'Replay HTTP stateless ao longo de três turnos' },
    caption: {
      en: 'Follow this lesson’s exact worked budget (400-token system prompt, 100-token user messages, 200-token replies): bounding history controls quadratic raw token growth, while keeping the prefix stable controls provider prefix-cache reuse.',
      'pt-br': 'Acompanhe o orçamento exato desta aula (system prompt de 400 tokens, mensagens de 100 tokens, respostas de 200 tokens): limitar o histórico contém o crescimento quadrático de tokens brutos, enquanto manter o prefixo estável preserva o cache de prefixo.',
    },
    steps: [
      {
        label: { en: 'Turn 1 (500 tok)', 'pt-br': 'Turno 1 (500 tok)' },
        caption: {
          en: 'Your backend sends the 400-token static system prompt plus the 100-token first user message (500 input tokens total).',
          'pt-br': 'Seu backend envia o system prompt estático de 400 tokens mais a primeira mensagem de 100 tokens (500 tokens de entrada no total).',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Send a self-contained message list over stateless HTTPS', 'pt-br': 'Enviar uma lista autocontida de mensagens por HTTPS stateless' },
          rows: [
            { lane: { en: 'POST payload', 'pt-br': 'Payload do POST' }, role: 'input', value: { en: '[system: 400] + [user_1: 100] = 500 input tokens', 'pt-br': '[system: 400] + [user_1: 100] = 500 tokens de entrada' }, pigment: 'accent', changed: true, meter: 45 },
            { lane: { en: 'Server memory', 'pt-br': 'Memória no servidor' }, role: 'state', value: { en: '0 session state stored on the inference node', 'pt-br': '0 estado de sessão guardado no nó de inferência' }, pigment: 'muted' },
          ],
        },
      },
      {
        label: { en: 'Turn 2 (800 tok)', 'pt-br': 'Turno 2 (800 tok)' },
        caption: {
          en: 'Because HTTP is stateless, your backend replays turn 1 (+200 assistant + 100 user = +300 tokens), sending 800 input tokens.',
          'pt-br': 'Como o HTTP é stateless, o backend reenvia o turno 1 (+200 assistente + 100 usuário = +300 tokens), mandando 800 tokens de entrada.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Replay prior transcript on every turn from client-owned state', 'pt-br': 'Reenviar o histórico anterior a cada turno a partir do estado no cliente' },
          rows: [
            { lane: { en: 'Replayed prefix', 'pt-br': 'Prefixo reenviado' }, role: 'state', value: { en: '500 prior tokens + assistant_1 (200) + user_2 (100) = 800', 'pt-br': '500 tokens anteriores + assistant_1 (200) + user_2 (100) = 800' }, pigment: 'caution', changed: true, meter: 73 },
            { lane: { en: 'Load balancer', 'pt-br': 'Balanceador de carga' }, role: 'process', value: { en: 'Can route turn 2 to any healthy GPU cluster without migration', 'pt-br': 'Pode rotear o turno 2 para qualquer cluster de GPU saudável sem migração' }, pigment: 'accent' },
          ],
        },
      },
      {
        label: { en: 'Turn 3 (1,100 tok)', 'pt-br': 'Turno 3 (1.100 tok)' },
        caption: {
          en: 'Turn 3 sends 1,100 input tokens; cumulative input cost grows as the sum of turns (quadratic in conversation length).',
          'pt-br': 'O turno 3 envia 1.100 tokens de entrada; o custo acumulado cresce como a soma dos turnos (quadrático no comprimento da conversa).',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Recognize quadratic cumulative token growth in long chats', 'pt-br': 'Reconhecer o crescimento quadrático acumulado em conversas longas' },
          rows: [
            { lane: { en: 'Turn 3 input', 'pt-br': 'Entrada do turno 3' }, role: 'input', value: { en: '1,100 tokens sent (100% of 3-turn peak) · 2,400 cumulative input tokens', 'pt-br': '1.100 tokens enviados (100% do pico em 3 turnos) · 2.400 acumulados' }, pigment: 'danger', changed: true, meter: 100 },
            { lane: { en: 'Cache trap', 'pt-br': 'Armadilha do cache' }, role: 'verdict', value: { en: 'Dropping 1 oldest message per turn shifts every byte after the static system prompt and breaks cached history', 'pt-br': 'Remover 1 mensagem antiga por turno desloca cada byte após o system prompt estático e invalida o histórico em cache' }, pigment: 'danger', changed: true },
          ],
        },
      },
      {
        label: { en: 'Prefix cache reuse', 'pt-br': 'Reuso de prefix cache' },
        caption: {
          en: 'Keeping the system prompt byte-identical makes the static prefix eligible for cache hits (once above the provider’s minimum token threshold and within cache TTL), while periodic summaries cap raw token growth.',
          'pt-br': 'Manter o system prompt idêntico byte a byte torna o prefixo estático elegível a acertos de cache (acima do tamanho mínimo e dentro do TTL do provedor), enquanto resumos periódicos limitam o crescimento bruto de tokens.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Separate raw-token bounding from static prefix stability', 'pt-br': 'Separar limite de tokens brutos da estabilidade do prefixo estático' },
          rows: [
            { lane: { en: 'Immutable prefix', 'pt-br': 'Prefixo imutável' }, role: 'output', value: { en: 'Byte-identical system prompt + tool defs → cache-eligible (when ≥ min tokens & within TTL)', 'pt-br': 'System prompt + definições de ferramentas idênticos → elegível a cache (acima do mínimo e dentro do TTL)' }, pigment: 'success', changed: true },
            { lane: { en: 'Debug replay', 'pt-br': 'Replay de depuração' }, role: 'verdict', value: { en: 'Client-owned JSON log replays turn 7 against any newer model locally', 'pt-br': 'Log JSON no cliente reexecuta o turno 7 em qualquer modelo localmente' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 26.3 execution trace: shows constrained decoding compiling a JSON Schema
   * into a finite-state mask that zeroes invalid token probabilities before sampling.
   */
  'exec-constrained-json-mask': {
    lesson: '26.3-structured-outputs-and-constrained-decoding',
    title: { en: 'Constrained decoding masking invalid JSON tokens', 'pt-br': 'Decodificação restrita mascarando tokens JSON inválidos' },
    caption: {
      en: 'Instead of hoping prompt instructions yield valid JSON, a finite-state machine masks every grammar-illegal token logit to −∞ at each decode step before softmax and sampling.',
      'pt-br': 'Em vez de torcer para o prompt produzir JSON válido, uma máquina de estados finitos mascara o logit de cada token ilegal para −∞ em cada passo antes do softmax e da amostragem.',
    },
    steps: [
      {
        label: { en: 'Compile schema', 'pt-br': 'Compilar schema' },
        caption: {
          en: 'Before decoding starts, the JSON Schema compiles into a finite-state machine tracking which next tokens keep the prefix valid.',
          'pt-br': 'Antes de decodificar, o JSON Schema é compilado numa máquina de estados finitos que sabe quais próximos tokens mantêm o prefixo válido.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Compile the target JSON Schema into a token-level grammar automaton', 'pt-br': 'Compilar o JSON Schema alvo em um autômato gramatical por token' },
          rows: [
            { lane: { en: 'JSON Schema', 'pt-br': 'JSON Schema' }, role: 'input', value: { en: 'schema: { "po_id": string, "amount": number, "approved": boolean }', 'pt-br': 'esquema: { "po_id": string, "amount": number, "approved": boolean }' }, pigment: 'accent', changed: true },
            { lane: { en: 'FSM state', 'pt-br': 'Estado da FSM' }, role: 'state', value: { en: 'Compiled once and cached per schema hash', 'pt-br': 'Compilado uma vez e mantido em cache pelo hash do schema' }, pigment: 'muted' },
          ],
        },
      },
      {
        label: { en: 'Mask illegal logits', 'pt-br': 'Mascarar logits ilegais' },
        caption: {
          en: 'After `"amount":`, only grammar-valid numeric continuations (optional whitespace, minus sign, digits) remain legal; prose like "about" or markdown fences get logit −∞ (probability 0).',
          'pt-br': 'Após `"amount":`, apenas continuações numéricas válidas pela gramática (espaço opcional, sinal negativo, dígitos) permanecem válidas; prosa como "cerca" ou cercas markdown recebem logit −∞ (probabilidade 0).',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Zero out every vocabulary token that violates the active grammar state', 'pt-br': 'Zerar todos os tokens do vocabulário que violam o estado gramatical ativo' },
          rows: [
            { lane: { en: 'Emitted prefix', 'pt-br': 'Prefixo emitido' }, role: 'state', value: { en: '{"po_id":"PO-1002","amount":', 'pt-br': '{"po_id":"PO-1002","amount":' }, pigment: 'muted' },
            { lane: { en: 'Legal tokens', 'pt-br': 'Tokens permitidos' }, role: 'process', value: { en: 'grammar-valid numeric continuations (optional space, "500", "-1", …) kept intact', 'pt-br': 'continuações numéricas válidas (espaço opcional, "500", "-1", …) mantidas intactas' }, pigment: 'success', changed: true },
            { lane: { en: 'Masked tokens', 'pt-br': 'Tokens mascarados' }, role: 'verdict', value: { en: '"approx", "```", string quotes → logit = −∞ (0% probability)', 'pt-br': '"cerca", "```", aspas de string → logit = −∞ (0% probabilidade)' }, pigment: 'danger', changed: true },
          ],
        },
      },
      {
        label: { en: 'Advance FSM', 'pt-br': 'Avançar FSM' },
        caption: {
          en: 'Each sampled legal token advances the automaton to the next valid structural transition until the closing brace — assuming the call finishes without refusal or max_tokens truncation.',
          'pt-br': 'Cada token válido sorteado avança o autômato até a chave de fechamento — desde que a chamada termine sem recusa nem truncamento por max_tokens.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Step the grammar state synchronously until a completed response', 'pt-br': 'Avançar o estado gramatical em sincronia até uma resposta completa' },
          rows: [
            { lane: { en: 'Complete object', 'pt-br': 'Objeto completo' }, role: 'output', value: { en: 'JSON: {"po_id":"PO-1002","amount":500,"approved":false}', 'pt-br': 'objeto: {"po_id":"PO-1002","amount":500,"approved":false}' }, pigment: 'success', changed: true },
            { lane: { en: 'Parse boundary', 'pt-br': 'Fronteira de parse' }, role: 'state', value: { en: 'Valid JSON on completed responses (still check refusal and finish_reason=length)', 'pt-br': 'JSON válido em respostas completas (ainda cheque recusa e finish_reason=length)' }, pigment: 'accent', changed: true },
          ],
        },
      },
      {
        label: { en: 'Check semantics', 'pt-br': 'Checar semântica' },
        caption: {
          en: 'Grammar guarantees valid syntax on completed responses, never factual truth — domain checks still validate amounts and IDs against trusted records.',
          'pt-br': 'A gramática garante sintaxe válida em respostas completas, nunca verdade factual — regras de domínio ainda validam valores e IDs contra registros confiáveis.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Pair completed constrained syntax with application-level semantic validation', 'pt-br': 'Combinar sintaxe restrita completa com validação semântica na aplicação' },
          rows: [
            { lane: { en: 'Syntax check', 'pt-br': 'Checagem sintática' }, role: 'state', value: { en: 'Guaranteed once refusal and max_tokens truncation are ruled out', 'pt-br': 'Garantida após descartar recusa e truncamento por max_tokens' }, pigment: 'success' },
            { lane: { en: 'Semantic check', 'pt-br': 'Checagem semântica' }, role: 'verdict', value: { en: 'Verify PO-1002 exists and amount matches database record', 'pt-br': 'Verificar se PO-1002 existe e se o valor bate com o banco' }, pigment: 'caution', changed: true },
          ],
        },
      },
    ],
  },
} as const satisfies Record<string, Figure>
