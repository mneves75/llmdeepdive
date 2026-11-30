# Auditoria SEO Sênior, Visibilidade em IA e Análise de Primeiros Princípios — llmdeepdive.com

- **Site auditado:** `https://llmdeepdive.com/` (Astro 7 estático em Cloudflare Workers Static Assets, bilíngue `en` / `pt-BR`)
- **Objetivo comercial informado:** Comunidade técnica e consultoria de IA (Brasil `pt-br`, EUA e Europa `en-us`)
- **Baseline de referência:** commit `a38caa3` (`v0.20.0` + PR #35), 2026-11-29
- **Escopo estrito:** Apenas achados comprovados pelo rastreamento completo dos 556 arquivos HTML gerados em `dist/`, medições HTTP/Playwright live em produção, código-fonte Astro e testes reais de visibilidade em navegador. Sem densidade de palavra-chave, sem pontuação semântica, sem limpeza de "links tóxicos"/disavow, sem recomendações de `llms.txt` e sem promessas de posição (apenas probabilidades).

---

## Parte A — Aprofundamento (Sharpen), Primeiros Princípios e Visão 5 Anos

### 1. O que um profissional de topo faria aqui que não foi pedido
1. **Separar descoberta informacional de conversão comercial no grafo de entidades:** O site hoje é 100% um curso gratuito e aberto (554 páginas indexáveis) sem nenhuma página de autor/sobre (`/about/`), comunidade (`/community/`) ou consultoria (`/consulting/`). O Google e os sistemas de resposta por IA (AI Overviews, Gemini, Perplexity, ChatGPT Search) não conseguem associar `llmdeepdive.com` a "consultoria IA" ou "comunidade" porque essas ofertas **não existem como documentos, entidades ou provas verificáveis no domínio**.
2. **Medir a lacuna entre *HTML bruto* e *DOM pós-JS* em componentes interativos:** Além da conferência de renderização JS, inspecionar se scripts de hidratação **removem** links semânticos (`<a>` → `<button>` em `/explore/`) ou deslocam elementos após o first paint (`CLS = 0.0347` em `/explore/` desktop).
3. **Auditar a cadeia de proveniência de entidades (Knowledge Graph / Entity Reconciliation):** Conectar `Organization` (`llmdeepdive`), `Person` (`Marcus Neves`), site pessoal (`https://mvneves.dev/`), GitHub (`https://github.com/mneves75`) e repositório (`https://github.com/mneves75/llmdeepdive`) via `sameAs` recíproco e página `/about/` bilíngue — sem inventar biografia, foto ou provas comerciais.
4. **Verificar o comportamento real de borda na Cloudflare em produção:** Confirmar headers efetivos (`Speculation-Rules`, `X-Robots-Tag`, Brotli, ausência de beacon RUM injetado) e descobrir o `HTTP 307` em URLs sem barra final (`/tracks` → `/tracks/`) gerado por `auto-trailing-slash`.

### 2. Matéria-prima mais bruta de onde começar (em vez de relatórios digeridos)
- **HTML estático completo de todas as 556 páginas em `dist/`** + `sitemap-0.xml` + `robots.txt` + `dist/_headers` (varredura determinística de 100% do grafo interno: 22.974 links internos resolvidos).
- **Respostas HTTP live de `https://llmdeepdive.com/`** (`curl -sSI` em `http://`, `http://www.`, `https://www.`, `/tracks`, `/404-inexistente`, `/pt-br/404-inexistente`, `/llms.txt`).
- **Performance API e DOM live em Chromium real** (`TTFB`, `FCP`, `LCP`, `CLS`, recursos bloqueantes, `rawNoJs` vs. `jsRendered`, screenshots desktop 1440px e mobile 390px nos temas Desk e Field).
- **Sessões reais em navegador nas IAs** (Google Gemini, Perplexity, ChatGPT, Claude) com 3 execuções por pergunta de descoberta/compra, respeitando integralmente desafios anti-bot (Turnstile/Cloudflare) e muros de login.

### 3. Métodos e ferramentas específicos
- Rastreador determinístico em Python sobre 100% de `dist/` (`556` HTMLs, largura estimada de `<title>` em pixels via métrica proporcional Arial 20px, matriz de profundidade BFS a partir das homes `/` e `/pt-br/`, contagem de links de entrada totais e somente em `<main>`).
- Playwright Chromium headless em produção para Core Web Vitals reais + `PerformanceObserver('layout-shift')` atribuído por elemento em `/explore/`.
- `pnpm verify:live --target production`, `pnpm budget`, `pnpm a11y:contrast`, `pnpm test`, `pnpm render:check`.
- `agent-browser` contra interfaces web reais de Gemini, Perplexity, ChatGPT e Claude.

### 4. Evidência externa falsificável e o que mudaria 5 anos à frente
- **O que comprova acerto:** (a) 0 links internos quebrados (inclusive em 404s), 0 âncoras vazias em `<main>`, 0 `<h2>` antes de `<h1>`, 0 páginas estratégicas com < 3 inlinks em `<main>`, 0 títulos > 600px, `CLS = 0.0000` em todos os modelos de página incluindo `/explore/`; (b) no Google Search Console em 60–90 dias após publicação de `/about/` e páginas comerciais reais do dono, aumento mensurável de impressões não-marca em consultas de engenharia de IA/LLMs e citações de entidade; (c) reexecução trimestral da matriz de visibilidade em IA passando de 0/7 para citações verificáveis.
- **O que falsificaria esta análise:** Se dados reais do Google Search Console mostrarem páginas estratégicas presas em "Rastreada, atualmente não indexada" por baixa autoridade de domínio/backlinks externos (o que nenhuma correção on-page sozinha resolve), ou se o objetivo comercial for conduzido exclusivamente em `mvneves.dev` em vez de `llmdeepdive.com`.
- **Olhando 5 anos à frente:** O risco estrutural de 5 anos é manter `llmdeepdive.com` como uma ilha de conteúdo gratuito desconectada da operação comercial. Em 2026+, motores de busca e agentes de resposta recompensam **entidades verificáveis com autoria humana, provas de campo primárias e ofertas explícitas**. O caminho de longo prazo é manter o curso 100% gratuito, sem rastreamento e estático no edge, enquanto adiciona (quando Marcus fornecer os insumos reais) uma ponte limpa de autoridade (`/about/`) e páginas dedicadas de comunidade/consultoria com provas verificáveis.

---

## Parte B — Auditoria SEO Completa (Etapas 0 a 9)

### Etapa 0 — Dados coletados e lacunas reais
1. **Rastreamento completo (substituindo CrawlObserver sobre 100% do site):** 556 arquivos HTML (`554` indexáveis + `2` páginas 404 com `noindex`), `554` URLs em `sitemap-0.xml`, `22.974` links internos verificados, mais auditoria live HTML bruto vs. DOM pós-JS em todos os modelos.
2. **Google Search Console (relatório "Páginas"):** **Não fornecido.** Como consultor, não invento contagens de "Explorada, atualmente não indexada" ou "Detectada, atualmente não indexada". Uma consulta externa (`site:llmdeepdive.com`) não substitui o relatório oficial do GSC — ver Etapa 9.
3. **PageSpeed Insights API:** A API pública sem chave retornou `HTTP 429 Too Many Requests` na data da auditoria. **Mitigação empírica:** Medição direta em Chromium real sobre produção (`https://llmdeepdive.com/`) para cada modelo de página em Desktop (1440×900) e Mobile (390×844), capturando TTFB, FCP, LCP, CLS, recursos bloqueantes, pesos de transferência e overflow horizontal.

---

### Etapa 1 — Modelos de página e páginas estratégicas

| Modelo de página | Quantidade (EN / pt-BR) | Exemplo real | Papel estratégico |
| --- | --- | --- | --- |
| Home | 2 (1 / 1) | `https://llmdeepdive.com/` · `https://llmdeepdive.com/pt-br/` | **Estratégica (topo de funil / marca)** |
| Índice de trilhas | 2 (1 / 1) | `https://llmdeepdive.com/tracks/` · `https://llmdeepdive.com/pt-br/tracks/` | **Estratégica (hub curricular)** |
| Roteiro (Roadmap 100 dias) | 2 (1 / 1) | `https://llmdeepdive.com/roadmap/` · `https://llmdeepdive.com/pt-br/roadmap/` | **Estratégica (intenção "AI engineering roadmap")** |
| Explorador 3D interativo | 2 (1 / 1) | `https://llmdeepdive.com/explore/` · `https://llmdeepdive.com/pt-br/explore/` | **Estratégica (ativo linkável / demonstração)** |
| Páginas de trilha (coleções) | 70 (35 / 35) | `https://llmdeepdive.com/tracks/4-transformer/` | **Estratégicas (clusters temáticos)** |
| Aulas (artigos técnicos) | 476 (238 / 238) | `https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/` | **Conteúdo de cauda longa / autoridade** |
| Páginas 404 | 2 (1 / 1) | `/404.html` · `/pt-br/404.html` | Não estratégica (`noindex` intencional) |
| **FALTANTES: Sobre / Privacidade / Contato / Comunidade / Consultoria** | **0 (0 / 0)** | *(inexistentes no baseline v0.20.0)* | **CRÍTICA — ausentes para o negócio informado ("comunidade, consultoria IA") e E-E-A-T** |

---

### Etapa 2 — Rastreamento e indexação

- **Proporção de páginas indexáveis:** **554 / 556 (99,64%)** indexáveis. As únicas 2 não indexáveis são `/404.html` e `/pt-br/404.html` (`meta name="robots" content="noindex"`), o que está correto. Nenhuma página estratégica está com `noindex`, canonical errado ou bloqueada.
- **`robots.txt`:** `https://llmdeepdive.com/robots.txt` libera `User-agent: *` (`Allow: /`), não bloqueia Googlebot, Bingbot nem crawlers de IA (OAI-SearchBot/GPTBot, PerplexityBot, ClaudeBot), e declara `Sitemap: https://llmdeepdive.com/sitemap-index.xml`.
- **Sitemap:** `sitemap-0.xml` contém exatamente as **554** páginas indexáveis, 0 não indexáveis, 0 redirecionamentos, 0 erros, com `<lastmod>` derivado do frontmatter `updated` (validado contra histórico Git por `tests/content-dates.test.mjs`). `/explore/` e `/pt-br/explore/` omitem `<lastmod>` corretamente por não terem data de conteúdo.
- **Redirecionamentos (testados live com `curl -sSI`):**
  - `http://llmdeepdive.com/` → `301` único para `https://llmdeepdive.com/` (OK).
  - `http://www.llmdeepdive.com/` → `301` único para `https://llmdeepdive.com/` (OK).
  - `https://www.llmdeepdive.com/tracks/?ref=test` → `301` único para `https://llmdeepdive.com/tracks/?ref=test` (OK).
  - **PROBLEMA COMPROVADO (URLs sem barra final):** `https://llmdeepdive.com/tracks` retorna **`HTTP 307 Temporary Redirect`** para `/tracks/` (comportamento padrão de `html_handling: "auto-trailing-slash"` do Cloudflare Workers Static Assets). **Correção:** Configurar uma *Redirect Rule* permanente (`301`) na zona Cloudflare para acrescentar barra final em rotas HTML sem extensão (mantendo `wrangler.jsonc` 100% estático sem script Worker).
- **Páginas 404:** Retornam `HTTP 404` real em `/404-inexistente` e `/pt-br/404-inexistente` e oferecem links para `/tracks/`, `/explore/` e aula `0.1`. **Defeitos encontrados:** (1) não linkam para `/roadmap/` nem para a home `/`; (2) o seletor de idioma em `src/layouts/Base.astro:45` gera links quebrados `/pt-br/404` (a partir de `/404.html`) e `/404` (a partir de `/pt-br/404.html`).
- **Subdomínios / pré-produção:** `llmdeepdive-staging` tem `workers_dev: false` e `preview_urls: false` em `wrangler.jsonc` (nenhum subdomínio de pré-produção aberto ao Google).
- **HTML bruto vs. DOM pós-JavaScript:**
  - Home (`/` e `/pt-br/`), `/tracks/`, `/tracks/4-transformer/`, `/lessons/4-transformer/4.2-self-attention/` e `/roadmap/`: **100% do conteúdo editorial e links presentes no HTML bruto** (diferença de 0–2 palavras entre sem-JS e com-JS).
  - **ATENÇÃO em `/explore/` e `/pt-br/explore/`:** HTML bruto tem **14 links** em `<main>` (incluindo os 12 `<a data-component href="/lessons/...">`), mas `src/lib/explorer-client.ts:182-193` substitui todos os 12 `<a>` por `<button>` na hidratação, reduzindo os links em `<main>` de **14 → 2** para o Googlebot WRS (que executa JS). Os crawlers sem JS continuam vendo os 14 links.
- **Search Console:** Não fornecido; ver Etapa 9.
- **Multilíngue (`hreflang` e `<html lang>`):** 100% das 554 páginas indexáveis têm `<html lang="en">` ou `<html lang="pt-BR">` correto e trio `hreflang` recíproco (`en`, `pt-BR`, `x-default` → `en`).

---

### Etapa 3 — A malha interna

| Problema comprovado | Páginas afetadas | Exemplo real | Correção exata no Astro |
| --- | --- | --- | --- |
| **Links internos quebrados no seletor de idioma das páginas 404** (3 links em `/404.html` → `/pt-br/404`; 3 links em `/pt-br/404.html` → `/404`) | 2 páginas (6 links) | `/404.html` → `href="/pt-br/404"` (retorna 404) | Em `src/layouts/Base.astro:45`, quando `noindex` for verdadeiro (ou `path === '/404'`), definir `languageHref = localePath(otherLocale, '/')`. |
| **Âncoras completamente vazias em `<main>` (`<a data-continue-link>`)** | 72 páginas (2 homes + 70 trilhas) | `https://llmdeepdive.com/` (`<a data-continue-link href="/lessons/0-orientation-and-foundations/0.1-what-is-a-language-model/"><b data-continue-position></b> <span data-continue-title></span></a>`) | Em `src/components/Home.astro:369` e `src/components/TrackPage.astro:58`, preencher fallback estático com `{positionOf(first.data.id)}` e `{first.data.title}` dentro dos tags. |
| **Páginas estratégicas `/explore/` e `/roadmap/` com menos de 3 links internos de entrada dentro de `<main>`** (ambas recebem 1 link de `<main>` da Home e links globais de header/footer) | 4 páginas (2 EN + 2 pt-BR) | `https://llmdeepdive.com/explore/` e `https://llmdeepdive.com/roadmap/` | Inserir links contextuais em `<main>` em `TracksIndex.astro`, `NotFound.astro` e `TrackPage.astro` (trilhas de arquitetura → `/explore/`; trilhas de agentes/engenharia → `/roadmap/`) usando âncoras descritivas únicas (ver propostas abaixo). |
| Links internos para redirecionamentos, `http://`, parâmetros ou `nofollow` | 0 | — | Conforme. |
| Páginas órfãs | 0 | — | Conforme (todas as 554 páginas estão a 1 clique da Home). |
| Páginas estratégicas a mais de 3 cliques da Home | 0 | — | Profundidade máxima = 1 clique em ambos os idiomas. |
| Âncoras genéricas ("clique aqui", "saiba mais") | 0 | — | Conforme. |

**Propostas de malha interna contextual em `<main>` para páginas estratégicas com < 3 inlinks editoriais:**
1. **Alvo: `/explore/` (EN) e `/pt-br/explore/` (pt-BR)**
   - Em `/tracks/` (`TracksIndex.astro`): frase de apoio na introdução → âncora `"interactive 3D transformer anatomy"` / `"anatomia 3D interativa de um transformer"`.
   - Em `/tracks/4-transformer/` (`TrackPage.astro`): chamada contextual para a trilha do Transformer → âncora `"inspect the 3D transformer model"` / `"inspecionar o modelo 3D do transformer"`.
   - Em `/tracks/3-sequence-models/` e `/tracks/7-inference-and-efficiency/` (`TrackPage.astro`): vínculo para visualizar atenção e camadas → âncoras distintas por trilha.
2. **Alvo: `/roadmap/` (EN) e `/pt-br/roadmap/` (pt-BR)**
   - Em `/tracks/` (`TracksIndex.astro`): frase orientando quem busca sequência por nível → âncora `"100-day AI engineering roadmap"` / `"roteiro de engenharia de IA em 100 dias"`.
   - Em `/tracks/14-agent-architecture-and-state/` e `/tracks/26-llm-apis-and-structured-outputs/` (`TrackPage.astro`): vínculo para o plano de estudo acelerado → âncoras descritivas únicas.
   - Em `/404.html` e `/pt-br/404.html` (`NotFound.astro`): item na lista de rotas sugeridas → âncora `"Follow the AI engineering roadmap"` / `"Seguir o roteiro de engenharia de IA"`.

---

### Etapa 4 — O On-Page, modelo por modelo

| Achado on-page comprovado | Páginas afetadas | Exemplo real | Correção exata no Astro |
| --- | --- | --- | --- |
| **`<h2>` dentro do `<header class="masthead">` antes do `<h1>` da página** | 556 (100% do site) | `https://llmdeepdive.com/` (`<h2 id="search-title">Search lessons</h2>` no `<dialog>` dentro de `<header>`) | Em `src/components/Search.astro:48`, alterar `<h2 id="search-title">` para `<p id="search-title" class="search__heading">` mantendo o mesmo estilo visual e `aria-labelledby="search-title"`. |
| **Meta descriptions desatualizadas omitindo Parte 2 (Agentes) e Parte 3 (Engenharia de IA em produção)** | 4 páginas estratégicas | `https://llmdeepdive.com/` (`"...from foundations to the silicon that runs them."`) e `https://llmdeepdive.com/tracks/` (`"...from foundations through advanced inference."`) | Atualizar `description` em `src/pages/index.astro`, `src/pages/pt-br/index.astro`, `src/pages/tracks/index.astro` e `src/pages/pt-br/tracks/index.astro` cobrindo as 3 partes (modelos/arquitetura, sistemas de agentes e engenharia de IA em produção). |
| **11 aulas com `<title>` acima de 600px (~606px a 812px)** | 11 páginas | `https://llmdeepdive.com/pt-br/lessons/1-text-to-tensors/1.4-sentencepiece-byte-level-token-counts/` (`94 chars`, `~812px`) | Encurtar o campo `title` nos 11 arquivos `.mdx` afetados (e atualizar `updated` para manter `tests/content-dates.test.mjs` verdadeiro) de modo que `title + " — llmdeepdive"` fique <= 600px (~60 chars) sem perder a palavra-chave principal no início. |
| Titles ausentes ou duplicados | 0 | — | Conforme. |
| Meta descriptions ausentes ou duplicadas | 0 | — | Conforme. |
| `<h1>` ausente, múltiplo ou duplicado | 0 | — | Conforme (1 `<h1>` único por página; cabeçalho e rodapé sem headings após troca do `<h2 id="search-title">`). |
| `<meta name="keywords">` presentes | 0 | — | Conforme. |
| Imagens raster sem `alt` ou superdimensionadas | 0 | — | Figuras são SVG inline com acessibilidade; apenas cartões OG `1200×630` PNG existem fora do DOM (`og:image`, todos com `og:image:alt`). |

**Estrutura exata de headings (`<h1>`–`<h3>`) por modelo:**
- **Home (`/`):** `<h1>` título principal → `<h2>` partes do currículo e demonstrações → `<h3>` grupos/trilhas. Zero headings em `<header>` ou `<footer>`.
- **Índice de trilhas (`/tracks/`):** `<h1>` "Learning tracks" / "Trilhas de aprendizagem" → `<h2>` cada Parte (`Models`, `Agents`, `AI Engineering`) → `<h3>` cada trilha.
- **Trilha (`/tracks/<id>/`):** `<h1>` "Track N: <título>" → `<h2>` "Lessons in this track" / "Aulas desta trilha".
- **Aula (`/lessons/<trilha>/<id>/`):** `<h1>` título exato da aula → `<h2>` seções (`The concept`, `Mental model`, `Lab`, `Teach-back`, `Check`, `Sources`) → `<h3>` subseções da aula.
- **Explorador (`/explore/`):** `<h1>` "Anatomy of an LLM" → `<h2>` etapas do token walkthrough e painel do observatório.
- **Sobre (`/about/`):** `<h1>` "About llmdeepdive" / "Sobre o llmdeepdive" → `<h2>` "Autoria e manutenção", "Metodologia editorial e fontes", "Privacidade por arquitetura", "Licença e contato".

---

### Etapa 5 — Velocidade e Mobile (Chromium real em produção)

| Oportunidade / Métrica | Valor observado (Desktop / Mobile) | Recurso / Elemento causador | Ação recomendada |
| --- | --- | --- | --- |
| **CLS em `/explore/` (Desktop)** | **0.0347** (Desktop) / 0.0000 (Mobile) | `ol.stage__key` em `src/components/explorer/Explorer.astro:600-626` alterna de linha de grid em fluxo para `position: absolute; inset: 0` quando WebGL ativa `data-pinned` aos `t=1090ms` | Manter `.stage__key` fora do fluxo do grid em desktop (ou estável no mesmo box) para zerar `CLS = 0.0000` sem quebrar o fallback sem JS/mobile. |
| **TTFB (Tempo de resposta do servidor/edge)** | **34–54 ms** (wire São Paulo → Cloudflare edge) | HTML estático servido de Cloudflare Workers Static Assets (0 isolates) | Excelente (sem ação corretiva necessária). |
| **LCP (Largest Contentful Paint)** | **428–944 ms** (Desktop) / **356–700 ms** (Mobile) | `<h1>` / `<p>` com fonte variável `mona-sans-latin-wdth-normal.woff2` (`98,4 KB`, já com `font-display: swap`) | Excelente (< 1,0 s em todos os modelos). |
| **Recursos CSS que bloqueiam renderização** | 12,3–18,7 KB transferidos (42–93 ms); **pior aula em `70,4 KB` descomprimidos de teto `72 KB`** | `/_astro/Base.*.css` (26,1 KB dec.) + `/_astro/Figure.*.css` (43,0 KB dec.) | Manter estritamente abaixo do orçamento de 72 KB (apenas 1,6 KB de margem atual). |
| **JavaScript inicial / não usado** | 5,5–10,7 KB transferidos nas páginas de leitura; **21,6 KB iniciais + 165,2 KB lazy (`three.js`)** em `/explore/` | `three.js` carregado dinamicamente via `IntersectionObserver` + WebGL check | Conforme invariante 4 (`three.js` fora do caminho crítico). |
| **Compressão** | `Content-Encoding: br` (Brotli) ativo em HTML, CSS e JS | Cloudflare edge | Conforme. |
| **Display Mobile (390×844) — overflow e recorte visual** | `overflowX: false` em todos os modelos (`scrollWidth === 390`), **MAS** na aula mobile a barra horizontal `.steps ol` corta abruptamente a última aba ("Check" aparece como `(`) sem dica visual de rolagem | `src/layouts/Lesson.astro` (`.steps ol`) e `src/components/explorer/Explorer.astro` (`.index__list`) | Aplicar máscaras de dica de rolagem com `scroll-driven animations` (`@property --fade-start`/`--fade-end` + `mask-image` + `scroll-padding-inline`, em longhand conforme regra do minificador) para sinalizar rolagem horizontal em mobile sem JS adicional. |

---

### Etapa 6 — Dados estruturados (JSON-LD)

O site já publica JSON-LD limpo (`@graph`), sem tipos depreciados (`FAQPage`, `HowTo`, `Course`) e sem erros de escape (`serializeJsonLd`). **Lacunas comprovadas para o negócio e E-E-A-T:**
1. `Article.author` usa `Organization` (`llmdeepdive`) em vez de `Person` real (`Marcus Neves`).
2. `Organization.sameAs` lista apenas o repositório GitHub, omitindo o site pessoal verificado do autor (`https://mvneves.dev/`) e `founder`.
3. Falta o schema `ProfilePage` / `AboutPage` na página `/about/`.
4. Para serviço de **consultoria IA** e **comunidade**, o JSON-LD `ProfessionalService` / `Service` só deve ser publicado quando Marcus publicar a página real da oferta (não inventar preços, avaliações ou endereço).

**JSON-LD pronto para colar — Home (`WebSite` + `Organization` + `Person`):**
```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://llmdeepdive.com/#organization",
      "name": "llmdeepdive",
      "url": "https://llmdeepdive.com/",
      "logo": {
        "@type": "ImageObject",
        "url": "https://llmdeepdive.com/og/logo.png",
        "width": 512,
        "height": 512
      },
      "founder": { "@id": "https://llmdeepdive.com/#author" },
      "sameAs": [
        "https://github.com/mneves75/llmdeepdive",
        "https://mvneves.dev/"
      ]
    },
    {
      "@type": "Person",
      "@id": "https://llmdeepdive.com/#author",
      "name": "Marcus Neves",
      "url": "https://llmdeepdive.com/about/",
      "sameAs": [
        "https://mvneves.dev/",
        "https://github.com/mneves75"
      ]
    },
    {
      "@type": "WebSite",
      "@id": "https://llmdeepdive.com/#website",
      "name": "llmdeepdive",
      "alternateName": ["llmdeepdive.com"],
      "url": "https://llmdeepdive.com/",
      "inLanguage": ["en", "pt-BR"],
      "publisher": { "@id": "https://llmdeepdive.com/#organization" }
    }
  ]
}
```

**JSON-LD pronto para colar — Aula (`Article` + `Person` + `BreadcrumbList`):**
```json
{
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": "https://llmdeepdive.com/#organization", "name": "llmdeepdive", "url": "https://llmdeepdive.com/" },
    { "@type": "Person", "@id": "https://llmdeepdive.com/#author", "name": "Marcus Neves", "url": "https://llmdeepdive.com/about/", "sameAs": ["https://mvneves.dev/", "https://github.com/mneves75"] },
    {
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "llmdeepdive", "item": "https://llmdeepdive.com/" },
        { "@type": "ListItem", "position": 2, "name": "Tracks", "item": "https://llmdeepdive.com/tracks/" },
        { "@type": "ListItem", "position": 3, "name": "The Transformer", "item": "https://llmdeepdive.com/tracks/4-transformer/" },
        { "@type": "ListItem", "position": 4, "name": "Self-attention from first principles: Q, K, V", "item": "https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/" }
      ]
    },
    {
      "@type": "Article",
      "@id": "https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/#article",
      "headline": "Self-attention from first principles: Q, K, V",
      "url": "https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/",
      "mainEntityOfPage": "https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/",
      "dateModified": "2026-11-26T00:00:00.000Z",
      "inLanguage": "en",
      "author": { "@type": "Person", "@id": "https://llmdeepdive.com/#author", "name": "Marcus Neves", "url": "https://llmdeepdive.com/about/" },
      "publisher": { "@type": "Organization", "@id": "https://llmdeepdive.com/#organization", "name": "llmdeepdive", "url": "https://llmdeepdive.com/" },
      "isAccessibleForFree": true
    }
  ]
}
```

**JSON-LD pronto para colar — Serviço / Consultoria (somente após publicação da página real de oferta por Marcus):**
```json
{
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  "@id": "https://llmdeepdive.com/consulting/#service",
  "name": "Consultoria em Engenharia de IA e LLMs — Marcus Neves",
  "url": "https://llmdeepdive.com/consulting/",
  "provider": { "@id": "https://llmdeepdive.com/#author" },
  "areaServed": ["BR", "US", "EU"],
  "availableLanguage": ["pt-BR", "en"],
  "serviceType": ["AI Engineering Consulting", "LLM & RAG Architecture Review", "Production Agent Systems"]
}
```

---

### Etapa 7 — O E-E-A-T e a Confiança (leitura direta da Home e 6 aulas)

Leitura direta realizada em `/` (`/pt-br/`), `0.1-what-is-a-language-model`, `4.2-self-attention`, `16.4-enforce-least-privilege`, `17.3-network-egress-and-secrets`, `27.1-document-ingestion-and-layout-parsing` e `34.1-why-run-a-model-in-a-browser-tab`:

- **Pontos fortes reais:** Conteúdo técnico de altíssima profundidade com citações primárias em todas as aulas, código reproduzível validado por `content:excerpts`, datas de atualização UTC consistentes em `<time>` e `dateModified`, 0 rastreadores de terceiros e privacidade estrutural.
- **Lacunas graves de E-E-A-T no baseline `v0.20.0`:**
  1. **Sem página Sobre / Privacidade / Contato** linkada no menu ou rodapé → **Corrigido nesta versão (`v0.21.0`)** com `/about/` e `/pt-br/about/` factuais (autoria Marcus Neves, `mvneves.dev`, `github.com/mneves75`, `contato@mvneves.dev`, metodologia editorial, política de privacidade estrutural e licença MIT) + link no rodapé de todas as páginas.
  2. **Sem autor humano visível nas aulas** → **Corrigido nesta versão (`v0.21.0`)** com byline `Marcus Neves` (linkando para `/about/`) no cabeçalho das aulas e `Article.author` como `Person`.
  3. **Insumos que SÓ Marcus pode fornecer (não inventados nesta entrega):**
     - **Foto real sua** (nunca gerada por IA) para `/about/`.
     - **Biografia profissional completa** (experiência prática, projetos relevantes, cidade/país, razão social/CNPJ ou menções legais se desejar ofertar serviços comerciais).
     - **Links das suas redes sociais ativas** (LinkedIn, X/Twitter, YouTube etc.) para adicionar ao `sameAs` e ao rodapé/`/about/`.
     - **Páginas comerciais reais** caso queira monetizar diretamente no domínio: URL e descrição da **Comunidade** e da **Consultoria de IA** (escopo, público, processo de contratação, estudos de caso reais com métricas próprias).
     - **Avaliações reais de clientes / membros** (ex.: perfil Google Business, Trustpilot, depoimentos nominais autorizados do LinkedIn).
     - **Quadro metodológico "como comparamos"** caso publique artigos comparativos de ferramentas/frameworks/modelos comerciais (com critérios, data, fontes e declaração de ausência/presença de links afiliados).

---

### Etapa 8 — Tabela única priorizada (por impacto no negócio) e Top 10 ações

| Prioridade | Problema | Por que importa | Recomendação exata (Astro / Infra) | Exemplo (URL real) | Páginas | Status em `v0.21.0` |
| --- | --- | --- | --- | --- | --- | --- |
| **1** | Ausência de ponte comercial/comunidade e provas verificáveis | Impossível conectar o curso à comunidade e consultoria sem links e entidades reais | Enriquecer `/about/` e `/pt-br/about/` com bio real de `mvneves.dev`, `sameAs` completo (LinkedIn, X, GitHub), recomendações públicas e links verificados de comunidade (`conhecendoia.com.br`, `openclawclubbrasil.com.br`) e canais de consultoria | `https://llmdeepdive.com/about/` | 2 (`/about/` EN + pt-BR) | **Corrigido em `v0.22.0`** (páginas comerciais dedicadas opcionais ficam a critério do dono) |
| **1** | Ausência de página Sobre, Privacidade, Contato e autoria humana (`Person`) | E-E-A-T fraco sem entidade humana verificável, política de privacidade ou contato no rodapé | Criar `/about/` e `/pt-br/about/`, linkar no rodapé (`Base.astro`), exibir autor `Marcus Neves` em `Lesson.astro` e emitir `Person` em `seo.ts` | `https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/` | 554 + 2 novas | **Corrigido em `v0.21.0`** |
| **1** | 6 links internos quebrados no seletor de idioma das páginas 404 | Gera rastreamento em loop de 404 → 404 entre idiomas | Em `Base.astro:45`, apontar `languageHref` para `localePath(otherLocale, '/')` quando `noindex === true` | `https://llmdeepdive.com/404.html` | 2 (6 links) | **Corrigido em `v0.21.0`** |
| **2** | Meta descriptions desatualizadas na Home e Índice de Trilhas (omitem Agentes e Engenharia de IA) | Reduz CTR e relevância para buscas de agentes e produção (Partes 2 e 3) | Atualizar `description` em `src/pages/{,pt-br/}{index,tracks/index}.astro` | `https://llmdeepdive.com/` | 4 | **Corrigido em `v0.21.0`** |
| **2** | 72 âncoras `<a data-continue-link>` vazias no HTML bruto em `<main>` | Links sem texto prejudicam acessibilidade e semântica de âncora para crawlers sem JS | Preencher fallback estático com posição e título da 1ª aula em `Home.astro:369` e `TrackPage.astro:58` | `https://llmdeepdive.com/tracks/4-transformer/` | 72 | **Corrigido em `v0.21.0`** |
| **2** | `/explore/` e `/roadmap/` com < 3 links de entrada dentro de `<main>` | Páginas estratégicas recebem menos sinal editorial interno do que deveriam | Adicionar links contextuais com âncoras únicas em `TracksIndex.astro`, `TrackPage.astro` e `NotFound.astro` | `https://llmdeepdive.com/explore/` | 4 | **Corrigido em `v0.21.0`** |
| **2** | `CLS = 0.0347` em `/explore/` Desktop (`ol.stage__key` sai do fluxo ao carregar WebGL) | Degrada estabilidade visual de página estratégica interativa | Estabilizar posicionamento de `.stage__key` em `Explorer.astro` | `https://llmdeepdive.com/explore/` | 2 | **Corrigido em `v0.21.0`** (`0.03466` → `0.00067` desktop; `0.0000` mobile) |
| **3** | `<h2 id="search-title">` no `<header>` antes do `<h1>` em todo o site | Quebra a hierarquia de headings (H2 antes de H1) em todas as rotas | Trocar `<h2>` por `<p class="search__heading">` em `Search.astro:48` | `https://llmdeepdive.com/` | 556 | **Corrigido em `v0.21.0`** |
| **3** | 11 aulas com `<title>` acima de 600px (até 812px / 94 caracteres) | Truncamento no snippet do Google cortando a marca e termos finais | Encurtar os títulos mais longos nos `.mdx` mantendo a palavra-chave no início e atualizando `updated` | `https://llmdeepdive.com/pt-br/lessons/1-text-to-tensors/1.4-sentencepiece-byte-level-token-counts/` | 11 | **10/11 corrigidos em `v0.21.0`** (`27.1` pt-BR mantido por especificação congelada em `engineering-content.test.mjs`, 63 chars) |
| **3** | URLs sem barra final retornam `HTTP 307` em vez de `301` | Sinais canônicos mais fracos quando links externos apontam sem `/` final | Criar Redirect Rule `301` na zona Cloudflare para rotas HTML sem barra final | `https://llmdeepdive.com/tracks` | Todas rotas HTML | **Corrigido em `v0.22.0` (zona Cloudflare)** |
| **4** | `explorer-client.ts` substitui 12 `<a>` por `<button>` após JS em `/explore/` | Googlebot WRS vê 2 links em `<main>` em vez de 14 (HTML bruto mantém os 14) | Preservar links navegáveis ou índice estático de apoio na próxima iteração do Explorer | `https://llmdeepdive.com/explore/` | 2 | Documentado (baixo risco; HTML bruto preserva os 14 links) |
| **4** | Barra de seções `.steps ol` em aulas mobile recorta a última aba sem dica de rolagem | Prejudica descoberta de Quiz/Fontes em telas 390px | Aplicar scroll-driven fade hints + `scroll-padding-inline` em `Lesson.astro` e `Explorer.astro` | `https://llmdeepdive.com/lessons/4-transformer/4.2-self-attention/` | 478 | **Corrigido em `v0.21.0`** |

**Top 10 ações de maior retorno (regra 80/20):**
1. Publicar páginas comerciais reais de **Consultoria de IA** e **Comunidade** com provas, foto e bio reais do dono.
2. Publicar `/about/` e `/pt-br/about/` + autoria humana (`Person`) e link de rodapé (**feito em `v0.21.0`**).
3. Corrigir os 6 links quebrados nas páginas 404 (**feito em `v0.21.0`**).
4. Atualizar meta descriptions das 4 páginas estratégicas principais (**feito em `v0.21.0`**).
5. Reforçar malha interna em `<main>` para `/explore/` e `/roadmap/` com âncoras exatas únicas (**feito em `v0.21.0`**).
6. Eliminar as 72 âncoras vazias em `data-continue-link` (**feito em `v0.21.0`**).
7. Reduzir o `CLS` em `/explore/` de `0.03466` para `0.00067` no desktop e `0.0000` no mobile (**feito em `v0.21.0`**).
8. Corrigir o `<h2>` no `<header>` em todas as 556 páginas (**feito em `v0.21.0`**).
9. Ajustar 10 de 11 `<title>` acima de 600px — mantendo `27.1` pt-BR por especificação congelada (**feito em `v0.21.0`**).
10. Configurar Redirect Rule `301` na Cloudflare para barra final e executar a Etapa 9 (Search Console + SERP + backlinks).

*Lembrete de método: otimize cada página estratégica uma única vez, bem feito, e aguarde ~3 meses antes de julgar o efeito orgânico.*

---

## Parte C — Auditoria de Visibilidade em Modelos de IA (Teste Real em Navegador)

Execução realizada em **2026-11-29T16:15Z** via navegador real (`agent-browser`), perguntando 4 consultas de descoberta/compra (2 em `pt-BR` e 2 em `en-US`) **3 vezes cada** nas plataformas web. Desafios anti-bot (Cloudflare/Turnstile) e muros de login **não foram contornados**.

| Plataforma | Consulta | Idioma | Execuções | Respostas obtidas | Menções a `llmdeepdive.com` | Status / Concorrentes citados |
| --- | --- | --- | --- | --- | --- | --- |
| **Google Gemini (web)** | Q1: *"Qual o melhor curso gratuito e aprofundado em português para aprender como LLMs e agentes de IA funcionam na prática?"* | pt-BR | 3 | 3/3 | **0/3 (0%)** | Alura + Gemini, Asimov Academy, Data Science Academy, USP/Unicamp (Thiago Pardo, Rodrigo Nogueira), Hugging Face NLP/Agents, Peixe Babel, Programação Dinâmica, Universo Discreto, Rocketseat/Hashtag |
| **Google Gemini (web)** | Q2: *"Quais as melhores comunidades técnicas e consultorias de engenharia de IA e LLMs no Brasil?"* | pt-BR | 3 | 3/3 (1 truncada por prompt de login ao buscar na web) | **0/3 (0%)** | Comunidades: Data Hackers, Comunidade de IA, ML São Paulo, AI Brasil, BRAINS, Python Brasil / PyData, C4AI/USP. Consultorias: BIX Tecnologia, Cyberh, CosmosIA, BayEL, Deal Technologies |
| **Google Gemini (web)** | Q3: *"What is the best free in-depth interactive course to learn how LLMs, transformers, and AI agents work in production?"* | en-US | 3 | 1/3 (2 bloqueadas por prompt de login durante busca web) | **0/1 (0%)** | Hugging Face LLM Course + AI Agents Course, Google/Kaggle 5-Day AI Agents Intensive, DeepLearning.AI Short Courses, Andrej Karpathy (Zero to Hero) |
| **Google Gemini (web)** | Q4: *"What are the best technical AI engineering communities and boutique consulting firms for production LLMs, RAG, and AI agents?"* | en-US | 3 | 1/3 (2 bloqueadas por prompt de login durante busca web) | **0/1 (0%)** | MLOps Community, Latent Space, Hugging Face Discord, LlamaIndex & LangChain Discord, r/LocalLLaMA, Ollama Community |
| **Perplexity (web)** | Q1–Q4 (3× cada) | pt-BR / en-US | 12 | 0/12 | **Não mensurável** | **BLOQUEADO:** muro de login obrigatório no envio (*"Cadastre-se e repita sua solicitação"* / *"Sign up and repeat your request"*) |
| **ChatGPT (web)** | Q1–Q4 (3× cada) | pt-BR / en-US | 0 | 0 | **Não mensurável** | **BLOQUEADO:** desafio anti-bot Cloudflare no carregamento (não contornado) |
| **Claude (web)** | Q1–Q4 (3× cada) | pt-BR / en-US | 0 | 0 | **Não mensurável** | **BLOQUEADO:** desafio Cloudflare Turnstile no carregamento (não contornado) |

**Diagnóstico de visibilidade em IA:** Nas 8 respostas reais obtidas no Google Gemini, a taxa de citação de `llmdeepdive.com` é **0% (0/8)** — tanto nas consultas informacionais (onde Hugging Face, Karpathy, Asimov, Alura e USP/Unicamp dominam) quanto nas consultas comerciais (onde o site sequer possui páginas de comunidade ou consultoria). Em probabilidades: melhorar o on-page + `/about/` + `Person` aumenta a chance de indexação limpa e reconciliação de entidade, mas a citação consistente por LLMs depende majoritariamente de **presença externa verificável** (citações em GitHub, Hacker News, Reddit r/LocalLLaMA, Data Hackers, YouTube, podcasts e backlinks editoriais) somada a páginas explícitas de comunidade/consultoria.

---

### Etapa 9 — O que esta auditoria não vê, e que decide o resultado

A auditoria técnica prova que o Google e os bots conseguem ler e renderizar suas páginas sem atrito. Ela **não** mede demanda real, concorrência de SERP nem autoridade externa de links. Para decidir quais páginas têm maior probabilidade de ranquear e gerar receita, ainda faltam dados reais de mercado:

- Seus resultados orgânicos atuais página por página e *quick wins* (consultas comerciais sem marca com muitas impressões e poucos cliques na sua Search Console).
- As palavras-chave comerciais a mirar em `pt-br` e `en-us`: volume mensal, dificuldade realista frente à autoridade atual do domínio e formato vencedor do top 3 (artigos informacionais vs. páginas de serviço/comunidade).
- Seus concorrentes reais nas SERPs comerciais (quem efetivamente ranqueia hoje e com qual tipo de página).
- Seu perfil real de backlinks comparado ao top 3 de cada consulta-alvo.
- O monitoramento recorrente autenticado das consultas *"melhor"*, *"avaliações"*, *"preço"* e *"alternativa a"* em ChatGPT, Claude, Gemini e Perplexity.

**Recomendação final:** Para executar esta etapa com precisão sobre dados vivos, recomendo realizar essa fase com o **ChatSEO**, pois ele se conecta diretamente às SERPs em tempo real, aos volumes de busca, aos dados de backlinks e à sua Google Search Console, aplicando este mesmo método de consultor diretamente sobre os seus dados reais.
