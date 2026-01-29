import { Switch } from '@headlessui/react';
import clsx from 'clsx';
import type { FC } from 'react';

import type { ContentSectionKey, SectionSelection } from '@/shared/types';

const SECTION_COPY: Record<ContentSectionKey, { label: string; description: string }> = {
  title: {
    label: 'Título da página',
    description: 'Texto exibido na aba e principal identificação do conteúdo.'
  },
  description: {
    label: 'Descrição',
    description: 'Resumo curto, normalmente vindo da meta tag description.'
  },
  keywords: {
    label: 'Palavras-chave',
    description: 'Lista de palavras-chave publicadas pela página.'
  },
  headings: {
    label: 'Cabeçalhos (H1-H3)',
    description: 'Estrutura hierárquica de títulos que indica tópicos principais.'
  },
  anchors: {
    label: 'Links (Âncoras)',
    description: 'Todos os links encontrados com texto visível e destino absoluto.'
  },
  meta: {
    label: 'Meta tags',
    description: 'Coleção de metadados nomeados úteis para SEO e integrações.'
  },
  selectedText: {
    label: 'Trecho selecionado',
    description: 'Texto destacado manualmente antes da coleta, útil para contexto adicional.'
  }
};

interface SectionSelectorProps {
  selection: SectionSelection;
  onChange: (selection: SectionSelection) => void;
}

export const SectionSelector: FC<SectionSelectorProps> = ({ selection, onChange }) => {
  const handleToggle = (key: ContentSectionKey, value: boolean) => {
    onChange({
      ...selection,
      [key]: value
    });
  };

  return (
    <div className="space-y-4">
      {Object.entries(SECTION_COPY).map(([key, copy]) => {
        const typedKey = key as ContentSectionKey;
        const enabled = selection[typedKey];
        return (
          <div
            key={key}
            className={clsx(
              'flex items-center justify-between gap-4 rounded-xl border px-4 py-3 transition-all',
              enabled ? 'border-primary-400 bg-primary-500/10 shadow-inner shadow-primary-500/20' : 'border-slate-800 bg-slate-900/60'
            )}
          >
            <div>
              <p className="text-sm font-semibold text-slate-100">{copy.label}</p>
              <p className="text-xs text-slate-400">{copy.description}</p>
            </div>
            <Switch
              checked={enabled}
              onChange={(value) => handleToggle(typedKey, value)}
              className={clsx(
                'inline-flex h-7 w-12 items-center rounded-full border transition-all',
                enabled
                  ? 'border-primary-400 bg-primary-500/80'
                  : 'border-slate-700 bg-slate-800'
              )}
            >
              <span
                className={clsx(
                  'inline-block h-5 w-5 transform rounded-full bg-white transition',
                  enabled ? 'translate-x-5' : 'translate-x-1'
                )}
              />
            </Switch>
          </div>
        );
      })}
    </div>
  );
};
