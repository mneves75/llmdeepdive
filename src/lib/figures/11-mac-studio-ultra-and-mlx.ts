/**
 * Figures for track 11 — Mac Studio Ultra & MLX.
 *
 * One file per track, matching the disjoint-directory rule content lanes already
 * follow: a single large registry would collide on every concurrent lane.
 */
import { ANEMLL_TP2, OMLX_BENCHMARKS, QWEN } from '~/lib/model-facts'
import type { Figure } from './types'

/**
 * 11.1: single-stream decode planning heuristic (vendor bandwidth ÷ file size).
 * Lesson 9.6 owns the method; lesson 11.1 owns the M5 Ultra quotients for the
 * pinned 17.1 GB Q4_K_M artifact and the 54 GB bf16 checkpoint.
 */
const M3_BANDWIDTH_GB_S = 800
const M5_BANDWIDTH_GB_S = 1200
const Q4_ARTIFACT_GB = 17.1
const BF16_CHECKPOINT_GB = QWEN.weightsGbBf16.value
const HEURISTIC_SIZES_GB = [15, Q4_ARTIFACT_GB, 20, 25, 30, 40, BF16_CHECKPOINT_GB, 60] as const

const decodeHeuristic = (bandwidthGbS: number, sizeGb: number): number =>
  Math.round((bandwidthGbS / sizeGb) * 10) / 10

const decodeHeuristicAxes = {
  xAxis: {
    label: { en: 'Model file size', 'pt-br': 'Tamanho do arquivo do modelo' },
    scale: 'linear',
    min: 15,
    max: 60,
    unit: 'GB',
  },
  yAxis: {
    label: { en: 'Single-stream decode heuristic', 'pt-br': 'Heurística de decode em stream único' },
    scale: 'linear',
    min: 0,
    max: 80,
    unit: 'tok/s',
  },
} as const

const m3HeuristicPoints = HEURISTIC_SIZES_GB.map(
  (gb) => [gb, decodeHeuristic(M3_BANDWIDTH_GB_S, gb)] as const,
)
const m5HeuristicPoints = HEURISTIC_SIZES_GB.map(
  (gb) => [gb, decodeHeuristic(M5_BANDWIDTH_GB_S, gb)] as const,
)

/**
 * 11.6: matched 27 Nov two-Mac vs one-Mac curves and derived marks from
 * `ANEMLL_TP2` (Anemll/anemll-forge@1f600566, Tables 8–9 / CSV transcriptions).
 */
const formatInt = (value: number, sep: ',' | '.'): string =>
  Math.round(value).toString().replace(/\B(?=(\d{3})+(?!\d))/gu, sep)

const formatDec = (value: number, digits: number, decimal: '.' | ','): string =>
  value.toFixed(digits).replace('.', decimal)

const prefillRow = (rungK: number) => {
  const row = ANEMLL_TP2.prefillMatched27Nov.find((item) => item.rungK === rungK)
  if (!row) throw new Error(`Missing prefillMatched27Nov row for ${rungK}K`)
  return row
}

const decodeRow = (rungK: number) => {
  const row = ANEMLL_TP2.decodeThinkingOff27Nov.find((item) => item.rungK === rungK)
  if (!row) throw new Error(`Missing decodeThinkingOff27Nov row for ${rungK}K`)
  return row
}

const tp2Prefill8 = prefillRow(8)
const tp2Prefill96 = prefillRow(96)
const tp2Decode8 = decodeRow(8)
const tp2Decode64 = decodeRow(64)
const tp2Decode96 = decodeRow(96)

const tp2PrefillOneMacPoints = ANEMLL_TP2.prefillMatched27Nov.map(
  (row) => [row.rungK, row.oneMacTokS] as const,
)
const tp2PrefillTwoMacPoints = ANEMLL_TP2.prefillMatched27Nov.map(
  (row) => [row.rungK, row.twoMacTokS] as const,
)
const tp2DecodeOneMacPoints = ANEMLL_TP2.decodeThinkingOff27Nov.map(
  (row) => [row.rungK, row.oneMacTokS] as const,
)
const tp2DecodeTwoMacPoints = ANEMLL_TP2.decodeThinkingOff27Nov.map(
  (row) => [row.rungK, row.twoMacTokS] as const,
)

const tp2PrefillMinSpeedup = Math.min(...ANEMLL_TP2.prefillMatched27Nov.map((row) => row.speedup))
const tp2PrefillMaxSpeedup = Math.max(...ANEMLL_TP2.prefillMatched27Nov.map((row) => row.speedup))
const tp2PrefillDropPct = Math.round((1 - tp2Prefill96.twoMacTokS / tp2Prefill8.twoMacTokS) * 100)
const tp2Decode2to64 = ANEMLL_TP2.decodeThinkingOff27Nov.filter((row) => row.rungK <= 64)
const tp2Decode2to64OneMin = Math.min(...tp2Decode2to64.map((row) => row.oneMacTokS))
const tp2Decode2to64OneMax = Math.max(...tp2Decode2to64.map((row) => row.oneMacTokS))
const tp2Decode2to64TwoMin = Math.min(...tp2Decode2to64.map((row) => row.twoMacTokS))
const tp2Decode2to64TwoMax = Math.max(...tp2Decode2to64.map((row) => row.twoMacTokS))
const tp2Decode2to64MinSpeedup = Math.min(...tp2Decode2to64.map((row) => row.weightedSpeedup))
const tp2Decode2to64MaxSpeedup = Math.max(...tp2Decode2to64.map((row) => row.weightedSpeedup))

const omlxQwen36Dflash = OMLX_BENCHMARKS.m5UltraDecode[0]
const omlxQwen36Mtp = OMLX_BENCHMARKS.m5UltraDecode[1]
const omlxQwen38Mtp = OMLX_BENCHMARKS.m5UltraDecode[2]
const omlxDeepSeekRewrite = OMLX_BENCHMARKS.m5UltraDecode[3]
const omlxGlm4Req = OMLX_BENCHMARKS.m5UltraDecode[4]
const omlxKv = OMLX_BENCHMARKS.inkling2KvAffine8M5Pro64Gb
const omlxMps = OMLX_BENCHMARKS.transformersMpsM3Ultra

