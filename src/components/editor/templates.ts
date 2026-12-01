import { t } from '@/i18n';
import type { RichContent } from '@/sync/types';

/** Starting points for a new document, written in the interface language. */
const h = (level: number, text: string): RichContent => ({ type: 'heading', attrs: { level }, content: [{ type: 'text', text }] });
const p = (text = ''): RichContent => (text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' });
const bullets = (...items: string[]): RichContent => ({
  type: 'bulletList',
  content: items.map((x) => ({ type: 'listItem', content: [p(x)] })),
});

export type Template = { id: string; name: string; description: string; title: string; content: RichContent | null };

export function getTemplates(): Template[] {
  return [
    { id: 'blank', name: t('tpl.blank'), description: t('tpl.blankDesc'), title: '', content: null },
    {
      id: 'sermon',
      name: t('tpl.sermon'),
      description: t('tpl.sermonDesc'),
      title: t('tpl.sermon.titlePrefix'),
      content: {
        type: 'doc',
        content: [
          h(1, t('tpl.sermon.h1')),
          p(t('tpl.sermon.mainText', { example: t('ex.passage') })),
          h(2, t('tpl.sermon.bigIdea')),
          p(t('tpl.sermon.bigIdeaText')),
          h(2, t('tpl.sermon.intro')),
          p(),
          h(2, t('tpl.sermon.point1')),
          p(t('tpl.sermon.supporting')),
          h(2, t('tpl.sermon.point2')),
          p(),
          h(2, t('tpl.sermon.point3')),
          p(),
          h(2, t('tpl.sermon.application')),
          bullets(t('tpl.sermon.believe'), t('tpl.sermon.do')),
          h(2, t('tpl.sermon.closing')),
          p(),
        ],
      },
    },
    {
      id: 'study',
      name: t('tpl.study'),
      description: t('tpl.studyDesc'),
      title: t('tpl.study.titlePrefix'),
      content: {
        type: 'doc',
        content: [
          h(1, t('tpl.study.h1')),
          p(t('tpl.study.want')),
          h(2, t('tpl.study.passages')),
          bullets('', ''),
          h(2, t('tpl.study.wordStudy')),
          p(t('tpl.study.wordStudyText')),
          h(2, t('tpl.study.other')),
          p(),
          h(2, t('tpl.study.questions')),
          { type: 'orderedList', content: [1, 2, 3].map(() => ({ type: 'listItem', content: [p()] })) },
          h(2, t('tpl.study.summary')),
          p(),
        ],
      },
    },
  ];
}
