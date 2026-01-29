import type { ListTabsResponse, RuntimeMessage, ScrapeContentRequest, ScrapedContent } from '../shared/types';

const withRuntimeError = <T>(
  executor: (resolve: (value: T) => void, reject: (reason?: unknown) => void) => void
): Promise<T> => {
  return new Promise<T>((resolve, reject) => {
    if (typeof chrome === 'undefined' || !chrome.runtime) {
      reject(new Error('API chrome.runtime indisponível. Esta interface funciona apenas dentro da extensão.'));
      return;
    }

    executor(resolve, reject);
  });
};

export const sendRuntimeMessage = async <TResponse>(
  message: RuntimeMessage
): Promise<TResponse> => {
  return await withRuntimeError<TResponse>((resolve, reject) => {
    chrome.runtime.sendMessage(message, (response: TResponse) => {
      const runtimeError = chrome.runtime.lastError;
      if (runtimeError) {
        reject(new Error(runtimeError.message));
        return;
      }
      resolve(response);
    });
  });
};

export const fetchTabs = async (): Promise<ListTabsResponse> => {
  const response = await sendRuntimeMessage<{ ok: boolean; data?: ListTabsResponse; error?: string }>(
    { type: 'TABFLOW_LIST_TABS' }
  );

  if (!response.ok || !response.data) {
    throw new Error(response.error ?? 'Falha ao carregar abas.');
  }

  return response.data;
};

export const scrapeTabContent = async (payload: ScrapeContentRequest): Promise<ScrapedContent> => {
  const response = await sendRuntimeMessage<{ ok: boolean; data?: ScrapedContent; error?: string }>({
    type: 'TABFLOW_SCRAPE_CONTENT',
    payload
  });

  if (!response.ok || !response.data) {
    throw new Error(response.error ?? 'Falha ao capturar conteúdo da aba.');
  }

  return response.data;
};

export const hasChromeRuntime = (): boolean => typeof chrome !== 'undefined' && Boolean(chrome.runtime);

