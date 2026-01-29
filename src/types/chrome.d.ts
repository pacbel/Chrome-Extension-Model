/* eslint-disable @typescript-eslint/no-explicit-any */
declare namespace chrome {
  namespace scripting {
    interface InjectionTarget {
      tabId: number;
    }

    interface ExecuteScriptOptions {
      target: InjectionTarget;
      files: string[];
    }

    function executeScript(options: ExecuteScriptOptions): Promise<void>;
  }

  namespace tabs {
    interface Tab {
      id?: number;
      index?: number;
      windowId: number;
      title?: string;
      url?: string;
      favIconUrl?: string;
      status?: 'loading' | 'complete';
    }

    interface QueryInfo {
      active?: boolean;
      lastFocusedWindow?: boolean;
      windowId?: number;
      windowType?: 'normal' | 'popup' | 'panel' | 'app' | 'devtools';
      url?: string | string[];
    }

    function query(queryInfo: QueryInfo, callback: (tabs: Tab[]) => void): void;
    function get(tabId: number, callback: (tab: Tab) => void): void;
    function sendMessage<TResponse = any>(
      tabId: number,
      message: any,
      responseCallback?: (response: TResponse) => void
    ): void;
  }

  namespace runtime {
    interface MessageSender {
      tab?: chrome.tabs.Tab;
    }

    interface OnMessageEvent {
      addListener(
        callback: (message: any, sender: MessageSender, sendResponse: (response: any) => void) => boolean | void
      ): void;
    }

    interface OnInstalledEvent {
      addListener(callback: (details: { reason: 'install' | 'update' | string }) => void): void;
    }

    const onMessage: OnMessageEvent;
    const onInstalled: OnInstalledEvent;
    const lastError: Error | undefined;

    function sendMessage<TResponse = any>(
      message: any,
      responseCallback?: (response: TResponse) => void
    ): void;
  }
}

interface ChromeGlobal {
  tabs: typeof chrome.tabs;
  runtime: typeof chrome.runtime;
  scripting: typeof chrome.scripting;
}

declare const chrome: ChromeGlobal;
