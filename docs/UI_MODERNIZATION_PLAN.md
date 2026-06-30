# Plano de Modernização Visual e Estrutural do Frontend (Dark Mode por Padrão)

Este documento estabelece o plano técnico detalhado para a modernização visual do Frontend do sistema, aplicando uma experiência visual premium, limpa, altamente profissional e fluida.

> [!IMPORTANT]
> **DIRETRIZ DE INTEGRIDADE INVIOLÁVEL:**
> Nenhuma lógica de negócio, fluxo de dados, rotas de API, contratos de tipagem, hooks do player (`video-player-internal`) ou gerenciamento de estado será alterado, removido ou criado. O escopo é estritamente estético, de layout (estrutura HTML/CSS), responsividade e micro-interações.

---

## 1. Arquitetura de Design do Sistema (Design Tokens)

Toda a interface passará a adotar uma paleta **Dark Mode Nativo** por padrão desde o primeiro carregamento, substituindo a dualidade de temas ou a prioridade clara por tons sofisticados de cinza, ardósia e toques de luz tecnológica.

### Paleta de Cores e Tokens de Elevação (Tailwind & CSS Variables)
* **Fundo Base (Canvas):** `bg-slate-950` (`#020617`) para a fundação da tela inteira, garantindo profundidade.
* **Fundo de Cartões/Superfícies (Surface):** `bg-slate-900/60` (`#0f172a`) com efeito de transparência controlada.
* **Bordas e Divisores:** `border-slate-800/60` (`#1e293b`) ou `border-slate-700/30`. Divisões finas de `1px` mantendo o minimalismo.
* **Destaques & Acentos Tecnológicos (Accents):**
  * Primário: Indigo-500 (`#6366f1`) para botões de ação e estados focados.
  * Secundário / Ativo: Cyan-500 (`#06b6d4`) ou Emerald-400 (`#34d399`) para indicar status ativo, tempo de vídeo reproduzido ou conexão da API em funcionamento.
* **Tipografia (Contraste de Textos):**
  * Títulos e Destaques: `text-slate-100` (`#f1f5f9`) - alto contraste e leitura limpa.
  * Corpo e Descrições: `text-slate-400` (`#94a3b8`) - legibilidade confortável sem fadiga visual.
  * Metadados e Tags Secundárias: `text-slate-500` (`#64748b`) com transformações em maiúsculas (`uppercase`) e espaçamento aumentado (`tracking-wide`).

### Escala de Espaçamento e Cantos (Radii)
* **Arredondamento Padrão dos Cards:** `rounded-2xl` (`1.0rem`) para cards de vídeo e containers externos.
* **Inputs, Modais e Botões:** `rounded-xl` (`0.75rem`) para manter a harmonia visual em componentes menores.
* **Distâncias e Margens:** Escala Tailwind baseada em `gap-6` (`1.5rem`) para grids e `space-y-3`/`space-y-4` para listas.

---

## 2. Reestruturação do Layout Global e Header

Ajustes no arquivo principal de layout para consolidar a navegação e eliminar falhas de renderização (como scrolls indesejados).

### Arquivo: `apps/web/src/app/layout.tsx`
* **Substituição do Tema Padrão:** Configurar o `ThemeProvider` para `defaultTheme="dark"` e travar a tag `html` com a classe `dark` nativa.
* **Controle da Viewport (Scroll Único):**
  * O container raiz (`body`) receberá a classe `h-screen w-screen overflow-hidden flex flex-col`.
  * Isso impede scrolls globais (duplos). Apenas áreas dedicadas (como o feed de vídeos ou a barra lateral de marcadores) terão rolagem independente (`overflow-y-auto`).

### Arquivo: `apps/web/src/components/header.tsx`
O Header atual será refinado com os seguintes atributos:
1. **Glassmorphism (Efeito de Vidro Fosco):**
   * Substituição do background sólido por: `sticky top-0 z-30 border-b border-slate-900/50 bg-slate-950/80 backdrop-blur-md`.
