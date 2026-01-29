# TabFlow Capture

Extensão para Chrome construída com Next.js e TypeScript para coletar dados das abas abertas, permitir seleção inteligente das informações e enviá-las para uma API externa.

## Arquitetura

- **Next.js (App Router)**: Interface principal exibida no popup da extensão, com foco em UX e responsividade.
- **Tailwind CSS + Headless UI**: Composição rápida de componentes acessíveis com visual consistente.
- **Content Script** (`src/extension/content-script.ts`): Responsável por executar a raspagem dentro da aba, extraindo metadados, títulos, links e bloco selecionado.
- **Service Worker / Background** (`src/extension/background.ts`): Orquestra as mensagens, lista abas abertas e faz o envio das informações para a API.
- **Biblioteca compartilhada** (`src/lib`, `src/shared`): Tipos, utilidades de agrupamento de abas, seleção de seções e cliente para mensagens do Chrome.

## Estrutura de pastas

```
├── public/
│   └── extension/
│       ├── manifest.json
│       ├── background.js            # Gerado por build:extension
│       ├── content-script.js        # Gerado por build:extension
│       └── ui/                      # Saída estática do Next.js export
├── src/
│   ├── app/
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── SectionSelector.tsx
│   │   └── TabGroupList.tsx
│   ├── extension/
│   │   ├── background.ts
│   │   └── content-script.ts
│   ├── lib/
│   │   ├── chrome.ts
│   │   └── content.ts
│   ├── shared/
│   │   └── types.ts
│   └── types/
│       ├── chrome.d.ts
│       └── global.d.ts
├── package.json
├── tsconfig.json
└── tailwind.config.ts
```

## Pré-requisitos

- Node.js 18+
- NPM 9+
- Google Chrome (modo desenvolvedor habilitado)

> As mensagens de lint/TypeScript sobre módulos não encontrados desaparecerão após instalar as dependências (`npm install`).

## Instalação

```bash
npm install
```

## Comandos úteis

| Comando | Descrição |
|---------|-----------|
| `npm run lint` | Executa ESLint. |
| `npm run typecheck` | Valida os tipos TypeScript. |
| `npm run build:extension` | Transpila background e content script para `public/extension/scripts`. |
| `npm run export` | Gera a interface do popup em `public/extension/ui`. |
| `npm run build:all` | Pipeline completo (lint, typecheck, extension, build+export). *Executa `next build` e `next export` internamente.* |

## Fluxo de desenvolvimento

1. **Instale dependências**: `npm install`.
2. **Implemente alterações** em `src/app` (UI), `src/lib` (utilidades) ou `src/extension` (scripts).
3. **Lint e tipos**: `npm run lint && npm run typecheck`.
4. **Gerar extensão**:
   - `npm run build:extension` para compilar service worker e content script.
   - `npm run export` para gerar a UI estática do popup.
5. **Carregar no Chrome**:
   - Abra `chrome://extensions`.
   - Ative o modo desenvolvedor.
   - Clique em “Carregar sem compactação” e selecione `public/extension`.

## Consulta de CEP integrada

A partir do popup, na coluna esquerda, há a nova área **Consultar CEP**:

- Informe um CEP (apenas números). O campo formata automaticamente como `00000-000`.
- Pressione **Enter** ou clique em **Consultar CEP** para buscar os dados no [ViaCEP](https://viacep.com.br/).
- O resultado exibe logradouro, bairro, cidade, UF, complementos, DDD, IBGE e SIAFI.
- Erros são exibidos logo abaixo do campo (CEP inválido, não encontrado ou falhas de rede).

> A chamada consulta diretamente a API pública ViaCEP, sem necessidade de token.

## Configurações de API

Na interface da extensão:

- Informe o endpoint HTTP que receberá os dados raspados.
- (Opcional) Adicione um token Bearer para autenticação.
- Use os toggles de “Dados para enviar” para definir quais seções (título, descrição, meta tags, etc.) serão incluídas no payload.

## Observações importantes

- O `content-script.ts` roda em todas as páginas (`<all_urls>`). Ajuste as permissões em `manifest.json` caso precise restringir.
- O `background.ts` trata erros de comunicação (timeout, aba removida, response inválida) e retorna mensagens amigáveis para a UI.
- O `fetch` no background utiliza `AbortController` com timeout de 30 segundos para evitar travamentos.

## Próximos passos sugeridos

1. **Persistência opcional**: guardar preferências de seleção de seções e detalhes da API em `chrome.storage`.
2. **Feedback visual avançado**: adicionar estados detalhados no envio (loading, retry). 
3. **Testes automatizados**: usar Playwright ou Jest + Testing Library para cobrir fluxo do popup.
4. **Controle de permissões**: permitir seleção manual de quais hosts serão escaneados.

---

Desenvolvido seguindo boas práticas de clean code, modularização e foco em UX premium para uma extensão de coleta de dados baseada em abas.
