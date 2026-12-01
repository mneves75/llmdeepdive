# 0.24.0 — Full 35-Track Visual Density & Execution Artifact Audit

Measured directly against `src/content/lessons/en/` and `src/lib/figures/` at `v0.23.0` (`3df42e1`), then paired with the 20 flagship bilingual `trace` execution artifacts introduced in `v0.24.0`.

The inventory covers all 35 tracks. The 20 new traces show authored or calculated states. Some use dimensions from a model card or a measured source, and others use illustrative inputs. A reader steps through the states in the article. Labs with real execution are listed separately.

## Full 35-track baseline (EN corpus, 239 lessons, 251 figures)

| Track | Lessons | Avg words | Max words (lesson) | Figs | Stepped | Single | Labs | Max unbroken prose (words) | Priority |
|---|---:|---:|---|---:|---:|---:|---:|---:|---|
| `0-orientation-and-foundations` | 8 | 1,265 | 1,457 (`0.7`) | 7 | 3 | 4 | 0 | 934 | High (v0.24 `trace`: `0.1`) |
| `1-text-to-tensors` | 7 | 1,286 | 1,462 (`1.1`) | 7 | 7 | 0 | 0 | 807 | High (v0.24 `trace`: `1.2`) |
| `2-neural-network-fundamentals` | 9 | 1,170 | 1,327 (`2.8`) | 9 | 9 | 0 | 0 | 896 | Wave 2 |
| `3-sequence-models` | 6 | 1,348 | 1,682 (`3.1`) | 6 | 5 | 1 | 0 | 793 | Wave 2 |
| `4-transformer` | 18 | 1,151 | 2,293 (`4.18`) | 19 | 11 | 8 | 0 | 807 | Critical (v0.24 `trace`: `4.2`, `4.18`) |
| `5-pretraining-at-scale` | 16 | 1,339 | 1,924 (`5.14`) | 16 | 12 | 4 | 1 | 892 | Wave 2 |
| `6-post-training-and-alignment` | 11 | 1,368 | 1,823 (`6.9`) | 11 | 11 | 0 | 0 | 1,056 | Critical (v0.24 `trace`: `6.9`) |
| `7-inference-and-efficiency` | 14 | 1,315 | 1,945 (`7.13`) | 15 | 11 | 4 | 2 | 1,334 | Critical (v0.24 `trace`: `7.1`, `7.4`) |
| `8-building-and-serving-stacks` | 12 | 1,272 | 1,647 (`8.12`) | 12 | 12 | 0 | 0 | 730 | Wave 2 |
| `9-hardware-and-infrastructure` | 10 | 1,261 | 1,466 (`9.1`) | 10 | 8 | 2 | 2 | 941 | Wave 2 |
| `10-video-and-world-models` | 4 | 2,047 | 2,385 (`10.1`) | 6 | 3 | 3 | 1 | 1,227 | Wave 2 (highest avg length) |
| `11-mac-studio-ultra-and-mlx` | 6 | 1,733 | 2,766 (`11.6`) | 8 | 8 | 0 | 0 | 1,118 | Critical (v0.24 `trace`: `11.6`) |
| `12-dgx-and-cuda` | 5 | 1,465 | 1,676 (`12.3`) | 5 | 5 | 0 | 0 | 733 | Wave 2 |
| `13-llama-cpp-in-depth` | 5 | 1,474 | 1,602 (`13.5`) | 6 | 6 | 0 | 0 | 1,077 | Wave 2 |
| `14-agent-architecture-and-state` | 5 | 1,136 | 1,335 (`14.5`) | 5 | 4 | 1 | 0 | 559 | High (v0.24 `trace`: `14.1`) |
| `15-tool-contracts-and-mcp` | 5 | 1,346 | 1,453 (`15.5`) | 5 | 4 | 1 | 0 | 781 | High (v0.24 `trace`: `15.1`) |
| `16-agent-security-and-guardrails` | 5 | 1,224 | 1,321 (`16.1`) | 5 | 4 | 1 | 0 | 611 | High (v0.24 `trace`: `16.2`) |
| `17-sandboxed-agent-execution` | 5 | 1,287 | 1,325 (`17.4`) | 5 | 4 | 1 | 0 | 787 | Wave 2 |
| `18-computer-use-and-gui-automation` | 5 | 1,081 | 1,204 (`18.1`) | 5 | 5 | 0 | 0 | 489 | Wave 2 |
| `19-agent-memory-and-context` | 5 | 1,108 | 1,187 (`19.2`) | 5 | 5 | 0 | 1 | 743 | High (v0.24 `trace`: `19.3`) |
| `20-human-approval-and-durable-pauses` | 5 | 1,253 | 1,577 (`20.4`) | 5 | 4 | 1 | 0 | 824 | Wave 2 |
| `21-bounded-agent-self-correction` | 5 | 1,199 | 1,409 (`21.1`) | 5 | 5 | 0 | 1 | 610 | High (v0.24 `trace`: `21.3`) |
| `22-multi-agent-systems-and-a2a` | 5 | 1,267 | 1,545 (`22.4`) | 6 | 5 | 1 | 0 | 610 | High (v0.24 `trace`: `22.2`) |
| `23-agent-evaluation-and-ci` | 5 | 1,208 | 1,340 (`23.5`) | 6 | 6 | 0 | 1 | 458 | Wave 2 |
| `24-agent-resilience-and-fallbacks` | 5 | 1,320 | 1,559 (`24.1`) | 5 | 4 | 1 | 0 | 1,002 | Wave 2 |
| `25-agent-capstone-and-portfolio` | 5 | 1,165 | 1,333 (`25.1`) | 5 | 5 | 0 | 1 | 755 | Wave 2 |
| `26-llm-apis-and-structured-outputs` | 5 | 1,030 | 1,288 (`26.1`) | 5 | 3 | 2 | 0 | 598 | High (v0.24 `trace`: `26.1`, `26.3`) |
| `27-retrieval-and-hybrid-search` | 5 | 983 | 1,044 (`27.4`) | 5 | 2 | 3 | 0 | 762 | High (v0.24 `trace`: `27.5`) |
| `28-production-rag-architectures` | 5 | 973 | 1,027 (`28.4`) | 6 | 4 | 2 | 0 | 818 | High (v0.24 `trace`: `28.2`) |
| `29-llm-and-rag-evaluations` | 5 | 936 | 1,022 (`29.2`) | 5 | 3 | 2 | 1 | 640 | High (v0.24 `trace`: `29.3`) |
| `30-rag-security-privacy-and-governance` | 5 | 1,122 | 1,471 (`30.1`) | 6 | 4 | 2 | 0 | 693 | Wave 2 |
| `31-ai-system-design-and-caching` | 5 | 1,063 | 1,079 (`31.5`) | 5 | 4 | 1 | 1 | 879 | Wave 2 |
| `32-llmops-and-managed-platforms` | 5 | 1,260 | 1,373 (`32.1`) | 5 | 4 | 1 | 0 | 887 | Wave 2 |
| `33-multimodal-voice-and-system-defense` | 5 | 1,219 | 1,438 (`33.2`) | 5 | 5 | 0 | 0 | 945 | Wave 2 |
| `34-a-model-in-your-browser` | 8 | 1,040 | 1,288 (`34.5`) | 10 | 1 | 9 | 0 | 515 | Critical (v0.24 `trace`: `34.1`) |

