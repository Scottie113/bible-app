import type { Locale } from './index';

/**
 * Grammar terms used by src/bible/morphology.ts, in each interface language:
 * [English, 简体, 繁體, Español, Français]. Longer phrases are matched first.
 */
const TERMS: [string, string, string, string, string][] = [
  ['Correlative/interrogative pronoun', '相关／疑问代词', '相關／疑問代名詞', 'Pronombre correlativo/interrogativo', 'Pronom corrélatif/interrogatif'],
  ['Personal pronoun', '人称代词', '人稱代名詞', 'Pronombre personal', 'Pronom personnel'],
  ['Relative pronoun', '关系代词', '關係代名詞', 'Pronombre relativo', 'Pronom relatif'],
  ['Reciprocal pronoun', '相互代词', '相互代名詞', 'Pronombre recíproco', 'Pronom réciproque'],
  ['Demonstrative pronoun', '指示代词', '指示代名詞', 'Pronombre demostrativo', 'Pronom démonstratif'],
  ['Correlative pronoun', '相关代词', '相關代名詞', 'Pronombre correlativo', 'Pronom corrélatif'],
  ['Interrogative pronoun', '疑问代词', '疑問代名詞', 'Pronombre interrogativo', 'Pronom interrogatif'],
  ['Indefinite pronoun', '不定代词', '不定代名詞', 'Pronombre indefinido', 'Pronom indéfini'],
  ['Reflexive pronoun', '反身代词', '反身代名詞', 'Pronombre reflexivo', 'Pronom réfléchi'],
  ['Possessive pronoun', '物主代词', '所有格代名詞', 'Pronombre posesivo', 'Pronom possessif'],
  ['Definite article', '定冠词', '定冠詞', 'Artículo definido', 'Article défini'],
  ['Object marker', '宾语标记', '受詞標記', 'Marcador de objeto', 'Marqueur d’objet'],
  ['Proper name', '专有名词', '專有名詞', 'Nombre propio', 'Nom propre'],
  ['Aramaic word', '亚兰文词', '亞蘭文詞', 'Palabra aramea', 'Mot araméen'],
  ['Hebrew word', '希伯来文词', '希伯來文詞', 'Palabra hebrea', 'Mot hébreu'],
  ['(Aramaic)', '（亚兰文）', '（亞蘭文）', '(Arameo)', '(Araméen)'],
  ['Interjection', '感叹词', '感嘆詞', 'Interjección', 'Interjection'],
  ['Preposition', '介词', '介系詞', 'Preposición', 'Préposition'],
  ['Conjunction', '连接词', '連接詞', 'Conjunción', 'Conjonction'],
  ['Conditional', '条件词', '條件詞', 'Condicional', 'Conditionnel'],
  ['Adjective', '形容词', '形容詞', 'Adjetivo', 'Adjectif'],
  ['Affirmation', '肯定词', '肯定詞', 'Afirmación', 'Affirmation'],
  ['Exhortation', '劝勉词', '勸勉詞', 'Exhortación', 'Exhortation'],
  ['Interrogative', '疑问词', '疑問詞', 'Interrogativo', 'Interrogatif'],
  ['Demonstrative', '指示词', '指示詞', 'Demostrativo', 'Démonstratif'],
  ['Negative', '否定词', '否定詞', 'Negación', 'Négation'],
  ['Relative', '关系词', '關係詞', 'Relativo', 'Relatif'],
  ['Particle', '小品词', '質詞', 'Partícula', 'Particule'],
  ['Pronoun', '代词', '代名詞', 'Pronombre', 'Pronom'],
  ['Article', '冠词', '冠詞', 'Artículo', 'Article'],
  ['Adverb', '副词', '副詞', 'Adverbio', 'Adverbe'],
  ['Suffix', '词尾', '詞尾', 'Sufijo', 'Suffixe'],
  ['Verb', '动词', '動詞', 'Verbo', 'Verbe'],
  ['Noun', '名词', '名詞', 'Sustantivo', 'Nom'],
  // tenses
  ['second pluperfect', '第二过去完成时', '第二過去完成式', 'pluscuamperfecto segundo', 'plus-que-parfait second'],
  ['second perfect', '第二完成时', '第二完成式', 'perfecto segundo', 'parfait second'],
  ['second aorist', '第二不定过去时', '第二不定過去式', 'aoristo segundo', 'aoriste second'],
  ['second future', '第二将来时', '第二未來式', 'futuro segundo', 'futur second'],
  ['pluperfect', '过去完成时', '過去完成式', 'pluscuamperfecto', 'plus-que-parfait'],
  ['sequential perfect', '连续完成式', '連續完成式', 'perfecto consecutivo', 'parfait consécutif'],
  ['sequential imperfect', '连续未完成式', '連續未完成式', 'imperfecto consecutivo', 'imparfait consécutif'],
  ['imperfect', '未完成式', '未完成式', 'imperfecto', 'imparfait'],
  ['perfect', '完成式', '完成式', 'perfecto', 'parfait'],
  ['present', '现在时', '現在式', 'presente', 'présent'],
  ['future', '将来时', '未來式', 'futuro', 'futur'],
  ['aorist', '不定过去时', '不定過去式', 'aoristo', 'aoriste'],
  // voices
  ['middle or passive deponent', '关身或被动异态', '關身或被動異態', 'deponente media o pasiva', 'déponent moyen ou passif'],
  ['middle deponent', '关身异态', '關身異態', 'deponente media', 'déponent moyen'],
  ['passive deponent', '被动异态', '被動異態', 'deponente pasiva', 'déponent passif'],
  ['middle or passive', '关身或被动', '關身或被動', 'media o pasiva', 'moyen ou passif'],
  ['impersonal active', '无人称主动', '無人稱主動', 'activa impersonal', 'actif impersonnel'],
  ['no voice', '无语态', '無語態', 'sin voz', 'sans voix'],
  ['active participle', '主动分词', '主動分詞', 'participio activo', 'participe actif'],
  ['passive participle', '被动分词', '被動分詞', 'participio pasivo', 'participe passif'],
  ['imperative participle', '命令分词', '命令分詞', 'participio imperativo', 'participe impératif'],
  ['active', '主动', '主動', 'activa', 'actif'],
  ['middle', '关身', '關身', 'media', 'moyen'],
  ['passive', '被动', '被動', 'pasiva', 'passif'],
  // moods and Hebrew verb forms
  ['infinitive absolute', '独立不定词', '獨立不定詞', 'infinitivo absoluto', 'infinitif absolu'],
  ['infinitive construct', '附属不定词', '附屬不定詞', 'infinitivo constructo', 'infinitif construit'],
  ['indicative', '直说语气', '直說語氣', 'indicativo', 'indicatif'],
  ['subjunctive', '假设语气', '假設語氣', 'subjuntivo', 'subjonctif'],
  ['optative', '祈愿语气', '祈願語氣', 'optativo', 'optatif'],
  ['imperative', '命令式', '命令式', 'imperativo', 'impératif'],
  ['infinitive', '不定词', '不定詞', 'infinitivo', 'infinitif'],
  ['participle', '分词', '分詞', 'participio', 'participe'],
  ['cohortative', '鼓励式', '鼓勵式', 'cohortativo', 'cohortatif'],
  ['jussive', '祈使式', '祈使式', 'yusivo', 'jussif'],
  // case, number, gender, person, state
  ['nominative', '主格', '主格', 'nominativo', 'nominatif'],
  ['genitive', '属格', '屬格', 'genitivo', 'génitif'],
  ['dative', '与格', '與格', 'dativo', 'datif'],
  ['accusative', '宾格', '受格', 'acusativo', 'accusatif'],
  ['vocative', '呼格', '呼格', 'vocativo', 'vocatif'],
  ['singular', '单数', '單數', 'singular', 'singulier'],
  ['plural', '复数', '複數', 'plural', 'pluriel'],
  ['dual', '双数', '雙數', 'dual', 'duel'],
  ['both genders', '两性', '兩性', 'ambos géneros', 'les deux genres'],
  ['masculine', '阳性', '陽性', 'masculino', 'masculin'],
  ['feminine', '阴性', '陰性', 'femenino', 'féminin'],
  ['neuter', '中性', '中性', 'neutro', 'neutre'],
  ['common', '通性', '通性', 'común', 'commun'],
  ['1st person', '第一人称', '第一人稱', '1.ª persona', '1re personne'],
  ['2nd person', '第二人称', '第二人稱', '2.ª persona', '2e personne'],
  ['3rd person', '第三人称', '第三人稱', '3.ª persona', '3e personne'],
  ['absolute', '独立形', '獨立形', 'absoluto', 'absolu'],
  ['construct', '附属形', '附屬形', 'constructo', 'construit'],
  ['determined', '定形', '定形', 'determinado', 'déterminé'],
];

const COLUMN: Record<Exclude<Locale, 'en'>, number> = { 'zh-Hans': 1, 'zh-Hant': 2, es: 3, fr: 4 };
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const PATTERN = new RegExp(
  `(?<![\\p{L}])(${[...TERMS].sort((a, b) => b[0].length - a[0].length).map((r) => escape(r[0])).join('|')})(?![\\p{L}])`,
  'giu',
);
const BY_TERM = new Map(TERMS.map((r) => [r[0].toLowerCase(), r]));

/** Translate an English grammar description such as "Verb · aorist active indicative · 3rd person singular". */
export function translateGrammar(text: string, locale: Locale): string {
  if (locale === 'en') return text;
  const col = COLUMN[locale];
  return text.replace(PATTERN, (m) => BY_TERM.get(m.toLowerCase())?.[col] ?? m);
}
