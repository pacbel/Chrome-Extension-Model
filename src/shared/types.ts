export type ChromeTab = Pick<chrome.tabs.Tab, 'id' | 'title' | 'url' | 'favIconUrl' | 'windowId'>;

export type ContentSectionKey =
  | 'title'
  | 'description'
  | 'keywords'
  | 'headings'
  | 'anchors'
  | 'meta'
  | 'selectedText';

export type SectionSelection = Record<ContentSectionKey, boolean>;

export interface ScrapedMetadata {
  name: string;
  content: string;
}

export interface ScrapedContent {
  tabId: number;
  tabUrl: string;
  collectedAt: string;
  title: string;
  description?: string;
  keywords?: string;
  headings: string[];
  anchors: Array<{ text: string; href: string }>;
  meta: ScrapedMetadata[];
  selectedText?: string;
}

export interface RuntimeMessage<TPayload = unknown> {
  type: MessageType;
  payload?: TPayload;
}

export type MessageType = 'TABFLOW_LIST_TABS' | 'TABFLOW_SCRAPE_CONTENT';

export interface RuntimeResponse<TData = unknown> {
  ok: boolean;
  data?: TData;
  error?: string;
}

export interface ListTabsResponse {
  tabs: ChromeTab[];
}

export interface ScrapeContentRequest {
  tabId: number;
}

export type ExportedContent = Partial<Omit<ScrapedContent, 'tabId'>> & Pick<ScrapedContent, 'tabUrl' | 'collectedAt'>;
