import type { RuntimeMessage } from '../shared/types';

type ScrapedOkResponse = {
  ok: true;
  content: {
    title: string;
    description?: string;
    keywords?: string;
    headings: string[];
    anchors: Array<{ text: string; href: string }>;
    meta: Array<{ name: string; content: string }>;
    selectedText?: string;
  };
};

type ScrapedErrorResponse = {
  ok: false;
  error: string;
};

type ScrapedResponse = ScrapedOkResponse | ScrapedErrorResponse;

const sanitizeText = (value: string | null | undefined): string | undefined => {
  if (!value) {
    return undefined;
  }
  const trimmed = value.trim().replace(/\s+/g, ' ');
  return trimmed.length > 0 ? trimmed : undefined;
};

const collectHeadings = (): string[] => {
  const elements = Array.from(document.querySelectorAll('h1, h2, h3'));
  return elements
    .map((element) => sanitizeText(element.textContent))
    .filter((text): text is string => Boolean(text));
};

const collectAnchors = (): Array<{ text: string; href: string }> => {
  const anchors = Array.from(document.querySelectorAll('a[href]'));
  return anchors
    .map((anchor) => {
      const text = sanitizeText(anchor.textContent);
      const href = anchor.getAttribute('href');
      if (!text || !href) {
        return undefined;
      }
      const absoluteHref = (() => {
        try {
          return new URL(href, window.location.href).toString();
        } catch (error) {
          console.warn('[TabFlow] Âncora ignorada por URL inválida.', error);
          return undefined;
        }
      })();
      if (!absoluteHref) {
        return undefined;
      }
      return { text, href: absoluteHref };
    })
    .filter((value): value is { text: string; href: string } => Boolean(value));
};

const collectMetaTags = (): Array<{ name: string; content: string }> => {
  const metas = Array.from(document.querySelectorAll('meta[name], meta[property]'));
  return metas
    .map((meta) => {
      const name = meta.getAttribute('name') ?? meta.getAttribute('property');
      const content = sanitizeText(meta.getAttribute('content'));
      if (!name || !content) {
        return undefined;
      }
      return { name, content };
    })
    .filter((meta): meta is { name: string; content: string } => Boolean(meta));
};

const handleScrapeRequest = (): ScrapedResponse => {
  try {
    const selection = window.getSelection()?.toString() ?? undefined;
    const response: ScrapedOkResponse = {
      ok: true,
      content: {
        title: document.title,
        description: sanitizeText(
          document.querySelector('meta[name="description"], meta[property="og:description"]')?.getAttribute('content')
        ),
        keywords: sanitizeText(document.querySelector('meta[name="keywords"]')?.getAttribute('content')),
        headings: collectHeadings(),
        anchors: collectAnchors(),
        meta: collectMetaTags(),
        selectedText: sanitizeText(selection)
      }
    };

    return response;
  } catch (error) {
    console.error('[TabFlow] Erro ao coletar conteúdo', error);
    const message = error instanceof Error ? error.message : 'Erro desconhecido na coleta.';
    return { ok: false, error: message } satisfies ScrapedErrorResponse;
  }
};

chrome.runtime.onMessage.addListener((message: RuntimeMessage, _sender, sendResponse) => {
  if (message.type !== 'TABFLOW_SCRAPE_CONTENT') {
    return;
  }

  const response = handleScrapeRequest();
  sendResponse(response);
});
