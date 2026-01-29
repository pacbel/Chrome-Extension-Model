import { Squares2X2Icon, WindowIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';
import type { FC } from 'react';

import type { WindowGroup } from '@/lib/content';
import type { ChromeTab } from '@/shared/types';

interface TabGroupListProps {
  groups: WindowGroup[];
  selectedTabId?: number;
  onSelect: (tabId: number) => void;
  isTabSelectable?: (tab: ChromeTab) => boolean;
  onSelectBlocked?: (tab: ChromeTab) => void;
}

export const TabGroupList: FC<TabGroupListProps> = ({
  groups,
  selectedTabId,
  onSelect,
  isTabSelectable,
  onSelectBlocked
}) => {
  if (groups.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-6 text-center">
        <div>
          <Squares2X2Icon className="mx-auto h-10 w-10 text-slate-500" />
          <p className="mt-2 text-sm text-slate-400">Nenhuma aba encontrada. Abra algumas páginas e tente novamente.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {groups.map((group) => (
        <div key={group.windowId} className="rounded-xl border border-slate-800 bg-slate-900/60">
          <div className="flex items-center gap-2 border-b border-slate-800 px-4 py-3">
            <WindowIcon className="h-5 w-5 text-primary-400" />
            <span className="text-sm font-semibold text-slate-200">Janela #{group.windowId}</span>
          </div>
          <ul className="divide-y divide-slate-800">
            {group.tabs.map((tab) => {
              const selectable = Boolean(tab.id) && (!isTabSelectable || isTabSelectable(tab));
              const handleClick = () => {
                if (!tab.id) {
                  return;
                }
                if (!selectable) {
                  onSelectBlocked?.(tab);
                  return;
                }
                onSelect(tab.id);
              };

              return (
                <li key={tab.id ?? `${group.windowId}-${tab.title}`}>
                  <button
                    type="button"
                    onClick={handleClick}
                    className={clsx(
                      'flex w-full items-center gap-3 px-4 py-3 text-left transition-colors',
                      selectedTabId === tab.id
                        ? 'bg-primary-500/10 text-primary-100'
                        : selectable
                          ? 'hover:bg-slate-800/60 text-slate-300'
                          : 'cursor-not-allowed text-slate-500'
                    )}
                    disabled={!selectable}
                  >
                    {tab.favIconUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={tab.favIconUrl}
                        alt="favicon"
                        className="h-5 w-5 rounded"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="flex h-5 w-5 items-center justify-center rounded bg-slate-800 text-[10px] font-medium text-slate-400">
                        {tab.title?.slice(0, 1)?.toUpperCase() ?? '?'}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{tab.title ?? 'Sem título'}</p>
                      <p className="truncate text-xs text-slate-400">{tab.url ?? 'URL indisponível'}</p>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
};
