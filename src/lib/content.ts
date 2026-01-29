import type { ChromeTab, ExportedContent, ScrapedContent, SectionSelection } from '../shared/types';

export interface WindowGroup {
  windowId: number;
  tabs: ChromeTab[];
}

export const groupTabsByWindow = (tabs: ChromeTab[]): WindowGroup[] => {
  const groups = new Map<number, ChromeTab[]>();

  tabs.forEach((tab) => {
    const existing = groups.get(tab.windowId) ?? [];
    existing.push(tab);
    groups.set(tab.windowId, existing);
  });

  return Array.from(groups.entries())
    .map(([windowId, groupedTabs]) => ({
      windowId,
      tabs: groupedTabs.sort((a, b) => (a.title ?? '').localeCompare(b.title ?? ''))
    }))
    .sort((a, b) => a.windowId - b.windowId);
};

export const createDefaultSelection = (): SectionSelection => ({
  title: true,
  description: true,
  keywords: false,
  headings: true,
  anchors: false,
  meta: false,
  selectedText: true
});

export const applySectionSelection = (
  content: ScrapedContent,
  selection: SectionSelection
): ExportedContent => {
  const payload: ExportedContent = {
    tabUrl: content.tabUrl,
    collectedAt: content.collectedAt
  };

  if (selection.title) {
    payload.title = content.title;
  }
  if (selection.description) {
    payload.description = content.description;
  }
  if (selection.keywords) {
    payload.keywords = content.keywords;
  }
  if (selection.headings) {
    payload.headings = content.headings;
  }
  if (selection.anchors) {
    payload.anchors = content.anchors;
  }
  if (selection.meta) {
    payload.meta = content.meta;
  }
  if (selection.selectedText) {
    payload.selectedText = content.selectedText;
  }

  return payload;
};
