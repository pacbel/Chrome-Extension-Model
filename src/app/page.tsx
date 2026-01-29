'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowPathIcon, BoltIcon, InformationCircleIcon, MapPinIcon, SparklesIcon } from '@heroicons/react/24/outline';
import clsx from 'clsx';

import { SectionSelector } from '@/components/SectionSelector';
import { TabGroupList } from '@/components/TabGroupList';
import { applySectionSelection, createDefaultSelection, groupTabsByWindow } from '@/lib/content';
import { fetchTabs, hasChromeRuntime, scrapeTabContent } from '@/lib/chrome';
import type { ScrapedContent, SectionSelection, ChromeTab } from '@/shared/types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

interface CepResult {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  ibge: string;
  gia: string;
  ddd: string;
  siafi: string;
}

const formatCepDisplay = (value: string): string => {
  if (value.length === 8) {
    return `${value.slice(0, 5)}-${value.slice(5)}`;
  }
  return value;
};

const isScrapableTab = (tab: ChromeTab | undefined): boolean => {
  if (!tab?.url) {
    return false;
  }
  try {
    const protocol = new URL(tab.url).protocol;
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

const formatPayloadSummary = (selection: SectionSelection): string => {
  const enabled = Object.entries(selection)
    .filter(([, value]) => value)
    .map(([key]) => key);
  if (enabled.length === 0) {
    return 'Nenhuma seção habilitada.';
  }
  return enabled.join(', ');
};

const EmptyState = ({ title, description }: { title: string; description: string }) => (
  <div className="rounded-xl border border-dashed border-slate-800 bg-slate-900/60 p-6 text-center">
    <SparklesIcon className="mx-auto h-8 w-8 text-slate-600" />
    <h3 className="mt-3 text-sm font-semibold text-slate-100">{title}</h3>
    <p className="mt-1 text-xs text-slate-400">{description}</p>
  </div>
);

const UnsupportedRuntime = () => (
  <div className="mx-auto max-w-xs space-y-3 rounded-2xl border border-red-800/40 bg-red-900/20 p-6 text-center">
    <InformationCircleIcon className="mx-auto h-8 w-8 text-red-400" />
    <h2 className="text-lg font-semibold text-red-100">Extensão não detectada</h2>
    <p className="text-xs text-red-200">
      Esta interface precisa ser executada como página popup dentro da extensão Chrome. Instale e abra a
      extensão para habilitar a coleta de dados das abas.
    </p>
  </div>
);

const Field = ({ label, value }: { label: string; value?: string }) => (
  <div className="space-y-1">
    <span className="block text-[10px] uppercase tracking-wide text-slate-500">{label}</span>
    <span className="block text-sm text-slate-100">{value && value.trim().length > 0 ? value : '—'}</span>
  </div>
);

const ContentPreview = ({ content }: { content: ScrapedContent }) => (
  <div className="space-y-6">
    <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-widest text-slate-500">Visão geral</p>
          <h3 className="text-lg font-semibold text-slate-100">{content.title}</h3>
        </div>
        <span className="rounded-full bg-slate-800 px-3 py-1 text-xs text-slate-300">
          {new URL(content.tabUrl).hostname}
        </span>
      </header>
      <dl className="mt-4 grid gap-4 text-sm text-slate-300 md:grid-cols-2">
        <div>
          <dt className="font-medium text-slate-400">URL</dt>
          <dd className="break-all text-slate-200">{content.tabUrl}</dd>
        </div>
        <div>
          <dt className="font-medium text-slate-400">Capturado em</dt>
          <dd>{new Date(content.collectedAt).toLocaleString()}</dd>
        </div>
        {content.description && (
          <div className="md:col-span-2">
            <dt className="font-medium text-slate-400">Descrição</dt>
            <dd className="text-slate-200">{content.description}</dd>
          </div>
        )}
        {content.selectedText && (
          <div className="md:col-span-2">
            <dt className="font-medium text-slate-400">Trecho selecionado</dt>
            <dd className="rounded-lg bg-slate-800/80 p-4 text-slate-100">
              “{content.selectedText}”
            </dd>
          </div>
        )}
      </dl>
    </section>

    {content.headings.length > 0 && (
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Cabeçalhos principais</h4>
        <ul className="mt-3 space-y-2 text-slate-200">
          {content.headings.map((heading, index) => (
            <li key={`${heading}-${index}`} className="rounded-lg bg-slate-800/60 px-3 py-2 text-sm">
              {heading}
            </li>
          ))}
        </ul>
      </section>
    )}

    {content.anchors.length > 0 && (
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Links relevantes</h4>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {content.anchors.slice(0, 10).map((anchor, index) => (
            <a
              key={`${anchor.href}-${index}`}
              href={anchor.href}
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-slate-800 bg-slate-800/40 p-3 text-sm text-primary-200 transition hover:border-primary-400 hover:text-primary-100"
            >
              <span className="block truncate font-medium">{anchor.text}</span>
              <span className="block truncate text-xs text-slate-400">{anchor.href}</span>
            </a>
          ))}
        </div>
      </section>
    )}

    {content.meta.length > 0 && (
      <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-6">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-slate-400">Meta tags</h4>
        <dl className="mt-3 space-y-2 text-xs text-slate-300">
          {content.meta.map((meta) => (
            <div key={`${meta.name}-${meta.content}`} className="rounded border border-slate-800 bg-slate-800/40 p-3">
              <dt className="font-semibold text-slate-200">{meta.name}</dt>
              <dd className="mt-1 break-all text-slate-300">{meta.content}</dd>
            </div>
          ))}
        </dl>
      </section>
    )}
  </div>
);

const buildTabLookup = (groups: ReturnType<typeof groupTabsByWindow>): Record<number, ChromeTab> => {
  const result: Record<number, ChromeTab> = {};
  groups.forEach((group) => {
    group.tabs.forEach((tab) => {
      if (tab.id) {
        result[tab.id] = tab;
      }
    });
  });
  return result;
};

const Page = () => {
  const [isRuntimeAvailable, setRuntimeAvailable] = useState(false);
  const [loadingTabs, setLoadingTabs] = useState(false);
  const [loadingContent, setLoadingContent] = useState(false);
  const [groups, setGroups] = useState<ReturnType<typeof groupTabsByWindow>>([]);
  const [selectedTabId, setSelectedTabId] = useState<number | undefined>();
  const [content, setContent] = useState<ScrapedContent | undefined>();
  const [selection, setSelection] = useState<SectionSelection>(createDefaultSelection);
  const [toast, setToast] = useState<ToastState | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [cepInput, setCepInput] = useState('');
  const [cepLoading, setCepLoading] = useState(false);
  const [cepResult, setCepResult] = useState<CepResult | undefined>();
  const [cepError, setCepError] = useState<string | undefined>();

  const tabLookup = useMemo(() => buildTabLookup(groups), [groups]);
  const formattedCepInput = useMemo(() => formatCepDisplay(cepInput), [cepInput]);
  const scrapableTabs = useMemo(
    () =>
      groups
        .flatMap((group) => group.tabs)
        .filter((tab) => Boolean(tab.id) && isScrapableTab(tab)),
    [groups]
  );

  const syncRuntimeAvailability = useCallback(() => {
    setRuntimeAvailable(hasChromeRuntime());
  }, []);

  const dismissToast = useCallback(() => setToast(undefined), []);

  const loadTabs = useCallback(async () => {
    setLoadingTabs(true);
    setError(undefined);
    try {
      const { tabs } = await fetchTabs();
      const grouped = groupTabsByWindow(tabs);
      setGroups(grouped);
    } catch (loadingError) {
      const message = loadingError instanceof Error ? loadingError.message : 'Falha ao carregar abas.';
      setError(message);
      setToast({ type: 'error', message });
    } finally {
      setLoadingTabs(false);
    }
  }, [selectedTabId]);

  const fetchContent = useCallback(
    async (tabId: number) => {
      setLoadingContent(true);
      setError(undefined);
      try {
        const scraped = await scrapeTabContent({ tabId });
        setContent(scraped);
        setToast({ type: 'success', message: 'Conteúdo capturado com sucesso.' });
      } catch (scrapeError) {
        let message =
          scrapeError instanceof Error ? scrapeError.message : 'Erro desconhecido ao capturar conteúdo.';
        if (message.toLowerCase().includes('receiving end does not exist')) {
          message =
            'Não foi possível capturar esta aba. Alguns sites do navegador bloqueiam extensões (ex.: Chrome Web Store, chrome://).';
        }
        setContent(undefined);
        setError(message);
        setToast({ type: 'error', message });
      } finally {
        setLoadingContent(false);
      }
    },
    []
  );

  const handleSelectTab = useCallback(
    (tabId: number) => {
      const tab = tabLookup[tabId];
      if (!isScrapableTab(tab)) {
        setToast({
          type: 'error',
          message: 'Esta aba não permite captura (protocolos http/https apenas). Selecione outra aba.'
        });
        return;
      }
      setContent(undefined);
      setError(undefined);
      setSelectedTabId(tabId);
      void fetchContent(tabId);
    },
    [fetchContent, tabLookup]
  );

  const handleRefresh = useCallback(() => {
    void loadTabs();
    if (selectedTabId) {
      void fetchContent(selectedTabId);
    }
  }, [fetchContent, loadTabs, selectedTabId]);

  const handleCepSearch = useCallback(async () => {
    const sanitizedCep = cepInput.replace(/\D/g, '');
    if (sanitizedCep.length !== 8) {
      setCepError('Informe um CEP com 8 dígitos.');
      setCepResult(undefined);
      return;
    }

    setCepLoading(true);
    setCepError(undefined);
    setCepResult(undefined);

    try {
      const response = await fetch(`https://viacep.com.br/ws/${sanitizedCep}/json/`);
      if (!response.ok) {
        throw new Error('Não foi possível consultar o CEP.');
      }

      const data = (await response.json()) as Partial<CepResult> & { erro?: boolean };
      if (data.erro) {
        throw new Error('CEP não encontrado.');
      }

      setCepResult({
        cep: (data.cep ?? sanitizedCep).replace(/\D/g, ''),
        logradouro: data.logradouro ?? '',
        complemento: data.complemento ?? '',
        bairro: data.bairro ?? '',
        localidade: data.localidade ?? '',
        uf: data.uf ?? '',
        ibge: data.ibge ?? '',
        gia: data.gia ?? '',
        ddd: data.ddd ?? '',
        siafi: data.siafi ?? ''
      });
    } catch (cepSearchError) {
      const message =
        cepSearchError instanceof Error ? cepSearchError.message : 'Erro desconhecido ao consultar o CEP.';
      setCepError(message);
    } finally {
      setCepLoading(false);
    }
  }, [cepInput]);

  useEffect(() => {
    syncRuntimeAvailability();
    if (hasChromeRuntime()) {
      void loadTabs();
    }
  }, [loadTabs, syncRuntimeAvailability]);

  useEffect(() => {
    if (scrapableTabs.length === 0) {
      if (selectedTabId !== undefined) {
        setSelectedTabId(undefined);
      }
      setContent(undefined);
      return;
    }

    const selectedTab = selectedTabId ? tabLookup[selectedTabId] : undefined;
    if (!selectedTab || !isScrapableTab(selectedTab)) {
      const fallback = scrapableTabs[0];
      if (fallback?.id !== undefined && fallback.id !== selectedTabId) {
        setSelectedTabId(fallback.id);
        setContent(undefined);
      }
    }
  }, [scrapableTabs, selectedTabId, tabLookup]);

  useEffect(() => {
    if (!selectedTabId || !tabLookup[selectedTabId]) {
      return;
    }
    const tab = tabLookup[selectedTabId];
    if (!isScrapableTab(tab)) {
      setToast({
        type: 'error',
        message: 'Esta aba não permite captura (protocolos http/https apenas). Selecione outra aba.'
      });
      return;
    }
    if (!content || content.tabId !== tab.id) {
      void fetchContent(tab.id!);
    }
  }, [content, fetchContent, selectedTabId, tabLookup]);

  useEffect(() => {
    if (!toast) {
      return;
    }
    const timeout = setTimeout(dismissToast, 4000);
    return () => clearTimeout(timeout);
  }, [dismissToast, toast]);

  if (!isRuntimeAvailable) {
    return (
      <main className="flex min-h-screen w-[380px] items-center justify-center bg-slate-950 px-6 py-10">
        <UnsupportedRuntime />
      </main>
    );
  }

  return (
    <main
      className="mx-auto flex min-h-screen max-w-none flex-col gap-4 overflow-y-auto bg-slate-950 px-5 py-5"
      style={{ width: 392 }}
    >
      <header className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4 shadow-sm">
        <p className="text-[11px] uppercase tracking-[0.24em] text-primary-300">TabFlow Capture</p>
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1">
            <h1 className="text-lg font-semibold leading-tight text-slate-100">Scraper inteligente de abas</h1>
            <p className="mt-1 text-[12px] text-slate-400 leading-snug">
              Visualize as abas abertas, selecione os dados relevantes e envie com segurança para a sua API.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="mt-1 inline-flex items-center justify-center rounded-full border border-primary-500/40 bg-primary-500/20 p-2 text-primary-100 transition hover:border-primary-400 hover:bg-primary-500/30"
            title="Atualizar abas"
          >
            <ArrowPathIcon className={clsx('h-4 w-4', loadingTabs && 'animate-spin')} />
          </button>
        </div>
      </header>

      {toast && (
        <div
          role="status"
          className={clsx(
            'rounded-xl border px-3 py-2 text-xs shadow-lg',
            toast.type === 'success'
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-200'
              : 'border-red-400/40 bg-red-500/10 text-red-200'
          )}
        >
          <span className="inline-flex items-center gap-2">
            <BoltIcon className="h-4 w-4" />
            {toast.message}
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-700/40 bg-red-900/20 px-3 py-2 text-xs text-red-200">{error}</div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <p>Total de abas</p>
          <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-100">
            {groups.reduce((total, group) => total + group.tabs.length, 0)}
          </span>
        </div>
        <div className="mt-3 max-h-52 space-y-3 overflow-y-auto pr-1">
          {loadingTabs ? (
            <EmptyState title="Carregando abas" description="Buscando abas abertas no navegador." />
          ) : (
            <TabGroupList
              groups={groups}
              selectedTabId={selectedTabId}
              onSelect={handleSelectTab}
              isTabSelectable={(tab) => isScrapableTab(tab)}
              onSelectBlocked={(tab) =>
                setToast({
                  type: 'error',
                  message:
                    tab.url && !isScrapableTab(tab)
                      ? 'Não é possível capturar abas internas do navegador (chrome://, about://, etc.).'
                      : 'Aba inválida para captura.'
                })
              }
            />
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-3 text-xs">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <MapPinIcon className="h-5 w-5 text-primary-300" /> Consultar CEP (ViaCEP)
        </h2>
        <label className="block">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">CEP</span>
          <div className="mt-1 flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              pattern="\d*"
              maxLength={9}
              value={formattedCepInput}
              onChange={(event) => setCepInput(event.target.value.replace(/\D/g, '').slice(0, 8))}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void handleCepSearch();
                }
              }}
              placeholder="00000-000"
              className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none transition focus:border-primary-400 focus:ring-2 focus:ring-primary-500/40"
            />
            <button
              type="button"
              onClick={() => void handleCepSearch()}
              disabled={cepInput.length !== 8 || cepLoading}
              className={clsx(
                'inline-flex items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition',
                cepInput.length !== 8 || cepLoading
                  ? 'cursor-not-allowed border border-slate-700 bg-slate-800 text-slate-500'
                  : 'border border-primary-500/40 bg-primary-500/20 text-primary-100 hover:border-primary-400 hover:bg-primary-500/30'
              )}
            >
              {cepLoading ? 'Consultando...' : 'Consultar'}
            </button>
          </div>
        </label>

        {cepError && <p className="text-[11px] text-red-300">{cepError}</p>}

        {cepResult && !cepError && (
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs text-slate-300">
            <p className="text-sm font-semibold text-slate-100">
              {formatCepDisplay(cepResult.cep)} • {cepResult.localidade || 'Cidade desconhecida'} - {cepResult.uf || '--'}
            </p>
            <p className="text-xs text-slate-200">
              {[
                cepResult.logradouro,
                cepResult.bairro
              ]
                .filter((value) => Boolean(value) && value.trim().length > 0)
                .join(' • ') || 'Endereço não informado.'}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Complemento" value={cepResult.complemento} />
              <Field label="DDD" value={cepResult.ddd} />
              <Field label="IBGE" value={cepResult.ibge} />
              <Field label="SIAFI" value={cepResult.siafi} />
            </div>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <h2 className="text-sm font-semibold text-slate-200">Dados incluídos na captura</h2>
        <p className="mt-1 text-[11px] text-slate-400">
          Ajuste abaixo quais seções do conteúdo capturado você deseja visualizar e exportar manualmente.
        </p>
        <div className="mt-3 space-y-2 text-xs">
          <SectionSelector selection={selection} onChange={setSelection} />
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-[11px] text-slate-400">
            <p className="font-medium text-slate-300">Seções ativas</p>
            <p className="mt-1 text-xs text-slate-200">{formatPayloadSummary(selection)}</p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 text-xs">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <SparklesIcon className={clsx('h-5 w-5', loadingContent && 'animate-spin')} /> Conteúdo capturado
        </h2>
        <p className="mt-1 text-[11px] text-slate-400">
          A captura ocorre sob demanda diretamente na aba selecionada.
        </p>
        <div className="mt-3 max-h-56 overflow-y-auto pr-1">
          {loadingContent && (
            <EmptyState title="Coletando dados" description="Executando a raspagem na aba ativa." />
          )}
          {!loadingContent && content && <ContentPreview content={content} />}
          {!loadingContent && !content && (
            <EmptyState title="Aguardando seleção" description="Escolha uma aba na lista de abas." />
          )}
        </div>
        <div className="mt-3 space-y-2 text-xs text-slate-400">
          <p className="font-medium text-slate-300">Exportar manualmente</p>
          <button
            type="button"
            onClick={() => {
              if (!content) {
                setToast({ type: 'error', message: 'Nenhum conteúdo para exportar.' });
                return;
              }
              const payload = applySectionSelection(content, selection);
              void navigator.clipboard
                .writeText(JSON.stringify(payload, null, 2))
                .then(() => setToast({ type: 'success', message: 'Payload copiado para a área de transferência.' }))
                .catch(() => setToast({ type: 'error', message: 'Falha ao copiar payload.' }));
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-primary-500/40 px-3 py-2 text-sm font-semibold transition hover:border-primary-400 hover:bg-primary-500/20 hover:text-primary-100"
          >
            Copiar payload JSON
          </button>
        </div>
      </section>
    </main>
  );
};

export default Page;
