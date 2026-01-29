// src/extension/background.ts
var CHROME_TIMEOUT_MS = 3e4;
var queryTabs = async () => {
  return await new Promise((resolve, reject) => {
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
var getTab = async (tabId) => {
  return await new Promise((resolve, reject) => {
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
var handleListTabs = async () => {
  const tabs = await queryTabs();
  const sanitized = tabs.filter((tab) => Boolean(tab?.id) && Boolean(tab?.windowId)).map((tab) => ({
    id: tab.id,
    title: tab.title ?? "Aba sem t\xEDtulo",
    url: tab.url ?? "",
    favIconUrl: tab.favIconUrl,
    windowId: tab.windowId
  }));
  return { tabs: sanitized };
};
var sendMessageToTab = async (tabId, message) => {
  return await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error("Tempo limite ao comunicar com a aba."));
    }, CHROME_TIMEOUT_MS);
    chrome.tabs.sendMessage(tabId, message, (response) => {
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
var handleScrapeContent = async ({ tabId }) => {
  if (!tabId) {
    throw new Error("tabId inv\xE1lido.");
  }
  const tab = await getTab(tabId);
  if (!tab) {
    throw new Error("Aba n\xE3o encontrada.");
  }
  const response = await sendMessageToTab(tabId, {
    type: "TABFLOW_SCRAPE_CONTENT"
  });
  if (!response || !response.ok || !response.content) {
    throw new Error(response?.error ?? "Falha ao capturar conte\xFAdo.");
  }
  const collectedAt = (/* @__PURE__ */ new Date()).toISOString();
  return {
    tabId,
    tabUrl: tab.url ?? "",
    title: tab.title ?? "Sem t\xEDtulo",
    description: response.content.description,
    keywords: response.content.keywords,
    headings: response.content.headings,
    anchors: response.content.anchors,
    meta: response.content.meta,
    selectedText: response.content.selectedText,
    collectedAt
  };
};
var handleSendToApi = async ({ payload, config }) => {
  const { endpoint, token } = config;
  if (!endpoint) {
    throw new Error("Endpoint da API \xE9 obrigat\xF3rio.");
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CHROME_TIMEOUT_MS);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...token ? { Authorization: `Bearer ${token}` } : {}
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const message = response.ok ? "Dados enviados com sucesso." : `Falha na API (${response.status}).`;
    return {
      ok: response.ok,
      status: response.status,
      message,
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    };
  } finally {
    clearTimeout(timeout);
  }
};
chrome.runtime.onMessage.addListener(
  (message, _sender, sendResponse) => {
    const processMessage = async () => {
      try {
        switch (message.type) {
          case "TABFLOW_LIST_TABS": {
            const data = await handleListTabs();
            sendResponse({ ok: true, data });
            break;
          }
          case "TABFLOW_SCRAPE_CONTENT": {
            const payload = message.payload;
            if (!payload?.tabId) {
              throw new Error("Payload inv\xE1lido para captura.");
            }
            const content = await handleScrapeContent(payload);
            sendResponse({ ok: true, data: content });
            break;
          }
          case "TABFLOW_SEND_TO_API": {
            const payload = message.payload;
            if (!payload) {
              throw new Error("Payload inv\xE1lido para envio \xE0 API.");
            }
            const result = await handleSendToApi(payload);
            sendResponse({ ok: true, data: result });
            break;
          }
          default: {
            throw new Error(`Tipo de mensagem n\xE3o suportado: ${message.type}`);
          }
        }
      } catch (error) {
        const messageText = error instanceof Error ? error.message : "Erro inesperado.";
        console.error("[TabFlow] Erro no background:", error);
        sendResponse({ ok: false, error: messageText });
      }
    };
    void processMessage();
    return true;
  }
);
chrome.runtime.onInstalled.addListener(() => {
  console.info("[TabFlow] Extens\xE3o instalada.");
});