## v0.24.0 Flagship Bilingual `trace` Execution Artifacts (20 artifacts across all 3 parts)

| # | Part | Lesson | New `trace` Figure ID | Frames | What the learner inspects |
|---:|---|---|---|---:|---|
| 1 | Models | `0.1-what-is-a-language-model` | `exec-next-token-forward` | 4 | Prompt → BPE IDs → 248,320 logits (`248,077` mapped + `243` unmapped) → illustrative softmax & decoding rule picking `"Paris"` |
| 2 | Models | `1.2-tokenization-i` | `exec-bpe-merge-run` | 4 | UTF-8 bytes → highest-frequency pair merge → subword vocabulary lookup → round-trip decode |
| 3 | Models | `4.2-self-attention` | `exec-self-attention-step` | 4 | Token vectors → Q/K dot products scaled by `1/√d_k` → softmax attention weights → weighted V context blend |
| 4 | Models | `4.18-mixture-of-experts` | `exec-moe-router-step` | 4 | Hidden vector → router scores across experts → top-k sparse gate → weighted active-expert sum |
| 5 | Models | `6.9-reasoning-models-test-time-compute-and-long-cot` | `exec-test-time-reasoning` | 4 | Hard prompt → internal reasoning trace budget → self-verification catch → verified final answer |
| 6 | Models | `7.1-what-actually-happens-when-you-hit-send` | `exec-prefill-decode-turn` | 4 | Prompt batch prefill (compute-bound) → KV cache write → token-1 decode (bandwidth-bound) → streaming next-token loop |
| 7 | Models | `7.4-sampling` | `exec-sampling-cut-step` | 4 | Exact `sampling-math.ts` worked case on `"def fib(n): return "` (`T=0.7`, `top-p=0.80` → `n` 56.6%, `1` 27.7%, `fib` 15.7%) |
| 8 | Models | `11.6-two-mac-tp2-rdma-and-gpu-ane-hybrid` | `exec-tp2-rdma-decode` | 4 | Verified `ANEMLL_TP2` execution: rank-0/rank-1 sharded matmul → TB4 RDMA AllReduce → GPU+ANE overlap → committed token |
| 9 | Agents | `14.1-when-a-workflow-needs-an-agent` | `exec-agent-triage-modes` | 3 | Same inbox across 3 runtimes: deterministic parser vs single structured LLM call vs bounded dispute agent + outcome assertion |
| 10 | Agents | `15.1-from-model-output-to-a-tool-request` | `exec-tool-contract-gate` | 4 | Model emits raw JSON → strict schema check → trusted runtime injects `Principal` → audited tool output returned as observation |
| 11 | Agents | `16.2-indirect-prompt-injection` | `exec-injection-defense-step` | 4 | Untrusted retrieved page carries hidden instruction → data/control boundary → policy gate blocks unauthorized tool call → safe answer |
| 12 | Agents | `19.3-token-budgets-and-compression` | `exec-context-compaction` | 4 | Growing session approaches ceiling → system prompt pinned → older turns summarized into structured note → headroom restored |
| 13 | Agents | `21.3-repair-with-a-bounded-context` | `exec-bounded-repair-loop` | 4 | Attempt 1 fails verifier → distilled error snippet (not raw log dump) → attempt 2 succeeds or hits step ceiling & escalates |
| 14 | Agents | `22.2-typed-handoffs` | `exec-typed-agent-handoff` | 4 | Researcher emits typed artifact → schema & provenance check → worker receives bounded brief (no full transcript leak) → reviewer verifies |
| 15 | Engineering | `26.1-stateless-apis-and-conversation-state` | `exec-stateless-http-replay` | 4 | Turn 1 (`500` tokens) → Turn 2 (`800` tokens) → Turn 3 (`1,100` tokens) → immutable prefix hits provider cache |
| 16 | Engineering | `26.3-structured-outputs-and-constrained-decoding` | `exec-constrained-json-mask` | 4 | JSON Schema compiled to grammar state → illegal token logits masked to `-∞` → valid key/type emitted → guaranteed parseable object |
| 17 | Engineering | `27.5-bm25-hybrid-search-and-rrf` | `exec-hybrid-rrf-fusion` | 4 | User query → parallel BM25 lexical & dense vector top-k → Reciprocal Rank Fusion (`1/(k+r)`) → merged rerank list |
| 18 | Engineering | `28.2-baseline-rag-and-context-assembly` | `exec-rag-context-assembly` | 4 | Query → top-k retrieval & dedup → token-budgeted context packing with source IDs → grounded answer with citations |
| 19 | Engineering | `29.3-llm-as-a-judge-and-calibration` | `exec-judge-calibration-run` | 4 | Candidate output + rubric → pairwise/rubric judge score → human-labeled calibration check → bias-checked CI gate verdict |
| 20 | Engineering | `34.1-what-runs-where` | `exec-browser-tab-local-run` | 4 | Verified `browser-lab-facts.ts` flow: UI thread prompt → isolated Web Worker → cached 639 MB Qwen3-0.6B GGUF on WebGPU/WASM → zero-network token stream |