export const TRACK_11_FIGURES = {
  /**
   * 11.1 contrasts M3 Ultra (800 GB/s) with M5 Ultra (1,200 GB/s) on the
   * bandwidth ÷ file-size planning heuristic. Neither memory capacity nor peak
   * compute appears on either axis, showing why extra compute helps prefill
   * rather than single-stream decode.
   */
  't11-ultra-decode-heuristic': {
    lesson: '11.1-mac-studio-ultra-as-an-inference-machine',
    derivedFrom: '9-hardware-and-infrastructure/9.6-apple-silicon-unified-memory',
    title: {
      en: 'Vendor bandwidth sets the single-stream decode curve',
      'pt-br': 'A bandwidth do fabricante define a curva de decode em stream único',
    },
    caption: {
      en: 'Planning heuristic (vendor bandwidth divided by model file size, not a measurement). Capacity decides what fits and compute speeds up prefill; neither lifts this single-stream decode curve.',
      'pt-br': 'Heurística de planejamento (bandwidth do fabricante dividida pelo tamanho do arquivo, não uma medição). A capacidade decide o que cabe e o compute acelera o prefill; nenhum dos dois ergue esta curva de decode em stream único.',
    },
    steps: [
      {
        label: { en: 'M3 Ultra (800 GB/s)', 'pt-br': 'M3 Ultra (800 GB/s)' },
        caption: {
          en: 'At the 800 GB/s figure used in lesson 9.6, the pinned 17.1 GB Q4_K_M file lands near 46.8 tokens per second. Smaller files stream faster; larger tiers of memory (96 to 512 GB) do not move the curve.',
          'pt-br': 'Com os 800 GB/s usados na aula 9.6, o arquivo Q4_K_M fixado de 17,1 GB fica perto de 46,8 tokens por segundo. Arquivos menores passam mais rápido; níveis maiores de memória (96 a 512 GB) não movem a curva.',
        },
        body: {
          kind: 'plot',
          ...decodeHeuristicAxes,
          series: [
            {
              label: { en: 'M3 Ultra at 800 GB/s', 'pt-br': 'M3 Ultra a 800 GB/s' },
              pigment: 'accent',
              points: m3HeuristicPoints,
              marks: [
                {
                  at: [Q4_ARTIFACT_GB, decodeHeuristic(M3_BANDWIDTH_GB_S, Q4_ARTIFACT_GB)],
                  label: { en: 'Q4_K_M 17.1 GB (~46.8 tok/s)', 'pt-br': 'Q4_K_M 17,1 GB (~46,8 tok/s)' },
                },
              ],
            },
          ],
        },
      },
      {
        label: { en: 'M5 Ultra (1,200 GB/s)', 'pt-br': 'M5 Ultra (1.200 GB/s)' },
        caption: {
          en: 'Raising vendor bandwidth by 1.5× to 1.2 TB/s lifts every point by 1.5×: ~70.2 tok/s for the 17.1 GB Q4_K_M file and ~22.2 tok/s for the 54 GB bf16 checkpoint. Apple’s up-to-4.3× peak compute jump helps long-prompt prefill, not this curve.',
          'pt-br': 'Elevar a bandwidth do fabricante em 1,5× para 1,2 TB/s ergue cada ponto em 1,5×: ~70,2 tok/s para o Q4_K_M de 17,1 GB e ~22,2 tok/s para o checkpoint bf16 de 54 GB. O salto de até 4,3× em compute de pico da Apple ajuda o prefill de prompts longos, não esta curva.',
        },
        body: {
          kind: 'plot',
          ...decodeHeuristicAxes,
          series: [
            {
              label: { en: 'M3 Ultra at 800 GB/s', 'pt-br': 'M3 Ultra a 800 GB/s' },
              pigment: 'muted',
              points: m3HeuristicPoints,
            },
            {
              label: { en: 'M5 Ultra at 1,200 GB/s', 'pt-br': 'M5 Ultra a 1.200 GB/s' },
              pigment: 'accent',
              points: m5HeuristicPoints,
              marks: [
                {
                  at: [Q4_ARTIFACT_GB, decodeHeuristic(M5_BANDWIDTH_GB_S, Q4_ARTIFACT_GB)],
                  label: { en: 'Q4_K_M 17.1 GB (~70.2 tok/s)', 'pt-br': 'Q4_K_M 17,1 GB (~70,2 tok/s)' },
                },
                {
                  at: [BF16_CHECKPOINT_GB, decodeHeuristic(M5_BANDWIDTH_GB_S, BF16_CHECKPOINT_GB)],
                  label: { en: 'bf16 54 GB (~22.2 tok/s)', 'pt-br': 'bf16 54 GB (~22,2 tok/s)' },
                },
              ],
            },
          ],
        },
      },
    ],
  },

  /**
   * 11.2 explains lazy graph recording, blocking mx.eval, overlapped
   * mx.async_eval (used by mlx-lm's generate_step), and why a naive stopwatch
   * or peak-memory check before eval reads garbage.
   */
  't11-mlx-lazy-overlap': {
    lesson: '11.2-mlx-in-depth-lazy-graphs-compile-streams',
    title: {
      en: 'Recording, blocking, and overlapping an MLX graph',
      'pt-br': 'Registrar, bloquear e sobrepor um grafo no MLX',
    },
    caption: {
      en: 'MLX appends operations to a lazy graph and computes nothing until triggered. The trigger you pick decides both GPU utilization and whether a timing or peak-memory reading is real.',
      'pt-br': 'O MLX acrescenta operações a um grafo lazy e não calcula nada até receber um gatilho. O gatilho escolhido decide tanto o uso da GPU quanto se uma leitura de tempo ou pico de memória é real.',
    },
    steps: [
      {
        label: { en: 'Record only (timing bug)', 'pt-br': 'Só registrar (erro de medição)' },
        caption: {
          en: 'Writing y = a @ a only records a graph node. Stopping a timer or checking peak memory before mx.eval measures graph recording and sees 0 MB allocated for the product.',
          'pt-br': 'Escrever y = a @ a apenas registra um nó no grafo. Parar um cronômetro ou checar o pico de memória antes do mx.eval mede a montagem do grafo e vê 0 MB alocado para o produto.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Python line', 'pt-br': 'Linha em Python' }, detail: { en: 'y = a @ a', 'pt-br': 'y = a @ a' }, pigment: 'muted' },
            { label: { en: 'Graph node added', 'pt-br': 'Nó adicionado ao grafo' }, detail: { en: 'operation recorded, not run', 'pt-br': 'operação registrada, não executada' }, pigment: 'accent' },
            { label: { en: 'Early timer & peak', 'pt-br': 'Timer e pico precoces' }, detail: { en: 'tiny ms, 0 MB peak — wrong', 'pt-br': 'poucos ms, pico 0 MB — errado' }, pigment: 'danger' },
            { label: { en: 'GPU queue', 'pt-br': 'Fila da GPU' }, detail: { en: 'still idle until eval', 'pt-br': 'parada até o eval' }, pigment: 'muted' },
          ],
        },
      },
      {
        label: { en: 'Blocking mx.eval', 'pt-br': 'mx.eval bloqueante' },
        caption: {
          en: 'Calling mx.eval launches the GPU work and pauses Python until it finishes. Timings and peak memory are now real, but the CPU waits idle before starting the next step.',
          'pt-br': 'Chamar mx.eval dispara o trabalho na GPU e pausa o Python até terminar. O tempo e o pico de memória agora são reais, mas a CPU fica parada antes de começar o próximo passo.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Build step n', 'pt-br': 'Monta passo n' }, detail: { en: 'CPU records graph nodes', 'pt-br': 'CPU registra os nós do grafo' }, pigment: 'accent' },
            { label: { en: 'mx.eval(y)', 'pt-br': 'mx.eval(y)' }, detail: { en: 'submits work and blocks CPU', 'pt-br': 'envia o trabalho e bloqueia a CPU' }, pigment: 'caution' },
            { label: { en: 'GPU runs step n', 'pt-br': 'GPU roda passo n' }, detail: { en: 'real timing and peak memory', 'pt-br': 'tempo e pico de memória reais' }, pigment: 'accent' },
            { label: { en: 'Build step n+1', 'pt-br': 'Monta passo n+1' }, detail: { en: 'starts only after GPU ends', 'pt-br': 'só começa depois que a GPU termina' }, pigment: 'muted' },
          ],
        },
      },
      {
        label: { en: 'Overlapped mx.async_eval', 'pt-br': 'mx.async_eval sobreposto' },
        caption: {
          en: 'In mlx-lm’s generate_step, the CPU builds step n+1 from the still-uncomputed token node, calls mx.async_eval to queue it immediately, and only then calls .item() on step n. CPU and GPU run side by side.',
          'pt-br': 'No generate_step do mlx-lm, a CPU monta o passo n+1 a partir do nó de token ainda não calculado, chama mx.async_eval para enfileirá-lo na hora e só então chama .item() no passo n. CPU e GPU trabalham juntas.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Build step n+1', 'pt-br': 'Monta passo n+1' }, detail: { en: 'chains onto uncomputed token n', 'pt-br': 'encadeia no token n ainda pendente' }, pigment: 'accent' },
            { label: { en: 'mx.async_eval', 'pt-br': 'mx.async_eval' }, detail: { en: 'returns at once; GPU runs n', 'pt-br': 'retorna na hora; GPU roda n' }, pigment: 'success' },
            { label: { en: '.item() on step n', 'pt-br': '.item() no passo n' }, detail: { en: 'reads previous token’s value', 'pt-br': 'lê o valor do token anterior' }, pigment: 'caution' },
            { label: { en: 'CPU + GPU overlap', 'pt-br': 'Sobreposição CPU + GPU' }, detail: { en: 'next graph ready without stalling', 'pt-br': 'próximo grafo pronto sem travar' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 11.3 replaces the five-item numbered stage list in the intro and illustrates
   * the silent 4-bit re-quantization trap at the mlx_lm.fuse join.
   */
  't11-mlx-lm-pipeline': {
    lesson: '11.3-mlx-lm-in-practice',
    title: {
      en: 'The mlx-lm path and the 4-bit fuse join',
      'pt-br': 'O caminho do mlx-lm e a junção do fuse em 4 bits',
    },
    caption: {
      en: 'Five commands take a 16-bit checkpoint to a tuned, cached model in mlx-lm 0.32.0. Step through to see how fusing directly into 4 bits can round away a small LoRA adapter.',
      'pt-br': 'Cinco comandos levam um checkpoint de 16 bits a um modelo ajustado e em cache no mlx-lm 0.32.0. Avance os passos para ver como o fuse direto em 4 bits pode arredondar e apagar um adapter LoRA pequeno.',
    },
    steps: [
      {
        label: { en: 'Five-stage path', 'pt-br': 'Caminho em cinco etapas' },
        caption: {
          en: 'Convert shrinks weights and prints effective bits per weight; check measures perplexity on held-out text; tune trains a LoRA adapter; fuse merges it into weights; cache saves repeated prompt prefill.',
          'pt-br': 'Converter encolhe os pesos e informa os bits efetivos por peso; conferir mede perplexidade em texto separado; ajustar treina um adapter LoRA; fazer o fuse incorpora o adapter aos pesos; guardar em cache salva o prefill de prompts repetidos.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Convert', 'pt-br': 'Converter' }, detail: { en: 'mlx_lm.convert · read bpw', 'pt-br': 'mlx_lm.convert · ler bpw' }, pigment: 'accent' },
            { label: { en: 'Check', 'pt-br': 'Conferir' }, detail: { en: 'mlx_lm.perplexity · held-out text', 'pt-br': 'mlx_lm.perplexity · texto separado' }, pigment: 'accent' },
            { label: { en: 'Tune', 'pt-br': 'Ajustar' }, detail: { en: 'mlx_lm.lora · QLoRA if 4-bit', 'pt-br': 'mlx_lm.lora · QLoRA se em 4 bits' }, pigment: 'accent' },
            { label: { en: 'Fuse', 'pt-br': 'Fazer o fuse' }, detail: { en: 'mlx_lm.fuse · watch 4-bit rounding', 'pt-br': 'mlx_lm.fuse · atenção ao 4 bits' }, pigment: 'caution' },
            { label: { en: 'Cache', 'pt-br': 'Guardar em cache' }, detail: { en: 'mlx_lm.cache_prompt · shared prefix', 'pt-br': 'mlx_lm.cache_prompt · prefixo comum' }, pigment: 'success' },
          ],
        },
      },
      {
        label: { en: '4-bit fuse (adapter erased)', 'pt-br': 'Fuse em 4 bits (adapter apagado)' },
        caption: {
          en: 'Without --dequantize, tuner/lora.py expands each 4-bit layer, adds the adapter delta, and quantizes back to 4 bits. In the 30-step toy run, logits drifted ~23 from base + adapter and the top token reverted to the base model.',
          'pt-br': 'Sem --dequantize, o tuner/lora.py expande cada camada de 4 bits, soma o delta do adapter e quantiza de volta para 4 bits. Na execução de brinquedo de 30 passos, os logits ficaram a ~23 da base + adapter e o token principal voltou ao do modelo base.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '4-bit base', 'pt-br': 'Base em 4 bits' }, detail: { en: 'quantized layer weights', 'pt-br': 'pesos quantizados da camada' }, pigment: 'muted' },
            { label: { en: 'Dequantize', 'pt-br': 'Desquantizar' }, detail: { en: 'expand back to 16-bit', 'pt-br': 'expandir de volta para 16 bits' }, pigment: 'accent' },
            { label: { en: 'Add LoRA delta', 'pt-br': 'Somar delta LoRA' }, detail: { en: 'small update from tuning', 'pt-br': 'pequena mudança do ajuste' }, pigment: 'accent' },
            { label: { en: 'Re-quantize to 4-bit', 'pt-br': 'Requantizar para 4 bits' }, detail: { en: 'gap ~23; base top token returns', 'pt-br': 'distância ~23; volta ao token base' }, pigment: 'danger' },
          ],
        },
      },
      {
        label: { en: 'Keep the adapter intact', 'pt-br': 'Manter o adapter intacto' },
        caption: {
          en: 'Compare last-position logits against base + adapter. Either pass --dequantize for a 16-bit fuse (gap 0.25 in the toy run, adapter top token kept) or skip fusing and load the adapter with --adapter-path.',
          'pt-br': 'Compare os logits da última posição com a base + adapter. Passe --dequantize para um fuse em 16 bits (distância 0,25 na execução de brinquedo, token do adapter mantido) ou pule o fuse e carregue o adapter com --adapter-path.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Base + adapter', 'pt-br': 'Modelo base + adapter' }, detail: { en: 'reference logits to match', 'pt-br': 'logits de referência para conferir' }, pigment: 'muted' },
            { label: { en: 'Option A: --dequantize', 'pt-br': 'Opção A: --dequantize' }, detail: { en: '16-bit fuse; gap 0.25, token kept', 'pt-br': 'fuse 16 bits; distância 0,25, mantido' }, pigment: 'success' },
            { label: { en: 'Option B: --adapter-path', 'pt-br': 'Opção B: --adapter-path' }, detail: { en: 'keep 4-bit base and adapter apart', 'pt-br': 'manter base 4 bits e adapter separados' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 11.4 contrasts stopping the TTFT clock on the first byte (headers / SSE
   * keepalive comments) against stopping on the first chunk carrying text.
   */
  't11-sse-ttft-clock': {
    lesson: '11.4-serving-from-a-mac-mlx-lm-server-and-mlx-serve',
    title: {
      en: 'Where to stop the clock on a streamed reply',
      'pt-br': 'Onde parar o relógio numa resposta em streaming',
    },
    caption: {
      en: 'Compare two servers with one client clock. HTTP headers and SSE keep-alive lines arrive before any token exists, so only the first chunk with text ends time to first token.',
      'pt-br': 'Compare dois servidores com um só relógio no cliente. Headers HTTP e linhas SSE de keep-alive chegam antes de existir qualquer token; só o primeiro chunk com texto encerra o tempo até o primeiro token.',
    },
    steps: [
      {
        label: { en: 'First byte (wrong clock)', 'pt-br': 'Primeiro byte (relógio errado)' },
        caption: {
          en: 'mlx_lm.server writes SSE comments such as ": keepalive 10/11" while processing the prompt, and headers arrive even earlier. Stopping at first_byte hides prefill time.',
          'pt-br': 'O mlx_lm.server escreve comentários SSE como ": keepalive 10/11" enquanto processa o prompt, e os headers chegam ainda antes. Parar em first_byte esconde o tempo de prefill.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Send request', 'pt-br': 'Enviar pedido' }, detail: { en: 'start client timer at t0', 'pt-br': 'inicia relógio do cliente em t0' }, pigment: 'muted' },
            { label: { en: 'Headers & : keepalive', 'pt-br': 'Headers e : keepalive' }, detail: { en: 'first_byte — stops during prefill', 'pt-br': 'first_byte — para durante o prefill' }, pigment: 'danger' },
            { label: { en: 'First text chunk', 'pt-br': 'Primeiro chunk de texto' }, detail: { en: 'first token actually arrives here', 'pt-br': 'o primeiro token chega só aqui' }, pigment: 'muted' },
            { label: { en: 'Remaining chunks', 'pt-br': 'Chunks seguintes' }, detail: { en: 'rest of the streamed reply', 'pt-br': 'restante da resposta em streaming' }, pigment: 'muted' },
            { label: { en: 'Usage & [DONE]', 'pt-br': 'Usage e [DONE]' }, detail: { en: 'token counts and cached_tokens', 'pt-br': 'contagens de tokens e cached_tokens' }, pigment: 'muted' },
          ],
        },
      },
      {
        label: { en: 'First text chunk (honest clock)', 'pt-br': 'Primeiro chunk de texto (relógio honesto)' },
        caption: {
          en: 'Ignore headers and keep-alive comments, stop TTFT at the first non-empty delta.content, compute approximate decode rate over the remaining tokens, and record cached_tokens to separate cold and warm runs.',
          'pt-br': 'Ignore headers e comentários de keep-alive, pare o TTFT no primeiro delta.content não vazio, calcule a taxa aproximada de decode nos tokens restantes e registre cached_tokens para separar execuções frias de quentes.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Send request', 'pt-br': 'Enviar pedido' }, detail: { en: 'start client timer at t0', 'pt-br': 'inicia relógio do cliente em t0' }, pigment: 'muted' },
            { label: { en: 'Headers & : keepalive', 'pt-br': 'Headers e : keepalive' }, detail: { en: 'skipped by the timer', 'pt-br': 'ignorados pelo cronômetro' }, pigment: 'muted' },
            { label: { en: 'First text chunk', 'pt-br': 'Primeiro chunk de texto' }, detail: { en: 'TTFT stops here (first_text)', 'pt-br': 'o TTFT para aqui (first_text)' }, pigment: 'accent' },
            { label: { en: 'Remaining chunks', 'pt-br': 'Chunks seguintes' }, detail: { en: 'decode ≈ (n − 1) / (last − first)', 'pt-br': 'decode ≈ (n − 1) / (último − primeiro)' }, pigment: 'success' },
            { label: { en: 'Usage & [DONE]', 'pt-br': 'Usage e [DONE]' }, detail: { en: 'check cached_tokens: cold vs warm', 'pt-br': 'conferir cached_tokens: frio vs quente' }, pigment: 'caution' },
          ],
        },
      },
    ],
  },

  /**
   * 11.4 (oMLX v0.8.5): shows the three systems upgrades introduced in
   * v0.8.5rc1 and shipped in stable v0.8.5 — the day-0 Transformers engine on
   * PyTorch 2.15 MPS sharing the hot/SSD prefix cache, M5 Ultra MLX decode
   * gains, and in-place 8-bit affine8 KV cache on 64 GB M5 Pro.
   */
  't11-omlx-dual-engine': {
    lesson: '11.4-serving-from-a-mac-mlx-lm-server-and-mlx-serve',
    title: {
      en: 'Inside oMLX v0.8.5: day-0 PyTorch MPS, M5 Ultra decode, and 8-bit KV',
      'pt-br': 'Por dentro do oMLX v0.8.5: PyTorch MPS no dia 0, decode no M5 Ultra e KV em 8 bits',
    },
    caption: {
      en: 'Vendor measurements from jundot/omlx v0.8.5 (debuted in v0.8.5rc1) across three distinct machines and regimes — keep the M3 Ultra BF16 MPS comparison, M5 Ultra MLX speedups, and 64 GB M5 Pro KV-cache memory drop separate.',
      'pt-br': 'Medições do projeto jundot/omlx v0.8.5 (estreadas na v0.8.5rc1) em três máquinas e regimes distintos — mantenha separados a comparação BF16 no M3 Ultra em MPS, os ganhos MLX no M5 Ultra e a queda de memória de KV no M5 Pro de 64 GB.',
    },
    steps: [
      {
        label: { en: 'Day-0 Transformers on PyTorch 2.15 MPS', 'pt-br': 'Transformers no dia 0 em PyTorch 2.15 MPS' },
        caption: {
          en: `Before an MLX port exists, oMLX runs official Hugging Face release weights (usually BF16, no conversion) on PyTorch 2.15.0 MPS inside the same server — reusing chat, image, embeddings, rerank, and the hot + SSD prefix cache via a load-time bit-for-bit canary (PR #5844, M3 Ultra 512 GB, batch 1, 8K prompt).`,
          'pt-br': `Antes de existir um port para MLX, o oMLX roda os pesos oficiais do Hugging Face (geralmente BF16, sem conversão) em PyTorch 2.15.0 MPS dentro do mesmo servidor — reaproveitando chat, imagem, embeddings, rerank e o cache de prefixo em RAM + SSD com canário bit a bit na carga (PR #5844, M3 Ultra 512 GB, batch 1, prompt 8K).`,
        },
        body: {
          kind: 'trace',
          subgoal: {
            en: 'Day-0 fallback path inside the same Apple Silicon server',
            'pt-br': 'Caminho de dia 0 dentro do mesmo servidor Apple Silicon',
          },
          rows: [
            {
              lane: { en: 'Checkpoint input', 'pt-br': 'Entrada do checkpoint' },
              role: 'input',
              value: { en: 'Official HF release weights (BF16)', 'pt-br': 'Pesos oficiais do HF (BF16)' },
              note: { en: 'no MLX conversion needed; Settings > Integrations > Transformers', 'pt-br': 'sem conversão MLX; Settings > Integrations > Transformers' },
              pigment: 'muted',
            },
            {
              lane: { en: 'Runtime & kernels', 'pt-br': 'Runtime e kernels' },
              role: 'process',
              value: { en: 'Transformers 5.25 on PyTorch 2.15.0 MPS', 'pt-br': 'Transformers 5.25 em PyTorch 2.15.0 MPS' },
              note: { en: 'Metal grouped_mm, FP8 scaled_mm, faster dense linear & softmax', 'pt-br': 'grouped_mm Metal, FP8 scaled_mm, linear denso e softmax mais rápidos' },
              pigment: 'accent',
              changed: true,
            },
            {
              lane: { en: 'Prefix cache adapter', 'pt-br': 'Adaptador de cache de prefixo' },
              role: 'state',
              value: { en: 'Hot RAM + cold SSD cache · bit-for-bit canary', 'pt-br': 'Cache RAM quente + SSD frio · canário bit a bit' },
              note: { en: 'serves chat, image input, embeddings & rerank alongside MLX', 'pt-br': 'atende chat, imagem, embeddings e rerank ao lado do MLX' },
              pigment: 'caution',
            },
            {
              lane: { en: 'Qwen3-4B / Qwen3.5-4B (M3 Ultra)', 'pt-br': 'Qwen3-4B / Qwen3.5-4B no M3 Ultra' },
              role: 'output',
              value: {
                en: `${formatDec(omlxMps.qwen34bOmlxTransformersDecodeTokS, 1, '.')} / ${formatDec(omlxMps.qwen354bOmlxTransformersDecodeTokS, 1, '.')} tok/s vs ${formatDec(omlxMps.qwen34bMlxDecodeTokS, 1, '.')} / ${formatDec(omlxMps.qwen354bMlxDecodeTokS, 1, '.')} MLX`,
                'pt-br': `${formatDec(omlxMps.qwen34bOmlxTransformersDecodeTokS, 1, ',')} / ${formatDec(omlxMps.qwen354bOmlxTransformersDecodeTokS, 1, ',')} tok/s vs ${formatDec(omlxMps.qwen34bMlxDecodeTokS, 1, ',')} / ${formatDec(omlxMps.qwen354bMlxDecodeTokS, 1, ',')} MLX`,
              },
              note: { en: 'batch 1 (~0.58–0.63× MLX, 0.92–0.94× generate); no structured outputs', 'pt-br': 'batch 1 (~0,58–0,63× MLX, 0,92–0,94× generate); sem saídas estruturadas' },
              pigment: 'success',
              meter: 60,
            },
          ],
        },
      },
      {
        label: { en: 'M5 Ultra MLX decode gains', 'pt-br': 'Ganhos de decode MLX no M5 Ultra' },
        caption: {
          en: `Distinct workloads speed up on M5 Ultra MLX: a fused sampler and fewer M5 verification passes accelerate Qwen3.6 and Qwen3.8-27B (temp 1.0, top_p 0.95, top_k 20, 1,024 tokens, mean of 2 runs); ContextCopy with a wider verification window lifts greedy DeepSeek V4.1 file rewrites (#5779); and GLM-5.3-Flash improves across 4 concurrent requests with MTP enabled (temp 1.0).`,
          'pt-br': `Cargas distintas aceleram no MLX em M5 Ultra: um sampler fundido e menos passagens de verificação no M5 aceleram Qwen3.6 e Qwen3.8-27B (temp 1,0, top_p 0,95, top_k 20, 1.024 tokens, média de 2 execuções); ContextCopy com janela de verificação mais larga acelera reescritas greedy no DeepSeek V4.1 (#5779); e GLM-5.3-Flash acelera com 4 pedidos simultâneos com MTP ligado (temp 1,0).`,
        },
        body: {
          kind: 'trace',
          subgoal: {
            en: 'M5 Ultra MLX speculative decode: before vs v0.8.5',
            'pt-br': 'Decode especulativo MLX no M5 Ultra: antes vs v0.8.5',
          },
          rows: [
            {
              lane: { en: 'Qwen3.6-35B-A3B oQ4 + DFlash (coding)', 'pt-br': 'Qwen3.6-35B-A3B oQ4 + DFlash (código)' },
              role: 'output',
              value: {
                en: `${formatDec(omlxQwen36Dflash.beforeTokS, 1, '.')} → ${formatDec(omlxQwen36Dflash.afterTokS, 1, '.')} tok/s (+${omlxQwen36Dflash.deltaPct}%)`,
                'pt-br': `${formatDec(omlxQwen36Dflash.beforeTokS, 1, ',')} → ${formatDec(omlxQwen36Dflash.afterTokS, 1, ',')} tok/s (+${omlxQwen36Dflash.deltaPct}%)`,
              },
              note: { en: 'fused sampler + fewer M5 verify passes · temp 1.0', 'pt-br': 'sampler fundido + menos verificações no M5 · temp 1,0' },
              pigment: 'success',
              changed: true,
              meter: Math.round((omlxQwen36Dflash.afterTokS / omlxQwen36Mtp.afterTokS) * 100),
            },
            {
              lane: { en: 'Qwen3.6-35B-A3B oQ4 + MTP (coding)', 'pt-br': 'Qwen3.6-35B-A3B oQ4 + MTP (código)' },
              role: 'output',
              value: {
                en: `${formatDec(omlxQwen36Mtp.beforeTokS, 1, '.')} → ${formatDec(omlxQwen36Mtp.afterTokS, 1, '.')} tok/s (+${omlxQwen36Mtp.deltaPct}%)`,
                'pt-br': `${formatDec(omlxQwen36Mtp.beforeTokS, 1, ',')} → ${formatDec(omlxQwen36Mtp.afterTokS, 1, ',')} tok/s (+${omlxQwen36Mtp.deltaPct}%)`,
              },
              note: { en: 'fused sampler + fewer M5 verify passes · temp 1.0', 'pt-br': 'sampler fundido + menos verificações no M5 · temp 1,0' },
              pigment: 'success',
              changed: true,
              meter: 100,
            },
            {
              lane: { en: 'Qwen3.8-27B oQ4e + MTP (coding)', 'pt-br': 'Qwen3.8-27B oQ4e + MTP (código)' },
              role: 'output',
              value: {
                en: `${formatDec(omlxQwen38Mtp.beforeTokS, 1, '.')} → ${formatDec(omlxQwen38Mtp.afterTokS, 1, '.')} tok/s (+${omlxQwen38Mtp.deltaPct}%)`,
                'pt-br': `${formatDec(omlxQwen38Mtp.beforeTokS, 1, ',')} → ${formatDec(omlxQwen38Mtp.afterTokS, 1, ',')} tok/s (+${omlxQwen38Mtp.deltaPct}%)`,
              },
              note: { en: 'course model family · fused sampler, temp 1.0', 'pt-br': 'família do curso · sampler fundido, temp 1,0' },
              pigment: 'accent',
              changed: true,
              meter: Math.round((omlxQwen38Mtp.afterTokS / omlxQwen36Mtp.afterTokS) * 100),
            },
            {
              lane: { en: 'DeepSeek V4.1 Flash oQ2e (file rewrite)', 'pt-br': 'DeepSeek V4.1 Flash oQ2e (reescrita)' },
              role: 'output',
              value: {
                en: `${formatDec(omlxDeepSeekRewrite.beforeTokS, 1, '.')} → ${formatDec(omlxDeepSeekRewrite.afterTokS, 1, '.')} tok/s (+${omlxDeepSeekRewrite.deltaPct}%)`,
                'pt-br': `${formatDec(omlxDeepSeekRewrite.beforeTokS, 1, ',')} → ${formatDec(omlxDeepSeekRewrite.afterTokS, 1, ',')} tok/s (+${omlxDeepSeekRewrite.deltaPct}%)`,
              },
              note: { en: '376-line file · ContextCopy + wider verify window, greedy', 'pt-br': 'arquivo de 376 linhas · ContextCopy + janela de verificação maior, greedy' },
              pigment: 'success',
              changed: true,
              meter: Math.round((omlxDeepSeekRewrite.afterTokS / omlxQwen36Mtp.afterTokS) * 100),
            },
            {
              lane: { en: 'GLM-5.3-Flash oQ5e (4 concurrent)', 'pt-br': 'GLM-5.3-Flash oQ5e (4 simultâneos)' },
              role: 'output',
              value: {
                en: `${formatDec(omlxGlm4Req.beforeTokS, 2, '.')} → ${formatDec(omlxGlm4Req.afterTokS, 2, '.')} tok/s (+${omlxGlm4Req.deltaPct}%)`,
                'pt-br': `${formatDec(omlxGlm4Req.beforeTokS, 2, ',')} → ${formatDec(omlxGlm4Req.afterTokS, 2, ',')} tok/s (+${omlxGlm4Req.deltaPct}%)`,
              },
              note: { en: '4 requests at once · MTP, temp 1.0', 'pt-br': '4 pedidos simultâneos · MTP, temp 1,0' },
              pigment: 'success',
              changed: true,
              meter: Math.round((omlxGlm4Req.afterTokS / omlxQwen36Mtp.afterTokS) * 100),
            },
          ],
        },
      },
      {
        label: { en: '8-bit affine8 KV on 64 GB M5 Pro', 'pt-br': 'KV affine8 de 8 bits no M5 Pro 64 GB' },
        caption: {
          en: `Unlike mlx_lm.server 0.32.0 (where --kv-bits drops to batch 1), oMLX stores Inkling-2-Mini-oQ4e-mtp's KV cache as 8-bit integers with one float32 scale per token-head vector and runs decode and batched MTP verify directly over those codes. In PR #5755's 64 GB M5 Pro benchmark, four concurrent ~245K sessions drop from ${formatDec(omlxKv.beforePeakGb, 1, '.')} GB (${omlxKv.beforeFailedRequests} aborts at 59.2 GB against the 59.0 GB hard watermark) to ${formatDec(omlxKv.afterPeakGb, 1, '.')} GB (−${omlxKv.reductionPct}%, ${omlxKv.afterFailedRequests} failures), at ~4% slower cold first-read.`,
          'pt-br': `Ao contrário do mlx_lm.server 0.32.0 (onde --kv-bits cai para batch 1), o oMLX guarda o KV cache do Inkling-2-Mini-oQ4e-mtp como inteiros de 8 bits com uma escala float32 por vetor de token e cabeça, rodando decode e verificação MTP em batch direto sobre os códigos. No ensaio do PR #5755 num M5 Pro de 64 GB, quatro sessões simultâneas de ~245K caem de ${formatDec(omlxKv.beforePeakGb, 1, ',')} GB (${omlxKv.beforeFailedRequests} abortos em 59,2 GB frente ao limite de 59,0 GB) para ${formatDec(omlxKv.afterPeakGb, 1, ',')} GB (−${omlxKv.reductionPct}%, ${omlxKv.afterFailedRequests} falhas), com primeira leitura fria ~4% mais lenta.`,
        },
        body: {
          kind: 'trace',
          subgoal: {
            en: 'Inkling-2-Mini-oQ4e-mtp · four ~245K sessions on 64 GB M5 Pro',
            'pt-br': 'Inkling-2-Mini-oQ4e-mtp · quatro sessões ~245K no M5 Pro 64 GB',
          },
          rows: [
            {
              lane: { en: 'Baseline BF16 KV cache', 'pt-br': 'Linha de base com KV em BF16' },
              role: 'state',
              value: {
                en: `${formatDec(omlxKv.beforePeakGb, 1, '.')} GB peak · ${omlxKv.beforeFailedRequests} requests aborted`,
                'pt-br': `pico de ${formatDec(omlxKv.beforePeakGb, 1, ',')} GB · ${omlxKv.beforeFailedRequests} pedidos abortados`,
              },
              note: { en: 'aborted at 59.2 GB (59.0 GB limit) · 3.63 tok/s combined', 'pt-br': 'abortado em 59,2 GB (limite 59,0 GB) · 3,63 tok/s combinados' },
              pigment: 'danger',
              meter: Math.round((omlxKv.beforePeakGb / 64) * 100),
            },
            {
              lane: { en: 'In-place affine8 kernel', 'pt-br': 'Kernel affine8 no lugar' },
              role: 'process',
              value: { en: '8-bit integer codes + 1 float32 scale per token-head vector', 'pt-br': 'inteiros de 8 bits + 1 escala float32 por vetor token-cabeça' },
              note: { en: 'decode and batched MTP verify read 8-bit codes without BF16 copies', 'pt-br': 'decode e verificação MTP em batch leem 8 bits sem cópias BF16' },
              pigment: 'accent',
              changed: true,
            },
            {
              lane: { en: 'v0.8.5 affine8 KV cache', 'pt-br': 'KV cache affine8 na v0.8.5' },
              role: 'verdict',
              value: {
                en: `${formatDec(omlxKv.afterPeakGb, 1, '.')} GB peak (−${omlxKv.reductionPct}%) · ${omlxKv.afterFailedRequests} failures`,
                'pt-br': `pico de ${formatDec(omlxKv.afterPeakGb, 1, ',')} GB (−${omlxKv.reductionPct}%) · ${omlxKv.afterFailedRequests} falhas`,
              },
              note: { en: 'all four ~245K sessions finish · 29.61 tok/s combined', 'pt-br': 'todas as quatro sessões ~245K terminam · 29,61 tok/s combinados' },
              pigment: 'success',
              changed: true,
              meter: Math.round((omlxKv.afterPeakGb / 64) * 100),
            },
            {
              lane: { en: 'Prefill tradeoff (#5755 run)', 'pt-br': 'Custo no prefill (ensaio #5755)' },
              role: 'output',
              value: { en: '~4% slower cold first read per document', 'pt-br': 'primeira leitura fria ~4% mais lenta por documento' },
              note: { en: 'prefill chunks dequantize 8-bit KV (281–301 s vs 269–289 s)', 'pt-br': 'blocos de prefill desquantizam KV de 8 bits (281–301 s vs 269–289 s)' },
              pigment: 'caution',
            },
          ],
        },
      },
    ],
  },

  /**
   * 11.5 contrasts 1,200 GB/s local memory against Thunderbolt 5's 80 Gb/s
   * (~10 GB/s) symmetric bidirectional ceiling (noting 120 Gb/s Bandwidth Boost
   * is asymmetric 120/40 Gb/s for displays), and shows why tensor-parallel
   * decode is latency-bound (128 waits per token) whereas long prefill is
   * bandwidth-bound (~5 GiB for 4,096 tokens).
   */
  't11-cluster-wire-bottleneck': {
    lesson: '11.5-clustering-macs-mlx-distributed',
    derivedFrom: '9-hardware-and-infrastructure/9.9-interconnects-and-clusters',
    title: {
      en: 'Local memory against the Thunderbolt 5 wire',
      'pt-br': 'Memória local contra o cabo Thunderbolt 5',
    },
    caption: {
      en: 'M5 Ultra local memory (1,200 GB/s) is ~120× faster than Thunderbolt 5’s symmetric 80 Gb/s (~10 GB/s) bidirectional ceiling. Weights stay inside each Mac and only activations cross, creating opposite bottlenecks in decode and prefill.',
      'pt-br': 'A memória local do M5 Ultra (1.200 GB/s) é ~120× mais rápida que o teto bidirecional simétrico de 80 Gb/s (~10 GB/s) do Thunderbolt 5. Os pesos ficam dentro de cada Mac e só as ativações atravessam, criando gargalos opostos no decode e no prefill.',
    },
    steps: [
      {
        label: { en: '~120× symmetric gap', 'pt-br': 'Diferença simétrica de ~120×' },
        caption: {
          en: 'Thunderbolt 5’s 120 Gb/s Bandwidth Boost is asymmetric (120 Gb/s one way, 40 Gb/s reverse — designed for displays), so the symmetric planning ceiling for bidirectional collectives is 80 Gb/s (~10 GB/s). Against 1,200 GB/s local memory, weights stay sharded on each Mac and only activations cross.',
          'pt-br': 'O Bandwidth Boost de 120 Gb/s do Thunderbolt 5 é assimétrico (120 Gb/s num sentido e 40 Gb/s no reverso — pensado para monitores), então o teto simétrico de planejamento para coletivos bidirecionais é de 80 Gb/s (~10 GB/s). Frente a 1.200 GB/s locais, os pesos ficam divididos em cada Mac e só ativações atravessam.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Mac A memory', 'pt-br': 'Memória do Mac A' }, detail: { en: '1,200 GB/s · weights stay local', 'pt-br': '1.200 GB/s · pesos ficam locais' }, pigment: 'success' },
            { label: { en: 'Thunderbolt 5 link', 'pt-br': 'Link Thunderbolt 5' }, detail: { en: '80 Gb/s (~10 GB/s) symmetric · activations only', 'pt-br': '80 Gb/s (~10 GB/s) simétricos · só ativações' }, pigment: 'danger' },
            { label: { en: 'Mac B memory', 'pt-br': 'Memória do Mac B' }, detail: { en: '1,200 GB/s · weights stay local', 'pt-br': '1.200 GB/s · pesos ficam locais' }, pigment: 'success' },
          ],
        },
      },
      {
        label: { en: 'Decode: latency-bound', 'pt-br': 'Decode: limitado por latência' },
        caption: {
          en: 'Lesson 9.9’s tensor-parallel model sends 128 all-reduces per token totaling 1.25 MiB — only ~0.13 ms of wire time at the 10 GB/s symmetric ceiling. Waiting on 128 sequential messages dominates, which is why JACCL RDMA is needed over TCP ring.',
          'pt-br': 'O modelo de tensor parallelism da aula 9.9 envia 128 all-reduces por token somando 1,25 MiB — só ~0,13 ms de transmissão no teto simétrico de 10 GB/s. Esperar 128 mensagens em sequência domina, por isso o JACCL com RDMA é necessário sobre o ring em TCP.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '1 decoded token', 'pt-br': '1 token decodificado' }, detail: { en: 'tensor-parallel step', 'pt-br': 'passo de tensor parallelism' }, pigment: 'muted' },
            { label: { en: '128 all-reduces', 'pt-br': '128 all-reduces' }, detail: { en: '128 waits in sequence', 'pt-br': '128 esperas em sequência' }, pigment: 'danger' },
            { label: { en: '1.25 MiB payload', 'pt-br': '1,25 MiB de dados' }, detail: { en: '~0.13 ms wire time at 10 GB/s', 'pt-br': '~0,13 ms no fio a 10 GB/s' }, pigment: 'muted' },
            { label: { en: 'Latency-bound', 'pt-br': 'Limitado por latência' }, detail: { en: 'needs JACCL RDMA full mesh', 'pt-br': 'exige JACCL RDMA em malha total' }, pigment: 'caution' },
          ],
        },
      },
      {
        label: { en: 'Long prefill: bandwidth-bound', 'pt-br': 'Prefill longo: limitado por bandwidth' },
        caption: {
          en: 'A 4,096-token prefill moves ~5 GiB of activations — roughly 0.54 s at the 10 GB/s symmetric ceiling, ignoring overhead and overlap. Clustering pays off when a model outgrows one Mac’s GPU-usable pool or on long-prefill jobs.',
          'pt-br': 'Um prefill de 4.096 tokens move ~5 GiB de ativações — cerca de 0,54 s no teto simétrico de 10 GB/s, sem overhead nem sobreposição. O cluster compensa quando o modelo não cabe no pool utilizável pela GPU de um Mac ou em prefills longos.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '4,096-token prompt', 'pt-br': 'Prompt de 4.096 tokens' }, detail: { en: 'bulk prefill pass', 'pt-br': 'passada em bloco do prefill' }, pigment: 'muted' },
            { label: { en: '~5 GiB activations', 'pt-br': '~5 GiB de ativações' }, detail: { en: 'transferred over the link', 'pt-br': 'transferidos pelo link' }, pigment: 'accent' },
            { label: { en: '~0.54 s at 10 GB/s', 'pt-br': '~0,54 s a 10 GB/s' }, detail: { en: 'symmetric planning heuristic (no overlap)', 'pt-br': 'heurística simétrica (sem sobreposição)' }, pigment: 'caution' },
            { label: { en: 'Bandwidth-bound', 'pt-br': 'Limitado por bandwidth' }, detail: { en: 'pays off on fit or long prefill', 'pt-br': 'compensa em capacidade ou prefill' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 11.6: ANEMLL Forge two-Mac TP2 process isolation, 4-stage prefill pipeline,
   * and decode verify with overlapped GPU work behind ANE vocabulary scoring.
   */
  't11-tp2-hybrid-pipeline': {
    lesson: '11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid',
    derivedFrom: '9-hardware-and-infrastructure/9.9-interconnects-and-clusters',
    title: {
      en: 'Two-Mac TP2: process isolation, prefill pipeline, and decode overlap',
      'pt-br': 'TP2 em dois Macs: isolamento de processo, pipeline de prefill e sobreposição no decode',
    },
    caption: {
      en: 'Every layer of Forge C1 Qwen3.8-27B splits across two Apple M6 Mac minis (170 GB/s each). Step through the three mechanisms that keep both chips busy without letting sockets or exchanges stall the compute units.',
      'pt-br': 'Cada camada do Qwen3.8-27B Forge C1 é dividida entre dois Apple Mac mini M6 (170 GB/s cada). Avance pelos três mecanismos que mantêm ambos os chips ocupados sem deixar sockets ou trocas travarem o cálculo.',
    },
    steps: [
      {
        label: { en: 'Process isolation (1.7× fix)', 'pt-br': 'Isolamento de processo (ganho 1,7×)' },
        caption: {
          en: 'Holding even an idle Thunderbolt TCP socket inside the compute process slowed ANE calls from 570–628 µs to 1,000–1,062 µs (~1.7×). The worker keeps only a local Unix socket and shared memory to the API server, while all Thunderbolt sockets and RDMA move to a separate C helper, recovering 549–628 µs.',
          'pt-br': 'Manter até um socket TCP ocioso sobre Thunderbolt dentro do processo de cálculo desacelerou chamadas na ANE de 570–628 µs para 1.000–1.062 µs (~1,7×). O worker mantém apenas um socket Unix local e memória compartilhada com o servidor API, enquanto todos os sockets Thunderbolt e RDMA vão para um helper em C separado, recuperando 549–628 µs.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'API server (Mac 1)', 'pt-br': 'Servidor API (Mac 1)' }, detail: { en: 'Python · local Unix socket + shm', 'pt-br': 'Python · socket Unix local + shm' }, pigment: 'muted' },
            { label: { en: 'Model worker (each Mac)', 'pt-br': 'Worker do modelo (cada Mac)' }, detail: { en: 'Metal 4 GPU + Core AI ANE · no Thunderbolt sockets', 'pt-br': 'GPU Metal 4 + ANE Core AI · sem sockets Thunderbolt' }, pigment: 'success' },
            { label: { en: 'Shared-memory counters', 'pt-br': 'Contadores em memória compartilhada' }, detail: { en: 'zero-copy send buffer handoff', 'pt-br': 'entrega zero-copy no buffer de envio' }, pigment: 'accent' },
            { label: { en: 'Network helper (C)', 'pt-br': 'Helper de rede (C)' }, detail: { en: 'RDMA 80 KiB (8-tok) in 19–23 µs · ANE stays 1.00×', 'pt-br': 'RDMA 80 KiB (8 tok) em 19–23 µs · ANE fica em 1,00×' }, pigment: 'success' },
          ],
        },
      },
      {
        label: { en: 'Prefill: 4-stage GPU + ANE ring', 'pt-br': 'Prefill: anel GPU + ANE em 4 estágios' },
        caption: {
          en: 'Up to 4,096 tokens enter as 512-token tiles in a 4-stage ring. The GPU runs attention on one tile while the ANE runs 3-bit→INT8 feed-forward on another. Mac 2’s ANE sets the pace up to 8K; GPU attention takes over past ~12K.',
          'pt-br': 'Até 4.096 tokens entram como blocos de 512 tokens num anel de 4 estágios. A GPU executa attention num bloco enquanto a ANE executa a FFN 3-bit→INT8 noutro. A ANE do Mac 2 dita o ritmo até 8K; a attention na GPU assume acima de ~12K.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '512-token tiles (4 deep)', 'pt-br': 'Blocos de 512 tokens (4 níveis)' }, detail: { en: 'token IDs · avoids 330 MB/32K traffic', 'pt-br': 'IDs de tokens · evita 330 MB por 32K' }, pigment: 'muted' },
            { label: { en: 'GPU attention half', 'pt-br': 'Metade de attention na GPU' }, detail: { en: 'FP8 P×V · all-reduce 1 (2.5 MiB/256)', 'pt-br': 'FP8 P×V · all-reduce 1 (2,5 MiB/256)' }, pigment: 'accent' },
            { label: { en: 'ANE FFN half (zero-copy)', 'pt-br': 'Metade de FFN na ANE (zero-copy)' }, detail: { en: '3-bit→INT8 · 8,192 / 9,216 channels', 'pt-br': '3-bit→INT8 · 8.192 / 9.216 canais' }, pigment: 'accent' },
            { label: { en: 'All-reduce 2 over RDMA', 'pt-br': 'All-reduce 2 via RDMA' }, detail: { en: `${formatDec(tp2PrefillMinSpeedup, 2, '.')}–${formatDec(tp2PrefillMaxSpeedup, 2, '.')}× faster (${formatInt(tp2Prefill96.twoMacTokS, ',')}–${formatInt(tp2Prefill8.twoMacTokS, ',')} tok/s)`, 'pt-br': `${formatDec(tp2PrefillMinSpeedup, 2, ',')}–${formatDec(tp2PrefillMaxSpeedup, 2, ',')}× mais rápido (${formatInt(tp2Prefill96.twoMacTokS, '.')}–${formatInt(tp2Prefill8.twoMacTokS, '.')} tok/s)` }, pigment: 'success' },
          ],
        },
      },
      {
        label: { en: 'Decode: GPU layers + ANE overlap', 'pt-br': 'Decode: GPU + sobreposição na ANE' },
        caption: {
          en: 'Because GPU and ANE share one 170 GB/s bus per Mac (164 GB/s measured together), 8-token decode verify runs all 64 layers on GPU with 128 × 80 KiB RDMA exchanges (3.05–5.95 ms worker wait including peer arrival and next-layer encoding; 16-token trees move 160 KiB/dir with 6.50 / 7.90 ms wait at 2K). Then two separate overlaps run: GPU draft prep behind verify’s ANE scoring, and 64-layer state commit behind the draft model’s ANE scoring.',
          'pt-br': 'Como GPU e ANE dividem um único barramento de 170 GB/s por Mac (164 GB/s juntos), a verificação de 8 tokens roda as 64 camadas na GPU com 128 trocas RDMA de 80 KiB (3,05–5,95 ms de espera do worker incluindo chegada do par e codificação da próxima camada; árvores de 16 tokens movem 160 KiB/sentido com 6,50 / 7,90 ms em 2K). Depois rodam duas sobreposições separadas: preparo do draft na GPU atrás da pontuação ANE da verificação, e commit das 64 camadas atrás da pontuação ANE do draft.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '8-token verify block', 'pt-br': 'Bloco de verificação (8 tok)' }, detail: { en: 'local embedding lookup · 16-tok uses 160 KiB/dir', 'pt-br': 'embedding local · 16 tok usa 160 KiB/sentido' }, pigment: 'muted' },
            { label: { en: '64 GPU layers + 128 RDMA', 'pt-br': '64 camadas GPU + 128 RDMA' }, detail: { en: '55.8–61.9 ms pass (3.05–5.95 ms wait, 8-tok)', 'pt-br': 'passagem 55,8–61,9 ms (3,05–5,95 ms espera, 8 tok)' }, pigment: 'accent' },
            { label: { en: 'Verify ANE ∥ GPU draft prep', 'pt-br': 'ANE verify ∥ preparo draft GPU' }, detail: { en: '124,160 vocab rows (2.3–3.0 ms) ∥ TP2_PRE_KV', 'pt-br': '124.160 linhas vocab (2,3–3,0 ms) ∥ TP2_PRE_KV' }, pigment: 'caution' },
            { label: { en: 'Draft ANE ∥ 64-layer commit', 'pt-br': 'ANE draft ∥ commit 64 camadas' }, detail: { en: 'GPU TP2 draft + ANE score ∥ commitRank64 · 67–78 ms', 'pt-br': 'draft GPU TP2 + ANE ∥ commitRank64 · 67–78 ms' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 11.6: matched 27 Nov prefill and decode curves (Tables 8–9 / CSV table
   * transcriptions), explicitly teaching the 96K early-stopping discrepancy
   * (1.69× token-weighted vs 1.96× per-task geometric mean).
   */
  't11-tp2-matched-scaling': {
    lesson: '11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid',
    title: {
      en: 'Matched 27 Nov scaling on two M6 Mac minis vs one',
      'pt-br': 'Escala pareada (27 nov) em dois Mac mini M6 contra um',
    },
    caption: {
      en: `Single-run matched comparison on Forge C1 Qwen3.8-27B (Tables 8–9; CSVs are table transcriptions because raw client outputs were not archived; ~5% desktop variance on Mac 1). Step 2 highlights why 96K token-weighted decode (${formatDec(tp2Decode96.weightedSpeedup, 2, '.')}×) understates the per-task geometric mean (${formatDec(tp2Decode96.geomeanSpeedup, 2, '.')}×).`,
      'pt-br': `Comparação pareada em execução única no Qwen3.8-27B Forge C1 (Tabelas 8–9; os CSVs transcrevem as tabelas porque saídas brutas do cliente não foram arquivadas; ~5% de ruído de desktop no Mac 1). O passo 2 mostra por que o decode ponderado em 96K (${formatDec(tp2Decode96.weightedSpeedup, 2, ',')}×) subestima a média geométrica por tarefa (${formatDec(tp2Decode96.geomeanSpeedup, 2, ',')}×).`,
    },
    steps: [
      {
        label: { en: 'Cold prefill (8K–96K)', 'pt-br': 'Prefill a frio (8K–96K)' },
        caption: {
          en: `Two M6 Mac minis prefill ${formatDec(tp2PrefillMinSpeedup, 2, '.')}–${formatDec(tp2PrefillMaxSpeedup, 2, '.')}× faster than one (${formatInt(tp2Prefill8.twoMacTokS, ',')}→${formatInt(tp2Prefill96.twoMacTokS, ',')} vs ${formatInt(tp2Prefill8.oneMacTokS, ',')}→${formatInt(tp2Prefill96.oneMacTokS, ',')} tok/s). The ratio widens at 96K as each Mac splits both the KV cache and attention work, though absolute speed drops ${tp2PrefillDropPct}% from 8K to 96K as GPU attention grows.`,
          'pt-br': `Dois Mac mini M6 fazem prefill ${formatDec(tp2PrefillMinSpeedup, 2, ',')}–${formatDec(tp2PrefillMaxSpeedup, 2, ',')}× mais rápido que um (${formatInt(tp2Prefill8.twoMacTokS, '.')}→${formatInt(tp2Prefill96.twoMacTokS, '.')} contra ${formatInt(tp2Prefill8.oneMacTokS, '.')}→${formatInt(tp2Prefill96.oneMacTokS, '.')} tok/s). A razão amplia em 96K conforme cada Mac divide o KV cache e a attention, embora a taxa caia ${tp2PrefillDropPct}% de 8K para 96K com o crescimento da attention na GPU.`,
        },
        body: {
          kind: 'plot',
          xAxis: {
            label: { en: 'Context rung', 'pt-br': 'Faixa de contexto' },
            scale: 'linear',
            min: 0,
            max: 100,
            unit: 'K',
          },
          yAxis: {
            label: { en: 'Cold prefill speed', 'pt-br': 'Velocidade de prefill a frio' },
            scale: 'linear',
            min: 0,
            max: 1300,
            unit: 'tok/s',
          },
          series: [
            {
              label: { en: 'One M6 Mac mini', 'pt-br': 'Um Mac mini M6' },
              pigment: 'muted',
              points: tp2PrefillOneMacPoints,
              marks: [
                {
                  at: [tp2Prefill8.rungK, tp2Prefill8.oneMacTokS],
                  label: {
                    en: `${formatInt(tp2Prefill8.oneMacTokS, ',')} tok/s`,
                    'pt-br': `${formatInt(tp2Prefill8.oneMacTokS, '.')} tok/s`,
                  },
                },
                {
                  at: [tp2Prefill96.rungK, tp2Prefill96.oneMacTokS],
                  label: {
                    en: `${formatInt(tp2Prefill96.oneMacTokS, ',')} tok/s`,
                    'pt-br': `${formatInt(tp2Prefill96.oneMacTokS, '.')} tok/s`,
                  },
                },
              ],
            },
            {
              label: { en: 'Two M6 Mac minis (TP2)', 'pt-br': 'Dois Mac mini M6 (TP2)' },
              pigment: 'accent',
              points: tp2PrefillTwoMacPoints,
              marks: [
                {
                  at: [tp2Prefill8.rungK, tp2Prefill8.twoMacTokS],
                  label: {
                    en: `${formatInt(tp2Prefill8.twoMacTokS, ',')} tok/s (${formatDec(tp2Prefill8.speedup, 2, '.')}×)`,
                    'pt-br': `${formatInt(tp2Prefill8.twoMacTokS, '.')} tok/s (${formatDec(tp2Prefill8.speedup, 2, ',')}×)`,
                  },
                },
                {
                  at: [tp2Prefill96.rungK, tp2Prefill96.twoMacTokS],
                  label: {
                    en: `${formatInt(tp2Prefill96.twoMacTokS, ',')} tok/s (${formatDec(tp2Prefill96.speedup, 2, '.')}×)`,
                    'pt-br': `${formatInt(tp2Prefill96.twoMacTokS, '.')} tok/s (${formatDec(tp2Prefill96.speedup, 2, ',')}×)`,
                  },
                },
              ],
            },
          ],
        },
      },
      {
        label: { en: 'Decode & 96K metric trap', 'pt-br': 'Decode e a armadilha dos 96K' },
        caption: {
          en: `From 2K to 64K (thinking off), two Macs decode ${formatDec(tp2Decode2to64MinSpeedup, 2, '.')}–${formatDec(tp2Decode2to64MaxSpeedup, 2, '.')}× faster (${formatDec(tp2Decode2to64TwoMin, 1, '.')}–${formatDec(tp2Decode2to64TwoMax, 1, '.')} vs ${formatDec(tp2Decode2to64OneMin, 1, '.')}–${formatDec(tp2Decode2to64OneMax, 1, '.')} tok/s). At 96K, token-weighted speed drops to ${formatDec(tp2Decode96.twoMacTokS, 2, '.')} / ${formatDec(tp2Decode96.oneMacTokS, 2, '.')} = ${formatDec(tp2Decode96.weightedSpeedup, 2, '.')}× after MT-Bench 3 emitted 10.7× as many tokens on two Macs (320 vs 30), weighting slow prose heavily; task by task, two Macs win 1.72–2.13× (${formatDec(tp2Decode96.geomeanSpeedup, 2, '.')}× geomean; a fixed-length repeat would isolate the effect).`,
          'pt-br': `De 2K a 64K (sem thinking), dois Macs decodificam ${formatDec(tp2Decode2to64MinSpeedup, 2, ',')}–${formatDec(tp2Decode2to64MaxSpeedup, 2, ',')}× mais rápido (${formatDec(tp2Decode2to64TwoMin, 1, ',')}–${formatDec(tp2Decode2to64TwoMax, 1, ',')} contra ${formatDec(tp2Decode2to64OneMin, 1, ',')}–${formatDec(tp2Decode2to64OneMax, 1, ',')} tok/s). Em 96K, a taxa ponderada por tokens cai para ${formatDec(tp2Decode96.twoMacTokS, 2, ',')} / ${formatDec(tp2Decode96.oneMacTokS, 2, ',')} = ${formatDec(tp2Decode96.weightedSpeedup, 2, ',')}× após MT-Bench 3 emitir 10,7× mais tokens em dois Macs (320 contra 30), pesando forte a prosa lenta; tarefa por tarefa, dois Macs vencem por 1,72–2,13× (média geométrica de ${formatDec(tp2Decode96.geomeanSpeedup, 2, ',')}×; uma repetição com comprimento fixo isolaria o efeito).`,
        },
        body: {
          kind: 'plot',
          xAxis: {
            label: { en: 'Context rung', 'pt-br': 'Faixa de contexto' },
            scale: 'linear',
            min: 0,
            max: 100,
            unit: 'K',
          },
          yAxis: {
            label: { en: 'Token-weighted decode speed', 'pt-br': 'Decode ponderado por tokens' },
            scale: 'linear',
            min: 0,
            max: 95,
            unit: 'tok/s',
          },
          series: [
            {
              label: { en: 'One M6 Mac mini', 'pt-br': 'Um Mac mini M6' },
              pigment: 'muted',
              points: tp2DecodeOneMacPoints,
              marks: [
                {
                  at: [tp2Decode8.rungK, tp2Decode8.oneMacTokS],
                  label: {
                    en: `${formatDec(tp2Decode8.oneMacTokS, 1, '.')} tok/s`,
                    'pt-br': `${formatDec(tp2Decode8.oneMacTokS, 1, ',')} tok/s`,
                  },
                },
                {
                  at: [tp2Decode96.rungK, tp2Decode96.oneMacTokS],
                  label: {
                    en: `${formatDec(tp2Decode96.oneMacTokS, 1, '.')} tok/s`,
                    'pt-br': `${formatDec(tp2Decode96.oneMacTokS, 1, ',')} tok/s`,
                  },
                },
              ],
            },
            {
              label: { en: 'Two M6 Mac minis (TP2)', 'pt-br': 'Dois Mac mini M6 (TP2)' },
              pigment: 'success',
              points: tp2DecodeTwoMacPoints,
              marks: [
                {
                  at: [tp2Decode8.rungK, tp2Decode8.twoMacTokS],
                  label: {
                    en: `${formatDec(tp2Decode8.twoMacTokS, 1, '.')} tok/s (${formatDec(tp2Decode8.weightedSpeedup, 2, '.')}×)`,
                    'pt-br': `${formatDec(tp2Decode8.twoMacTokS, 1, ',')} tok/s (${formatDec(tp2Decode8.weightedSpeedup, 2, ',')}×)`,
                  },
                },
                {
                  at: [tp2Decode64.rungK, tp2Decode64.twoMacTokS],
                  label: {
                    en: `${formatDec(tp2Decode64.twoMacTokS, 1, '.')} tok/s (${formatDec(tp2Decode64.weightedSpeedup, 2, '.')}×)`,
                    'pt-br': `${formatDec(tp2Decode64.twoMacTokS, 1, ',')} tok/s (${formatDec(tp2Decode64.weightedSpeedup, 2, ',')}×)`,
                  },
                },
                {
                  at: [tp2Decode96.rungK, tp2Decode96.twoMacTokS],
                  label: {
                    en: `${formatDec(tp2Decode96.twoMacTokS, 1, '.')} (${formatDec(tp2Decode96.weightedSpeedup, 2, '.')}× wtd / ${formatDec(tp2Decode96.geomeanSpeedup, 2, '.')}× geomean)`,
                    'pt-br': `${formatDec(tp2Decode96.twoMacTokS, 1, ',')} (${formatDec(tp2Decode96.weightedSpeedup, 2, ',')}× pond. / ${formatDec(tp2Decode96.geomeanSpeedup, 2, ',')}× geom.)`,
                  },
                },
              ],
            },
          ],
        },
      },
    ],
  },

  /**
   * 11.6: 28 Nov 5-layer draft-model placement study (Table 16), showing why
   * fixed per-call ANE start-up latency (0.20–0.27 ms × 10 calls) defeats
   * split-ANE drafting while GPU TP2 wins single-block and DP2 dual-ANE wins
   * two-branch trees.
   */
  't11-tp2-draft-placement': {
    lesson: '11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid',
    title: {
      en: 'Five ways to place the 5-layer draft model (28 Nov study)',
      'pt-br': 'Cinco formas de alocar o draft model de 5 camadas (estudo de 28 nov)',
    },
    caption: {
      en: 'Measured on 5 distinct layers (8 tokens, no cache reuse) on M6. Splitting the small draft across two ANEs adds 2.0–2.5 ms of per-call start-up latency and cancels the halved weights.',
      'pt-br': 'Medido em 5 camadas distintas (8 tokens, sem reuso de cache) no M6. Dividir o draft pequeno entre duas ANEs soma 2,0–2,5 ms de latência fixa de partida e anula o ganho de dividir os pesos.',
    },
    steps: [
      {
        label: { en: 'Why split ANE loses', 'pt-br': 'Por que dividir na ANE perde' },
        caption: {
          en: 'Each ANE invocation pays 0.20–0.27 ms of fixed start-up cost. Splitting 5 layers into 10 ANE calls adds 2.0–2.5 ms, landing at ~7.38 ms — barely faster than one fused ANE call on one Mac (7.477 ms).',
          'pt-br': 'Cada chamada à ANE paga 0,20–0,27 ms de custo fixo de partida. Dividir 5 camadas em 10 chamadas à ANE soma 2,0–2,5 ms, resultando em ~7,38 ms — quase igual a uma única chamada fundida numa ANE (7,477 ms).',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: '1 fused ANE (baseline)', 'pt-br': '1 ANE fundida (base)' }, detail: { en: '7.477 ms · 125.1 GB/s · 0 exchanges', 'pt-br': '7,477 ms · 125,1 GB/s · 0 trocas' }, pigment: 'muted' },
            { label: { en: 'Split over 2 ANEs', 'pt-br': 'Dividido nas 2 ANEs' }, detail: { en: '~7.38 ms · 2.0–2.5 ms start-up (1.01×)', 'pt-br': '~7,38 ms · 2,0–2,5 ms de partida (1,01×)' }, pigment: 'danger' },
            { label: { en: 'GPU attn + ANE FFN', 'pt-br': 'GPU attn + ANE FFN' }, detail: { en: '~6.07 ms · still pays 5 ANE starts', 'pt-br': '~6,07 ms · ainda paga 5 partidas ANE' }, pigment: 'caution' },
          ],
        },
      },
      {
        label: { en: 'Single-block winner: GPU TP2', 'pt-br': 'Vencedor de 1 bloco: GPU TP2' },
        caption: {
          en: 'Running the balanced 8,704 / 8,704 draft across both GPUs avoids ANE call start-up and hides input preparation behind the previous verify’s ANE vocabulary scoring: 4.72–4.95 ms (7.8 ms total with scoring at 2K).',
          'pt-br': 'Rodar o draft balanceado (8.704 / 8.704) nas duas GPUs evita a partida da ANE e esconde o preparo de entradas atrás da pontuação de vocabulário na ANE da verificação anterior: 4,72–4,95 ms (7,8 ms com pontuação em 2K).',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'ANE + GPU shared FFN', 'pt-br': 'FFN dividida ANE + GPU' }, detail: { en: '~5.1–5.3 ms · hits shared-bus wall', 'pt-br': '~5,1–5,3 ms · bate no teto do barramento' }, pigment: 'caution' },
            { label: { en: 'Split over 2 GPUs (served)', 'pt-br': 'Dividido nas 2 GPUs (servido)' }, detail: { en: '4.72–4.95 ms · 197.7 GB/s · fastest 1-block', 'pt-br': '4,72–4,95 ms · 197,7 GB/s · mais rápido p/ 1 bloco' }, pigment: 'success' },
            { label: { en: '+ Dual ANE scoring ∥ commit', 'pt-br': '+ Pontuação 2 ANEs ∥ commit' }, detail: { en: '7.8 ms at 2K (7.9–8.5 ms live)', 'pt-br': '7,8 ms em 2K (7,9–8,5 ms ao vivo)' }, pigment: 'success' },
          ],
        },
      },
      {
        label: { en: 'Two-branch future: DP2 ANEs', 'pt-br': 'Futuro de 2 ramos: DP2 nas ANEs' },
        caption: {
          en: 'Placing one full fused draft model on each Mac’s ANE (DP2) runs both branches concurrently with zero RDMA exchanges and produces two candidate blocks in 7.477 ms total (3.74 ms per block, 250.1 GB/s combined) — ideal for diverging sampled-reasoning trees.',
          'pt-br': 'Colocar um draft model completo fundido na ANE de cada Mac (DP2) executa ambos os ramos simultaneamente sem trocas RDMA e gera dois blocos candidatos em 7,477 ms no total (3,74 ms por bloco, 250,1 GB/s combinados) — ideal para árvores divergentes em raciocínio amostrado.',
        },
        body: {
          kind: 'flow',
          steps: [
            { label: { en: 'Mac 1 ANE ∥ Mac 2 ANE (DP2)', 'pt-br': 'ANE Mac 1 ∥ ANE Mac 2 (DP2)' }, detail: { en: 'Branch A ∥ Branch B · 1 fused call each · 0 RDMA', 'pt-br': 'Ramo A ∥ Ramo B · 1 chamada fundida cada · 0 RDMA' }, pigment: 'accent' },
            { label: { en: 'Combined 2-branch output', 'pt-br': 'Saída combinada (2 ramos)' }, detail: { en: '7.477 ms total · 3.74 ms/block · 250.1 GB/s', 'pt-br': '7,477 ms total · 3,74 ms/bloco · 250,1 GB/s' }, pigment: 'success' },
          ],
        },
      },
    ],
  },

  /**
   * 11.6 execution trace: walks one verified Forge C1 TP2 speculative-verify
   * step across two M6 Mac minis using exact `ANEMLL_TP2` measurements.
   */
  'exec-tp2-rdma-decode': {
    lesson: '11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid',
    title: { en: 'One two-Mac TP2 RDMA verify step (Forge C1)', 'pt-br': 'Um passo de verificação TP2 RDMA em dois Macs (Forge C1)' },
    caption: {
      en: 'Exact numbers from the pinned ANEMLL Forge TP2 paper across two 170 GB/s M6 Mac minis with side-loaded TB4 RDMA: 27 Nov matched throughput run (`r20c`), 28 Nov FFN imbalance profile, and a separate live one-Mac top-token agreement check.',
      'pt-br': 'Números exatos do artigo fixado ANEMLL Forge TP2 em dois Mac mini M6 de 170 GB/s com TB4 RDMA: throughput pareado de 27 nov (`r20c`), perfil de desbalanceamento FFN de 28 nov e checagem separada de acordo no token de topo contra 1 Mac.',
    },
    steps: [
      {
        label: { en: 'Sharded weights', 'pt-br': 'Pesos fatiados' },
        caption: {
          en: 'Both Macs run the 64 layers in parallel, splitting the 17,408-wide FFN unevenly (8,192 on Mac 1, 9,216 on Mac 2) to stay aligned to 1,024-wide Hadamard blocks — leaving a 1.40 ms wait in the 28 Nov profile.',
          'pt-br': 'Os dois Macs rodam as 64 camadas em paralelo, dividindo a FFN de 17.408 canais de forma desigual (8.192 no Mac 1, 9.216 no Mac 2) para manter o alinhamento em blocos Hadamard de 1.024 — gerando 1,40 ms de espera no perfil de 28 nov.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Split weights across two unified-memory buses (340 GB/s combined)', 'pt-br': 'Dividir pesos entre dois barramentos de memória unificada (340 GB/s combinados)' },
          rows: [
            { lane: { en: 'Mac 1 (32 GB)', 'pt-br': 'Mac 1 (32 GB)' }, role: 'process', value: { en: `${ANEMLL_TP2.sharding.ffnMac1Channels.toLocaleString('en-US')} / 17,408 FFN channels (47%) · ${ANEMLL_TP2.hardware.perMacRatedBandwidthGbS} GB/s bus`, 'pt-br': `${ANEMLL_TP2.sharding.ffnMac1Channels.toLocaleString('pt-BR')} / 17.408 canais FFN (47%) · barramento de ${ANEMLL_TP2.hardware.perMacRatedBandwidthGbS} GB/s` }, pigment: 'accent', changed: true, meter: 47 },
            { lane: { en: 'Mac 2 (24 GB)', 'pt-br': 'Mac 2 (24 GB)' }, role: 'process', value: { en: `${ANEMLL_TP2.sharding.ffnMac2Channels.toLocaleString('en-US')} / 17,408 FFN channels (53%) · ${ANEMLL_TP2.sharding.ffnImbalanceWaitMs} ms wait (28 Nov profile)`, 'pt-br': `${ANEMLL_TP2.sharding.ffnMac2Channels.toLocaleString('pt-BR')} / 17.408 canais FFN (53%) · ${String(ANEMLL_TP2.sharding.ffnImbalanceWaitMs).replace('.', ',')} ms de espera (perfil 28 nov)` }, pigment: 'caution', changed: true, meter: 53 },
          ],
        },
      },
      {
        label: { en: 'RDMA AllReduce', 'pt-br': 'AllReduce RDMA' },
        caption: {
          en: 'Each 8-token verify step exchanges 128 small AllReduces (80 KiB payload) over Thunderbolt 4 RDMA in 19–23 µs per exchange.',
          'pt-br': 'Cada passo de verificação de 8 tokens troca 128 AllReduces curtos (payload de 80 KiB) via Thunderbolt 4 RDMA em 19–23 µs por troca.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Synchronize partial sums without saturating the wire', 'pt-br': 'Sincronizar somas parciais sem saturar o enlace' },
          rows: [
            { lane: { en: 'Wire exchange', 'pt-br': 'Troca no enlace' }, role: 'tool', value: { en: `${ANEMLL_TP2.sharding.allReducesPerVerify} AllReduces × ${ANEMLL_TP2.sharding.verify8PayloadKib} KiB (${ANEMLL_TP2.sharding.rdmaExchange8UsMin}–${ANEMLL_TP2.sharding.rdmaExchange8UsMax} µs each)`, 'pt-br': `${ANEMLL_TP2.sharding.allReducesPerVerify} AllReduces × ${ANEMLL_TP2.sharding.verify8PayloadKib} KiB (${ANEMLL_TP2.sharding.rdmaExchange8UsMin}–${ANEMLL_TP2.sharding.rdmaExchange8UsMax} µs cada)` }, pigment: 'accent', changed: true },
            { lane: { en: 'Total RDMA wait', 'pt-br': 'Espera total RDMA' }, role: 'state', value: { en: `${ANEMLL_TP2.sharding.rdmaWait8MsMin}–${ANEMLL_TP2.sharding.rdmaWait8MsMax} ms (~10% of ${ANEMLL_TP2.sharding.pass64Layer8MsMin}–${ANEMLL_TP2.sharding.pass64Layer8MsMax} ms pass)`, 'pt-br': `${String(ANEMLL_TP2.sharding.rdmaWait8MsMin).replace('.', ',')}–${String(ANEMLL_TP2.sharding.rdmaWait8MsMax).replace('.', ',')} ms (~10% do passo de ${String(ANEMLL_TP2.sharding.pass64Layer8MsMin).replace('.', ',')}–${String(ANEMLL_TP2.sharding.pass64Layer8MsMax).replace('.', ',')} ms)` }, pigment: 'success', changed: true, meter: 10 },
          ],
        },
      },
      {
        label: { en: 'Avoid socket trap', 'pt-br': 'Evitar armadilha' },
        caption: {
          en: 'An idle Thunderbolt socket in the worker process slowed the GPU loop by 1.7× (566–632 µs → 1,000–1,062 µs); moving it to a helper process restored 549–628 µs.',
          'pt-br': 'Um socket Thunderbolt ocioso no processo worker desacelerou o loop da GPU em 1,7× (566–632 µs → 1.000–1.062 µs); movê-lo para um processo auxiliar recuperou 549–628 µs.',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Isolate Thunderbolt socket I/O from the GPU worker process', 'pt-br': 'Isolar o socket Thunderbolt do processo worker de GPU' },
          rows: [
            { lane: { en: 'Idle TB socket', 'pt-br': 'Socket TB ocioso' }, role: 'verdict', value: { en: '1,000–1,062 µs per loop (100% slowed baseline, 1.7× slower)', 'pt-br': '1.000–1.062 µs por loop (base lenta 100%, 1,7× mais lento)' }, pigment: 'danger', meter: 100 },
            { lane: { en: 'Helper process', 'pt-br': 'Processo auxiliar' }, role: 'output', value: { en: '549–628 µs per loop (~57% of slowed time; matches solo 566–632 µs)', 'pt-br': '549–628 µs por loop (~57% do tempo lento; iguala solo 566–632 µs)' }, pigment: 'success', changed: true, meter: 57 },
          ],
        },
      },
      {
        label: { en: 'Verified throughput', 'pt-br': 'Throughput medido' },
        caption: {
          en: 'In the 27 Nov matched run (thinking-off, 8K context), two Macs rose from 45.06 tok/s to 81.91 tok/s (1.82× weighted speedup). In a separate live one-Mac comparison, two-Mac outputs matched the top token at 248 of 253 positions (98.02%, not bit-for-bit identical).',
          'pt-br': 'Na rodada pareada de 27 nov (thinking desligado, contexto 8K), dois Macs subiram de 45,06 tok/s para 81,91 tok/s (ganho ponderado de 1,82×). Em comparação separada contra 1 Mac ao vivo, a saída em dois Macs concordou no token de topo em 248 de 253 posições (98,02%, não idêntica bit a bit).',
        },
        body: {
          kind: 'trace',
          subgoal: { en: 'Compare matched 27 Nov throughput and separate top-token agreement', 'pt-br': 'Comparar throughput pareado de 27 nov e acordo separado no token de topo' },
          rows: [
            { lane: { en: '1 Mac (27 Nov, 8K)', 'pt-br': '1 Mac (27 nov, 8K)' }, role: 'state', value: { en: '45.06 tok/s (55% of 2-Mac rate) · 5.243 mean accepted tokens', 'pt-br': '45,06 tok/s (55% da taxa em 2 Macs) · média de 5,243 tokens aceitos' }, pigment: 'muted', meter: 55 },
            { lane: { en: '2 Macs TP2 (27 Nov)', 'pt-br': '2 Macs TP2 (27 nov)' }, role: 'output', value: { en: '81.91 tok/s (1.82× weighted speedup over 1 Mac)', 'pt-br': '81,91 tok/s (ganho ponderado de 1,82× sobre 1 Mac)' }, pigment: 'success', changed: true, meter: 100 },
            { lane: { en: 'Live agreement check', 'pt-br': 'Acordo ao vivo' }, role: 'verdict', value: { en: '248 / 253 positions matched top token (98.02%, separate run)', 'pt-br': '248 / 253 posições concordaram no token de topo (98,02%, rodada separada)' }, pigment: 'accent', changed: true, meter: 98 },
          ],
        },
      },
    ],
  },
} as const satisfies Record<string, Figure>
