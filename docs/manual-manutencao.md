# Manual de Manutenção da Extensão TabFlow Capture

## 1. Visão Geral do Produto
A TabFlow Capture combina uma interface Next.js (renderizada como popup) com scripts específicos de extensão Chrome. Ela permite listar abas abertas, escolher partes do conteúdo de cada aba e exportar manualmente os dados selecionados. A entrega final inclui:

- UI estática exportada pelo Next.js em `public/extension/ui`.
- Service worker (`background.mjs`) e content script (`content-script.mjs`) transpilados via `tsup`.
- Manifest V3 que descreve permissões e pontos de entrada @public/extension/manifest.json#1-37.

## 2. Estrutura do Repositório
1. **`src/app`** – UI (Next.js, App Router). A página principal (`page.tsx`) coordena busca de abas, captura de conteúdo e preview @src/app/page.tsx#1-255.
2. **`src/components`** – Componentes reutilizáveis (lista de abas, seletor de seções) @src/components/TabGroupList.tsx#1-98 e @src/components/SectionSelector.tsx#1-90.
3. **`src/lib`** – Funções utilitárias:
   - `chrome.ts`: abstrai mensagens runtime e valida recursos do Chrome @src/lib/chrome.ts#1-58.
   - `content.ts`: agrupa abas e monta payloads para exportação manual @src/lib/content.ts#1-68.
4. **`src/shared/types.ts`** – Modelos TypeScript compartilhados entre UI, background e scripts @src/shared/types.ts#1-71.
5. **`src/extension`** – Código específico da extensão:
   - `background.ts`: service worker que atende mensagens, injeta content script e retorna dados para a UI @src/extension/background.ts#1-215.
   - `content-script.ts`: executa na página capturada e extrai dados @src/extension/content-script.ts#1-111.
6. **`scripts/prepare-extension.mjs`** – Pós-processa o build do Next, transfere HTML/ativos, extrai scripts inline e ajusta paths @scripts/prepare-extension.mjs#1-125.
7. **`public/extension`** – Resultado final carregado no Chrome (manifest, scripts, UI).

## 3. Fluxo de Execução da Extensão
1. **Interface (popup)**:
   - `page.tsx` verifica disponibilidade do runtime (`hasChromeRuntime`) e busca abas (`fetchTabs`) enviando mensagens ao background @src/lib/chrome.ts#16-54.
   - Usuário seleciona aba e seções de conteúdo (`SectionSelector`, `TabGroupList`). Seleção padrão vem de `createDefaultSelection` @src/lib/content.ts#25-33.
   - Ao capturar, a UI dispara mensagem `TABFLOW_SCRAPE_CONTENT`.

2. **Service worker (`background.ts`)**:
   - Listener principal trata tipos de mensagem (listar abas e capturar conteúdo) @src/extension/background.ts#164-209.
   - Para captura, injeta `content-script.mjs` com `chrome.scripting.executeScript` e aguarda resposta @src/extension/background.ts#78-127.
   - Complementa dados com URL, título e timestamp antes de devolver à UI.

3. **Content script**:
   - Ao receber `TABFLOW_SCRAPE_CONTENT`, coleta título, descrição, headings, links, metadados e texto selecionado, sanitizando entradas @src/extension/content-script.ts#23-110.
   - Retorna dados ao background.

4. **Preparação/Build**:
   - `npm run build` → exporta UI em `out`.
   - `npm run prepare:extension` → copia HTML, assets, extrai scripts inline e atualiza CSP @scripts/prepare-extension.mjs#29-125.
   - `npm run build:extension` → gera `background.mjs` e `content-script.mjs` em `public/extension/scripts`.
   - `executar.bat` automatiza os três passos.

## 4. Manutenção Passo a Passo
1. **Configurar ambiente**:
   - Node.js 18+.
   - `npm install` para dependências.
   - Rodar `npm run lint` e `npm run test` (quando disponíveis) para garantir qualidade.

2. **Evoluir UI (Next.js)**:
   - Alterações em `src/app` ou `src/components`.
   - Usar hooks existentes em `page.tsx` para sincronizar abas, capturas e toasts @src/app/page.tsx#186-255.
   - Padrão visual: Tailwind CSS + Headless UI.

3. **Estender captura de dados**:
   - Ajustar `content-script.ts` para novas informações. Sanitizar strings e evitar operações pesadas.
   - Atualizar tipos em `shared/types.ts`, refletindo mudanças em `background.ts`, `content.ts` e UI.

4. **Novos fluxos de mensagens**:
   - Declarar tipos em `MessageType`, `RuntimeMessage` e `RuntimeResponse` @src/shared/types.ts#32-43.
   - Implementar case correspondente no listener do background.
   - Expor helpers na UI (ex.: criar função em `lib/chrome.ts`).

5. **Exportação manual**:
   - Ajustar `applySectionSelection` caso novas seções sejam adicionadas @src/lib/content.ts#35-67.
   - Validar o JSON gerado antes de compartilhar manualmente.

6. **Scripts utilitários**:
   - `prepare-extension.mjs` trata assets e scripts inline. Revise-o ao mudar estrutura do Next export.

7. **Manifest e permissões**:
   - Editar `public/extension/manifest.json` para novas permissões, host permissions ou ícones.
   - Respeitar incremento de versão para publicações.

## 5. Fluxo de Build e Empacotamento
1. Evitar `npm run dev` (preferência do projeto). Utilize `npm run build` + `npm run start` para validar UI estática, se necessário.
2. Para gerar a extensão use `executar.bat` ou execute manualmente:
   1. `npm run build`
   2. `npm run prepare:extension`
   3. `npm run build:extension`
3. Carregar no Chrome:
   - Abrir `chrome://extensions`
   - Ativar “Modo do desenvolvedor”
   - “Carregar sem compactação” apontando para `public/extension`.

## 6. Estratégias de Debug
- **UI**: inspeção direto no popup (DevTools → aba Application > Frames > Inspect).
- **Background**: `chrome://extensions` → “Service Worker” → “Inspect”.
- **Content script**: inspecionar a aba capturada (DevTools) e procurar seção “Content scripts”.
- Logs via `console.info`/`console.error` já presentes em background e scripts.

## 7. Boas Práticas
1. **TypeScript**: centralizar contratos em `shared/types.ts` garante consistência entre camadas.
2. **Clean code**: funções pequenas, nomes descritivos, tratamento explícito de erros (ex.: mensagens específicas para sites bloqueados) @src/extension/background.ts#94-101.
3. **Resiliência**: verificar `chrome.runtime` antes de usar recursos do Chrome para evitar que a UI quebre fora da extensão @src/lib/chrome.ts#3-28.
4. **Performance**: evitar loops pesados no content script; preferir APIs nativas do DOM já utilizadas.
5. **CSP**: ao incluir scripts ou fontes externas, garantir atualização das regras em `manifest.json` e no script de preparo.
6. **Internacionalização**: manter textos em português conforme padrão atual.
7. **Feedback ao usuário**: continuar a usar toasts e mensagens claras na UI @src/app/page.tsx#214-250.

## 8. Roteiro de Estudo
1. Ler `page.tsx` e simular fluxo completo na UI.
2. Explorar `background.ts` para entender comunicação com Chrome e a entrega dos dados para a UI.
3. Revisar `content-script.ts` para compreender sanitização e coleta de dados.
4. Rodar build completo (`executar.bat`) e validar carregamento no Chrome.
5. Documentar aprendizados e procedimentos adicionais no README ou neste manual.