2. **Logo Apogee e Status de Conexão com API:**
   * Adicionar no topo esquerdo um texto discreto acompanhado de um indicador visual de conexão da API:
     ```tsx
     <span className="relative flex h-2 w-2">
       <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
       <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
     </span>
     ```
3. **Barra de Pesquisa Sofisticada:**
   * O campo de busca ocupará menos espaço em telas pequenas, usando cantos arredondados `rounded-full` e transição de brilho na borda ao focar (`focus-within:border-indigo-500/60 focus-within:ring-2 focus-within:ring-indigo-900/40`).

---

## 3. Dinâmica de Sidebars Colapsáveis (Navegação Inteligente)

As Sidebars de Pastas (`folders-sidebar.tsx`) e Grupos (`groups-sidebar.tsx`) devem se comportar de maneira responsiva e inteligente, economizando área útil para a listagem dos vídeos.

### Modificações nos Arquivos:
* [`folders-sidebar.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/folders-sidebar.tsx)
* [`groups-sidebar.tsx`](file:///d:/Antigravity/Backup/VideoPlayer/apps/web/src/components/groups-sidebar.tsx)

### Mecanismo de Colapso Visual:
* Adição de um botão minimalista na base ou topo de cada sidebar para alternar o estado de largura (`collapsed` true/false).
* **Transição de Largura:** Utilizar as classes do Tailwind `transition-all duration-300 ease-in-out` juntamente com `w-64` (expandido) e `w-16` (colapsado).
* **Miniaturas Visuais no Estado Colapsado:**
  * **Pastas:** Exibirá apenas um ícone de pasta (`FolderIcon`) estilizado em degradê cinza, revelando o nome original através de um Tooltip flutuante no hover (`group-hover:opacity-100`).
  * **Grupos:** Mostrará apenas a inicial do grupo ou um ponto colorido representativo.
* **Responsividade Móvel:** Em telas menores que `lg` (1024px), as sidebars se ocultarão completamente em um painel Drawer lateral que desliza suavemente a partir do clique no menu do Header.

---

## 4. Painel da Biblioteca / Home (apps/web/src/app/page.tsx)

Melhoria drástica na listagem dos vídeos locais para torná-la atraente e limpa.

### Layout de Grid Fluido
* Substituir o grid estático de 3 colunas por um grid fluido adaptativo que preenche monitores Ultrawide:
  ```tailwind
  grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-6
  ```

### Design dos Cards de Vídeo (Cards de Biblioteca)
* **Visualização da Thumbnail:**
  * Zoom suave na imagem ao passar o mouse: a imagem de capa terá a classe `transition-transform duration-500 ease-out group-hover:scale-105`.
  * Adicionar uma máscara de sombra gradiente inferior no card: `bg-gradient-to-t from-black/90 via-black/30 to-transparent` para ressaltar as tags de formato (HLS / MP4) e duração que ficam sobre a imagem.
* **Metadados e Tipografia:**
  * O título do vídeo deve assumir `text-base font-semibold tracking-tight text-slate-200 group-hover:text-indigo-400 transition-colors`.
  * A descrição secundária terá `text-xs text-slate-400 line-clamp-2 mt-1`.
* **Esqueletos de Loading Fluidos (Shimmer):**
  * Os blocos de carregamento provisórios (`shimmer`) passarão a usar uma animação suave sobre tons escuros:
    ```css
    .shimmer {
      background: linear-gradient(90deg, #1e293b 25%, #334155 50%, #1e293b 75%);
      background-size: 200% 100%;
      animation: shimmer 1.5s infinite linear;
    }
    ```

---

## 5. Tela do Player e Lateral de Marcadores (apps/web/src/app/video/page.tsx)

A página de exibição do player e marcações precisa de foco total no conteúdo reproduzido.

### Container do Player (Video.js)
* **Aspecto Limpo e Fluido:**
  * Envolver o player em uma moldura escura sofisticada com sombra projetada profunda: `shadow-2xl shadow-indigo-950/20 rounded-2xl border border-slate-800`.
  * O player de vídeo deve mudar de tamanho de forma fluida nas transições de tela cheia sem quebrar as proporções e mantendo o layout intacto.
* **Controles Customizados (Video.js CSS):**
  * Sobrescrever classes nativas do `.video-js` em `globals.css` para remover degradês cinzas genéricos. Os controles ganharão transparência completa e a linha de progresso adotará o tom de cor `indigo-500` / `cyan-400`.

### Timeline Vertical de Marcadores (`marker-sidebar.tsx` & `marker-list.tsx`)
* **Estrutura de Linha do Tempo:**
  * Adicionar uma linha vertical fina no canto esquerdo da lista de marcadores (`before:w-[2px] before:bg-slate-800 before:absolute`).
  * Cada marcador exibirá uma "âncora" ou nó visual circular conectado à linha.
* **Indicador de Marcador Ativo:**
  * O marcador correspondente ao tempo atual do player acenderá o nó da timeline com um tom esverdeado/indigo e a animação de pulso.
* **Seções Expansíveis (Watchers e Thumbnails):**
  * Integrar a seção inferior que exibe espectadores ativos e o upload de thumbnails dentro de um acordeão ou painel lateral retrátil (`details` HTML ou abas JS) para que não poluam a parte inferior do vídeo quando não estiverem em uso.

---

## 6. Micro-interações, Animações e Estados

Pequenos movimentos que tornam a navegação intuitiva e polida.

### Definições de Transição
* Todos os botões, links de navegação e itens clicáveis devem adotar a transição suave de cores e transformações:
  ```tailwind
  transition-all duration-200 ease-in-out
  ```

### Feedbacks Visuais Específicos
* **Hover nos Botões:** Efeito de elevação sutil `hover:-translate-y-0.5 hover:shadow-lg` com mudança gradativa na opacidade do fundo.
* **Inputs em Foco:** Borda iluminada com anel duplo: `focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500`.
* **Transição entre Páginas:** Efeito de entrada suave dos cards usando a classe customizada `.animate-cascade` com intervalos (`delay`) dinâmicos.

---

## 7. Cronograma de Aplicação Arquitetural (Roadmap)

Sugestão de aplicação sequencial das melhorias para garantir estabilidade:

```mermaid
graph TD
    F1[Fase 1: Design Tokens e Configs] --> F2[Fase 2: Layout Global e Header]
    F2 --> F3[Fase 3: Sidebars Colapsáveis]
    F3 --> F4[Fase 4: Biblioteca / Home Page]
    F4 --> F5[Fase 5: Player de Vídeo e Timeline]
    F5 --> F6[Fase 6: Micro-interações e Polimento]
```

1. **Passo 1 (Configurações):** Alterar `apps/web/tailwind.config.ts` (paletas dark e acentos) e `apps/web/src/app/globals.css` (estilos customizados da timeline e Video.js).
2. **Passo 2 (Layout Global):** Atualizar `apps/web/src/app/layout.tsx` para forçar `defaultTheme="dark"` e bloquear scrolls múltiplos da janela.
3. **Passo 3 (Header):** Ajustar `apps/web/src/components/header.tsx` para o design com Glassmorphism e status online da API.
4. **Passo 4 (Sidebars):** Inserir os controles de colapso nos arquivos `folders-sidebar.tsx` e `groups-sidebar.tsx`.
5. **Passo 5 (Library Grid):** Ajustar o grid de visualização em `apps/web/src/app/page.tsx` com os novos cards estilizados.
6. **Passo 6 (Player e Detalhes):** Atualizar a página `apps/web/src/app/video/page.tsx` para alinhar a timeline de marcadores com a estrutura de linha do tempo vertical e organizar Watchers/Thumbnails em abas/acordeões.
