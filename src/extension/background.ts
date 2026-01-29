import type {
  ApiConfig,
  ApiResult,
  ListTabsResponse,
  RuntimeMessage,
  RuntimeResponse,
  ScrapeContentRequest,
  ScrapedContent,
  SendToApiRequest
} from '../shared/types';

const CHROME_TIMEOUT_MS = 30_000;

const CONTENT_SCRIPT_PATH = 'scripts/content-script.mjs';

const queryTabs = async (): Promise<chrome.tabs.Tab[]> => {
  return await new Promise<chrome.tabs.Tab[]>((resolve, reject) => {
    chrome.tabs.query({}, (tabs) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve(tabs);
    });
  });
};

const getTab = async (tabId: number): Promise<chrome.tabs.Tab> => {
  return await new Promise<chrome.tabs.Tab>((resolve, reject) => {
    chrome.tabs.get(tabId, (tab) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve(tab);
    });
  });
};

const handleListTabs = async (): Promise<ListTabsResponse> => {
  const tabs = await queryTabs();
  const sanitized = tabs
    .filter((tab): tab is chrome.tabs.Tab => Boolean(tab?.id) && Boolean(tab?.windowId))
    .map((tab) => ({
      id: tab.id!,
      title: tab.title ?? 'Aba sem título',
      url: tab.url ?? '',
      favIconUrl: tab.favIconUrl,
      windowId: tab.windowId
    }));

  return { tabs: sanitized } satisfies ListTabsResponse;
};

const sendMessageToTab = async <TResponse>(
  tabId: number,
  message: RuntimeMessage
): Promise<TResponse> => {
  return await new Promise<TResponse>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Tempo limite ao comunicar com a aba.'));
    }, CHROME_TIMEOUT_MS);

    chrome.tabs.sendMessage(tabId, message, (response: TResponse) => {
      clearTimeout(timer);
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve(response);
    });
  });
};

const handleScrapeContent = async ({ tabId }: ScrapeContentRequest): Promise<ScrapedContent> => {
  if (!tabId) {
    throw new Error('tabId inválido.');
  }

  const tab = await getTab(tabId);
  if (!tab) {
    throw new Error('Aba não encontrada.');
  }

  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: [CONTENT_SCRIPT_PATH]
    });
  } catch (injectionError) {
    const message =
      injectionError instanceof Error ? injectionError.message : 'Falha ao injetar script de captura.';
    if (message.includes('Cannot access contents of the page')) {
      throw new Error(
        'Não é possível capturar esta aba. Alguns sites bloqueiam scripts de extensões (ex.: Chrome Web Store, chrome://).' 
      );
    }
    throw new Error(message);
  }

  const response = await sendMessageToTab<
    { ok: boolean; error?: string; content?: Omit<ScrapedContent, 'tabId' | 'tabUrl' | 'collectedAt'> }
  >(tabId, {
    type: 'TABFLOW_SCRAPE_CONTENT'
  } satisfies RuntimeMessage);

  if (!response || !response.ok || !response.content) {
    throw new Error(response?.error ?? 'Falha ao capturar conteúdo.');
  }

  const collectedAt = new Date().toISOString();
  return {
    tabId,
    tabUrl: tab.url ?? '',
    title: tab.title ?? 'Sem título',
    description: response.content.description,
    keywords: response.content.keywords,
    headings: response.content.headings,
    anchors: response.content.anchors,
    meta: response.content.meta,
    selectedText: response.content.selectedText,
    collectedAt
  } satisfies ScrapedContent;
};

const handleSendToApi = async ({ payload, config }: SendToApiRequest): Promise<ApiResult> => {
  const { endpoint, token } = config;
  if (!endpoint) {
    throw new Error('Endpoint da API é obrigatório.');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHROME_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const message = response.ok
      ? 'Dados enviados com sucesso.'
      : `Falha na API (${response.status}).`;

    return {
      ok: response.ok,
      status: response.status,
      message,
      timestamp: new Date().toISOString()
    } satisfies ApiResult;
  } finally {
    clearTimeout(timeout);
  }
};

chrome.runtime.onMessage.addListener(
  (
    message: RuntimeMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: RuntimeResponse) => void
  ) => {
    const processMessage = async () => {
      try {
        switch (message.type) {
          case 'TABFLOW_LIST_TABS': {
            const data = await handleListTabs();
            sendResponse({ ok: true, data });
            break;
          }
          case 'TABFLOW_SCRAPE_CONTENT': {
            const payload = message.payload as ScrapeContentRequest | undefined;
            if (!payload?.tabId) {
              throw new Error('Payload inválido para captura.');
            }
            const content = await handleScrapeContent(payload);
            sendResponse({ ok: true, data: content });
            break;
          }
          case 'TABFLOW_SEND_TO_API': {
            const payload = message.payload as SendToApiRequest | undefined;
            if (!payload) {
              throw new Error('Payload inválido para envio à API.');
            }
            const result = await handleSendToApi(payload);
            sendResponse({ ok: true, data: result });
            break;
          }
          default: {
            throw new Error(`Tipo de mensagem não suportado: ${message.type}`);
          }
        }
      } catch (error) {
        const messageText = error instanceof Error ? error.message : 'Erro inesperado.';
        console.error('[TabFlow] Erro no background:', error);
        sendResponse({ ok: false, error: messageText });
      }
    };

    void processMessage();
    return true;
  }
);

chrome.runtime.onInstalled.addListener(() => {
  console.info('[TabFlow] Extensão instalada.');
});
