# Guia de Estilo e Padrões de UI — Fabio Augusto Arq+Int

Este documento define os padrões visuais, tokens de CSS, componentes e convenções de interface do site **Fabio Augusto Arq+Int**. Toda nova página, seção, modal ou formulário deve seguir estas definições, utilizando as classes e variáveis já existentes em [`assets/css/style.css`](./assets/css/style.css).

---

## 1. Paleta de Cores (CSS Tokens)

O site utiliza tema escuro (`color-scheme: dark`) definido no `:root` de `assets/css/style.css`:

| Token | Valor | Uso |
|---|---|---|
| `--bg` | `#111111` | Fundo principal da página e dos modais |
| `--surface` | `#1b1b1b` | Superfícies elevadas, cards, inputs, selects e painéis |
| `--border` | `#2c2c2c` | Bordas sutis de cards, divisores, inputs e modais |
| `--ink` | `#f3f3f3` | Texto principal, títulos e labels |
| `--ink-muted` | `#a8a8a8` | Textos secundários, descrições e placeholders |
| `--accent` | `#ff7a1a` | Cor de destaque (CTAs, links ativos, foco e ícones hover) |
| `--accent-hover` | `#ff8f3d` | Estado hover dos botões de destaque |
| `--accent-soft` | `rgba(255, 122, 26, 0.14)` | Realce suave de foco (`box-shadow`) e fundos sutis |

Cores de estado para formulários:
- **Erro / Obrigatório:** `#e5484d` (borda e asterisco) e `#ff6b6b` (texto de erro inline).

---

## 2. Tipografia

- **Fonte principal (`--font-sans`):** `'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (carregada via Google Fonts nos pesos `400`, `500`, `600`, `700`).
- **Corpo padrão (`body`):** `16px`, `line-height: 1.6`, cor `--ink`.
- **Títulos principais:** peso `500` ou `600`, com escala fluida via `clamp()` (ex.: `.hero-title` usa `clamp(34px, 4.4vw, 62px)`).
- **Labels de formulário:** `13px`, peso `500`, cor `--ink`.
- **Textos auxiliares / notas:** `12px` a `14px`, cor `--ink-muted`.

---

## 3. Layout, Espaçamento e Bordas

- **Container padrão (`.container`):** `max-width: 1240px` (`--container-max`), centralizado com `padding-inline: clamp(20px, 4vw, 48px)` (`--gutter`).
- **Raios de borda:**
  - `--radius-sm`: `4px` (cards, modais, inputs, selects e textareas).
  - `--radius-pill`: `999px` (botões principais em pílula).
  - `2px`: botões retangulares (`.btn-rect-accent`).
- **Transições (`--transition`):** `0.22s cubic-bezier(0.25, 0.46, 0.45, 0.94)`.
- **Acessibilidade de foco (`:focus-visible`):** `outline: 2px solid var(--accent); outline-offset: 3px;`.

---

## 4. Botões

Reutilizar sempre as classes existentes:

- **Botão pílula sólido (CTA principal):** `.btn-pill.btn-accent` (ou `.btn-pill.btn-accent.btn-ink-dark` quando o texto interno for `#111111` sobre o laranja).
- **Botão pílula contorno laranja (CTA secundário / modais):** `.btn-pill.btn-accent.btn-dark-outline` ou `.btn-pill.btn-outline-accent`.
- **Botão retangular contorno laranja (cards de serviço):** `.btn-rect-accent.btn-dark-outline`.

---

## 5. Modais e Formulários

- **Estrutura do modal:** `.modal-backdrop` + `.modal-dialog` (ou `.modal-dialog.modal-dialog-booking` para modais com formulário).
- **Fundo e borda:** `background-color: var(--bg); border: 1px solid var(--border); border-radius: var(--radius-sm);`.
- **Grid de campos:** `.booking-fields` em **2 colunas** no desktop (`repeat(2, minmax(0, 1fr))`) e **1 coluna** em telas `<= 640px`, permitindo visualizar todo o formulário sem scroll no desktop. Campos longos (`textarea`) usam `.booking-field--full`.
- **Inputs, Selects e Textareas (`.booking-input`, `.booking-select`, `.booking-textarea`):**
  - Fundo `--surface` (`#1b1b1b`), borda `1px solid var(--border)` (`#2c2c2c`), texto `--ink` (`#f3f3f3`), cantos `--radius-sm` (`4px`).
  - Placeholders em `--ink-muted`.
  - Foco com borda `--accent` e `box-shadow: 0 0 0 2px var(--accent-soft)`.
  - Validação inline com classe `.is-invalid` no `.booking-field`, borda `#e5484d` e mensagem `.booking-error` (`"Preencha este campo."`).

---

## 6. Breakpoints Responsivos

- **`<= 1024px`:** ajustes de grid e navegação intermediária.
- **`<= 820px`:** ativação do menu mobile (`.menu-toggle` / `.mobile-drawer`) e empilhamento de colunas.
- **`<= 640px`:** formulários de modal passam para 1 coluna.
- **`<= 560px`:** ajustes finos de tipografia e espaçamento para telas pequenas.
- **`prefers-reduced-motion: reduce`:** respeitado no final do `style.css`.

---

## 7. Boas Práticas ao Alterar o Site

1. **Não duplicar estilos inline ou criar cores avulsas:** usar sempre as variáveis do `:root`.
2. **Versionamento de cache:** ao alterar `style.css` ou `main.js`, incrementar o parâmetro `?v=` nas tags `<link>` e `<script>` das páginas HTML afetadas.
3. **Sem banco de dados para formulários temporários:** formulários de triagem/agendamento servem apenas para compor mensagens humanizadas via WhatsApp (`wa.me/5532998522375`).
