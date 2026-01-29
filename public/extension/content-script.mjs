// src/extension/content-script.ts
var sanitizeText = (value) => {
  if (!value) {
    return void 0;
  }
  const trimmed = value.trim().replace(/\s+/g, " ");
  return trimmed.length > 0 ? trimmed : void 0;
};
var collectHeadings = () => {
  const elements = Array.from(document.querySelectorAll("h1, h2, h3"));
  return elements.map((element) => sanitizeText(element.textContent)).filter((text) => Boolean(text));
};
var collectAnchors = () => {
  const anchors = Array.from(document.querySelectorAll("a[href]"));
  return anchors.map((anchor) => {
    const text = sanitizeText(anchor.textContent);
    const href = anchor.getAttribute("href");
    if (!text || !href) {
      return void 0;
    }
    const absoluteHref = (() => {
      try {
        return new URL(href, window.location.href).toString();
      } catch (error) {
        console.warn("[TabFlow] \xC2ncora ignorada por URL inv\xE1lida.", error);
        return void 0;
      }
    })();
    if (!absoluteHref) {
      return void 0;
    }
    return { text, href: absoluteHref };
  }).filter((value) => Boolean(value));
};
var collectMetaTags = () => {
  const metas = Array.from(document.querySelectorAll("meta[name], meta[property]"));
  return metas.map((meta) => {
    const name = meta.getAttribute("name") ?? meta.getAttribute("property");
    const content = sanitizeText(meta.getAttribute("content"));
    if (!name || !content) {
      return void 0;
    }
    return { name, content };
  }).filter((meta) => Boolean(meta));
};
var handleScrapeRequest = () => {
  try {
    const selection = window.getSelection()?.toString() ?? void 0;
    const response = {
      ok: true,
      content: {
        title: document.title,
        description: sanitizeText(
          document.querySelector('meta[name="description"], meta[property="og:description"]')?.getAttribute("content")
        ),
        keywords: sanitizeText(document.querySelector('meta[name="keywords"]')?.getAttribute("content")),
        headings: collectHeadings(),
        anchors: collectAnchors(),
        meta: collectMetaTags(),
        selectedText: sanitizeText(selection)
      }
    };
    return response;
  } catch (error) {
    console.error("[TabFlow] Erro ao coletar conte\xFAdo", error);
    const message = error instanceof Error ? error.message : "Erro desconhecido na coleta.";
    return { ok: false, error: message };
  }
};
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type !== "TABFLOW_SCRAPE_CONTENT") {
    return;
  }
  const response = handleScrapeRequest();
  sendResponse(response);
});
