import { mergeAttributes, Node, NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from '@tiptap/react';
import { createContext, useContext, useEffect, useState } from 'react';

import { t } from '@/i18n';

import type { VerseLookup } from './rich-editor';

type VerseCardContextValue = {
  getVerse: (reference: string, translationId?: string) => Promise<VerseLookup>;
};
export const VerseCardContext = createContext<VerseCardContextValue>({
  getVerse: async () => ({ error: '' }),
});

/**
 * A quote from a licensed version (ESV, NIV…). Their terms limit how much text may be
 * stored, so the document saves only the reference and version ("John 3:16", "esv");
 * the words are fetched each time the document is shown, with the required notice.
 */
export const VerseCard = Node.create({
  name: 'verseCard',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return { reference: { default: '' }, translation: { default: '' }, abbreviation: { default: '' } };
  },
  parseHTML() {
    return [
      {
        tag: 'div[data-verse-card]',
        getAttrs: (el) => {
          const d = (el as HTMLElement).dataset;
          return { reference: d.reference, translation: d.translation, abbreviation: d.abbreviation };
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes({
        'data-verse-card': '',
        'data-reference': HTMLAttributes.reference,
        'data-translation': HTMLAttributes.translation,
        'data-abbreviation': HTMLAttributes.abbreviation,
      }),
    ];
  },
  // The saved plain text (search, verse markers) gets the reference only, never the words.
  renderText({ node }) {
    return `${node.attrs.reference} (${node.attrs.abbreviation})`;
  },
  addNodeView() {
    return ReactNodeViewRenderer(VerseCardView);
  },
});

function VerseCardView({ node, selected, deleteNode }: ReactNodeViewProps) {
  const { getVerse } = useContext(VerseCardContext);
  const reference = node.attrs.reference as string;
  const translation = node.attrs.translation as string;
  const key = `${translation}|${reference}`;
  // The answer is kept with the reference it was for, so a changed reference shows "…" again.
  const [loaded, setLoaded] = useState<{ key: string; result: VerseLookup } | null>(null);
  const result = loaded?.key === key ? loaded.result : null;

  useEffect(() => {
    let live = true;
    getVerse(reference, translation).then(
      (r) => live && setLoaded({ key, result: r }),
      () => live && setLoaded({ key, result: { error: t('ed.verseUnavailable') } }),
    );
    return () => {
      live = false;
    };
  }, [getVerse, reference, translation, key]);

  return (
    <NodeViewWrapper className={`note-card verse-card${selected ? ' selected' : ''}`} data-drag-handle contentEditable={false}>
      <div className="note-card-head">
        <strong className="verse-card-ref">
          {reference} ({node.attrs.abbreviation as string})
        </strong>
        <button type="button" className="note-card-remove" title={t('ed.removeVerse')} onClick={deleteNode}>
          ✕
        </button>
      </div>
      {!result ? (
        <div className="verse-card-muted">…</div>
      ) : 'error' in result ? (
        <div className="verse-card-muted">{result.error || t('ed.verseUnavailable')}</div>
      ) : (
        <>
          <div className="verse-card-text">“{result.text}”</div>
          {(result.notice || result.link) && (
            <div className="verse-card-notice">
              {result.notice}{' '}
              {result.link && (
                <a href={result.link.url} target="_blank" rel="noreferrer">
                  {result.link.label}
                </a>
              )}
            </div>
          )}
        </>
      )}
    </NodeViewWrapper>
  );
}
