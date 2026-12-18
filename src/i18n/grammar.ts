import type { Locale } from './index';

/**
 * Grammar terms used by src/bible/morphology.ts, in each interface language:
 * [English, 简体, 繁體, Español, Français, Português]. Longer phrases are matched first.
 */
const TERMS: [string, string, string, string, string, string][] = [
  ['Correlative/interrogative pronoun', '相关／疑问代词', '相關／疑問代名詞', 'Pronombre correlativo/interrogativo', 'Pronom corrélatif/interrogatif', 'Pronome correlativo/interrogativo'],
  ['Personal pronoun', '人称代词', '人稱代名詞', 'Pronombre personal', 'Pronom personnel', 'Pronome pessoal'],
  ['Relative pronoun', '关系代词', '關係代名詞', 'Pronombre relativo', 'Pronom relatif', 'Pronome relativo'],
  ['Reciprocal pronoun', '相互代词', '相互代名詞', 'Pronombre recíproco', 'Pronom réciproque', 'Pronome recíproco'],
  ['Demonstrative pronoun', '指示代词', '指示代名詞', 'Pronombre demostrativo', 'Pronom démonstratif', 'Pronome demonstrativo'],
  ['Correlative pronoun', '相关代词', '相關代名詞', 'Pronombre correlativo', 'Pronom corrélatif', 'Pronome correlativo'],
  ['Interrogative pronoun', '疑问代词', '疑問代名詞', 'Pronombre interrogativo', 'Pronom interrogatif', 'Pronome interrogativo'],
  ['Indefinite pronoun', '不定代词', '不定代名詞', 'Pronombre indefinido', 'Pronom indéfini', 'Pronome indefinido'],
  ['Reflexive pronoun', '反身代词', '反身代名詞', 'Pronombre reflexivo', 'Pronom réfléchi', 'Pronome reflexivo'],
  ['Possessive pronoun', '物主代词', '所有格代名詞', 'Pronombre posesivo', 'Pronom possessif', 'Pronome possessivo'],
  ['Definite article', '定冠词', '定冠詞', 'Artículo definido', 'Article défini', 'Artigo definido'],
  ['Object marker', '宾语标记', '受詞標記', 'Marcador de objeto', 'Marqueur d’objet', 'Marcador de objeto'],
  ['Proper name', '专有名词', '專有名詞', 'Nombre propio', 'Nom propre', 'Nome próprio'],
  ['Aramaic word', '亚兰文词', '亞蘭文詞', 'Palabra aramea', 'Mot araméen', 'Palavra aramaica'],
  ['Hebrew word', '希伯来文词', '希伯來文詞', 'Palabra hebrea', 'Mot hébreu', 'Palavra hebraica'],
  ['(Aramaic)', '（亚兰文）', '（亞蘭文）', '(Arameo)', '(Araméen)', '(Aramaico)'],
  ['Interjection', '感叹词', '感嘆詞', 'Interjección', 'Interjection', 'Interjeição'],
  ['Preposition', '介词', '介系詞', 'Preposición', 'Préposition', 'Preposição'],
  ['Conjunction', '连接词', '連接詞', 'Conjunción', 'Conjonction', 'Conjunção'],
  ['Conditional', '条件词', '條件詞', 'Condicional', 'Conditionnel', 'Condicional'],
  ['Adjective', '形容词', '形容詞', 'Adjetivo', 'Adjectif', 'Adjetivo'],
  ['Affirmation', '肯定词', '肯定詞', 'Afirmación', 'Affirmation', 'Afirmação'],
  ['Exhortation', '劝勉词', '勸勉詞', 'Exhortación', 'Exhortation', 'Exortação'],
  ['Interrogative', '疑问词', '疑問詞', 'Interrogativo', 'Interrogatif', 'Interrogativo'],
  ['Demonstrative', '指示词', '指示詞', 'Demostrativo', 'Démonstratif', 'Demonstrativo'],
  ['Negative', '否定词', '否定詞', 'Negación', 'Négation', 'Negação'],
  ['Relative', '关系词', '關係詞', 'Relativo', 'Relatif', 'Relativo'],
  ['Particle', '小品词', '質詞', 'Partícula', 'Particule', 'Partícula'],
  ['Pronoun', '代词', '代名詞', 'Pronombre', 'Pronom', 'Pronome'],
  ['Article', '冠词', '冠詞', 'Artículo', 'Article', 'Artigo'],
  ['Adverb', '副词', '副詞', 'Adverbio', 'Adverbe', 'Advérbio'],
  ['Suffix', '词尾', '詞尾', 'Sufijo', 'Suffixe', 'Sufixo'],
  ['Verb', '动词', '動詞', 'Verbo', 'Verbe', 'Verbo'],
  ['Noun', '名词', '名詞', 'Sustantivo', 'Nom', 'Substantivo'],
  // tenses
  ['second pluperfect', '第二过去完成时', '第二過去完成式', 'pluscuamperfecto segundo', 'plus-que-parfait second', 'mais-que-perfeito segundo'],
  ['second perfect', '第二完成时', '第二完成式', 'perfecto segundo', 'parfait second', 'perfeito segundo'],
  ['second aorist', '第二不定过去时', '第二不定過去式', 'aoristo segundo', 'aoriste second', 'aoristo segundo'],
  ['second future', '第二将来时', '第二未來式', 'futuro segundo', 'futur second', 'futuro segundo'],
  ['pluperfect', '过去完成时', '過去完成式', 'pluscuamperfecto', 'plus-que-parfait', 'mais-que-perfeito'],
  ['sequential perfect', '连续完成式', '連續完成式', 'perfecto consecutivo', 'parfait consécutif', 'perfeito consecutivo'],
  ['sequential imperfect', '连续未完成式', '連續未完成式', 'imperfecto consecutivo', 'imparfait consécutif', 'imperfeito consecutivo'],
  ['imperfect', '未完成式', '未完成式', 'imperfecto', 'imparfait', 'imperfeito'],
  ['perfect', '完成式', '完成式', 'perfecto', 'parfait', 'perfeito'],
  ['present', '现在时', '現在式', 'presente', 'présent', 'presente'],
  ['future', '将来时', '未來式', 'futuro', 'futur', 'futuro'],
  ['aorist', '不定过去时', '不定過去式', 'aoristo', 'aoriste', 'aoristo'],
  // voices
  ['middle or passive deponent', '关身或被动异态', '關身或被動異態', 'deponente media o pasiva', 'déponent moyen ou passif', 'depoente média ou passiva'],
  ['middle deponent', '关身异态', '關身異態', 'deponente media', 'déponent moyen', 'depoente média'],
  ['passive deponent', '被动异态', '被動異態', 'deponente pasiva', 'déponent passif', 'depoente passiva'],
  ['middle or passive', '关身或被动', '關身或被動', 'media o pasiva', 'moyen ou passif', 'média ou passiva'],
  ['impersonal active', '无人称主动', '無人稱主動', 'activa impersonal', 'actif impersonnel', 'ativa impessoal'],
  ['no voice', '无语态', '無語態', 'sin voz', 'sans voix', 'sem voz'],
  ['active participle', '主动分词', '主動分詞', 'participio activo', 'participe actif', 'particípio ativo'],
  ['passive participle', '被动分词', '被動分詞', 'participio pasivo', 'participe passif', 'particípio passivo'],
  ['imperative participle', '命令分词', '命令分詞', 'participio imperativo', 'participe impératif', 'particípio imperativo'],
  ['active', '主动', '主動', 'activa', 'actif', 'ativa'],
  ['middle', '关身', '關身', 'media', 'moyen', 'média'],
  ['passive', '被动', '被動', 'pasiva', 'passif', 'passiva'],
  // moods and Hebrew verb forms
  ['infinitive absolute', '独立不定词', '獨立不定詞', 'infinitivo absoluto', 'infinitif absolu', 'infinitivo absoluto'],
  ['infinitive construct', '附属不定词', '附屬不定詞', 'infinitivo constructo', 'infinitif construit', 'infinitivo construto'],
  ['indicative', '直说语气', '直說語氣', 'indicativo', 'indicatif', 'indicativo'],
  ['subjunctive', '假设语气', '假設語氣', 'subjuntivo', 'subjonctif', 'subjuntivo'],
  ['optative', '祈愿语气', '祈願語氣', 'optativo', 'optatif', 'optativo'],
  ['imperative', '命令式', '命令式', 'imperativo', 'impératif', 'imperativo'],
  ['infinitive', '不定词', '不定詞', 'infinitivo', 'infinitif', 'infinitivo'],
  ['participle', '分词', '分詞', 'participio', 'participe', 'particípio'],
  ['cohortative', '鼓励式', '鼓勵式', 'cohortativo', 'cohortatif', 'coortativo'],
  ['jussive', '祈使式', '祈使式', 'yusivo', 'jussif', 'jussivo'],
  // case, number, gender, person, state
  ['nominative', '主格', '主格', 'nominativo', 'nominatif', 'nominativo'],
  ['genitive', '属格', '屬格', 'genitivo', 'génitif', 'genitivo'],
  ['dative', '与格', '與格', 'dativo', 'datif', 'dativo'],
  ['accusative', '宾格', '受格', 'acusativo', 'accusatif', 'acusativo'],
  ['vocative', '呼格', '呼格', 'vocativo', 'vocatif', 'vocativo'],
  ['singular', '单数', '單數', 'singular', 'singulier', 'singular'],
  ['plural', '复数', '複數', 'plural', 'pluriel', 'plural'],
  ['dual', '双数', '雙數', 'dual', 'duel', 'dual'],
  ['both genders', '两性', '兩性', 'ambos géneros', 'les deux genres', 'ambos os gêneros'],
  ['masculine', '阳性', '陽性', 'masculino', 'masculin', 'masculino'],
  ['feminine', '阴性', '陰性', 'femenino', 'féminin', 'feminino'],
  ['neuter', '中性', '中性', 'neutro', 'neutre', 'neutro'],
  ['common', '通性', '通性', 'común', 'commun', 'comum'],
  ['1st person', '第一人称', '第一人稱', '1.ª persona', '1re personne', '1.ª pessoa'],
  ['2nd person', '第二人称', '第二人稱', '2.ª persona', '2e personne', '2.ª pessoa'],
  ['3rd person', '第三人称', '第三人稱', '3.ª persona', '3e personne', '3.ª pessoa'],
  ['absolute', '独立形', '獨立形', 'absoluto', 'absolu', 'absoluto'],
  ['construct', '附属形', '附屬形', 'constructo', 'construit', 'construto'],
  ['determined', '定形', '定形', 'determinado', 'déterminé', 'determinado'],
];

const COLUMN: Record<Exclude<Locale, 'en'>, number> = { 'zh-Hans': 1, 'zh-Hant': 2, es: 3, fr: 4, pt: 5 };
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
