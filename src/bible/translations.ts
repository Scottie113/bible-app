import almeida from '@/data/bibles/almeida';
import asv from '@/data/bibles/asv';
import blivre from '@/data/bibles/blivre';
import blivretr from '@/data/bibles/blivretr';
import bltpt from '@/data/bibles/bltpt';
import bpm from '@/data/bibles/bpm';
import bsb from '@/data/bibles/bsb';
import cuvs from '@/data/bibles/cuvs';
import cuvt from '@/data/bibles/cuvt';
import feb from '@/data/bibles/feb';
import kjv from '@/data/bibles/kjv';
import lsg from '@/data/bibles/lsg';
import nva from '@/data/bibles/nva';
import occbs from '@/data/bibles/occbs';
import occbt from '@/data/bibles/occbt';
import onbv from '@/data/bibles/onbv';
import rv1909 from '@/data/bibles/rv1909';
import tftpt from '@/data/bibles/tftpt';
import ulbpt from '@/data/bibles/ulbpt';
import wcb from '@/data/bibles/wcb';
import web from '@/data/bibles/web';

import { placeholderYouVersion, youVersionTranslations } from './remote';
import type { Translation } from './types';

/**
 * Every modern translation the app can show. To add a bundled one, run
 * scripts/import-vpl.mjs and add an entry here; only bundle texts that are
 * public domain or openly licensed (see README). Licensed versions (ESV, and the
 * YouVersion ones from remote.ts) are fetched a chapter at a time instead.
 */
export const TRANSLATIONS: Translation[] = [
  {
    id: 'kjv',
    abbreviation: 'KJV',
    name: 'King James Version (1769)',
    language: 'en',
    license: 'Public domain (outside the UK)',
    source: 'eBible.org eng-kjv2006',
    load: kjv,
  },
  {
    id: 'web',
    abbreviation: 'WEB',
    name: 'World English Bible',
    language: 'en',
    license: 'Public domain',
    source: 'eBible.org eng-web',
    load: web,
  },
  {
    id: 'bsb',
    abbreviation: 'BSB',
    name: 'Berean Standard Bible',
    language: 'en',
    license: 'Public domain',
    source: 'eBible.org engbsb',
    load: bsb,
  },
  {
    id: 'asv',
    abbreviation: 'ASV',
    name: 'American Standard Version (1901)',
    language: 'en',
    license: 'Public domain',
    source: 'eBible.org eng-asv',
    load: asv,
  },
  {
    id: 'esv',
    abbreviation: 'ESV',
    name: 'English Standard Version',
    language: 'en',
    license: 'Crossway ESV API terms (non-commercial)',
    source: 'api.esv.org',
    notice:
      'Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, ' +
      'a publishing ministry of Good News Publishers. Used by permission. All rights reserved.',
    link: { label: 'www.esv.org', url: 'https://www.esv.org' },
    remote: { provider: 'esv' },
  },
  {
    id: 'cuvs',
    abbreviation: '和合本 简',
    name: '和合本 (简体) Chinese Union Version, Simplified',
    language: 'zh-Hans',
    license: 'Public domain',
    source: 'eBible.org cmn-cu89s',
    load: cuvs,
  },
  {
    id: 'cuvt',
    abbreviation: '和合本 繁',
    name: '和合本 (繁體) Chinese Union Version, Traditional',
    language: 'zh-Hant',
    license: 'Public domain',
    source: 'eBible.org cmn-cu89t',
    load: cuvt,
  },
  {
    id: 'occbs',
    abbreviation: '当代译本',
    name: 'Biblica® 圣经当代译本开放资源 Open Chinese Contemporary Bible (简体)',
    language: 'zh-Hans',
    license: 'CC BY-SA 4.0',
    source: 'eBible.org cmncbs',
    notice:
      'Biblica® 圣经当代译本™开放资源 版权所有 © 1979, 2005, 2007, 2011, 2022 Biblica, Inc. ' +
      'Biblica® Open Chinese Contemporary Bible™ (Simplified Script), © Biblica, Inc. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Unmodified text from eBible.org.',
    load: occbs,
  },
  {
    id: 'occbt',
    abbreviation: '當代譯本',
    name: 'Biblica® 聖經當代譯本開放資源 Open Chinese Contemporary Bible (繁體)',
    language: 'zh-Hant',
    license: 'CC BY-SA 4.0',
    source: 'eBible.org cmncbt',
    notice:
      'Biblica® 聖經當代譯本™開放資源 版權所有 © 1979, 2005, 2007, 2012, 2023 Biblica, Inc. ' +
      'Biblica® Open Chinese Contemporary Bible™ (Traditional Script), © Biblica, Inc. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Unmodified text from eBible.org.',
    load: occbt,
  },
  {
    id: 'wcb',
    abbreviation: '世界中文',
    name: '世界中文圣经 World Chinese Bible (简体, translation draft)',
    language: 'zh-Hans',
    license: 'Public domain',
    source: 'eBible.org cmnswcb',
    load: wcb,
  },
  {
    id: 'feb',
    abbreviation: '易读圣经',
    name: '免费的易读圣经 Free Easy-to-read Bible (简体, New Testament)',
    language: 'zh-Hans',
    license: 'CC BY-SA 4.0',
    source: 'eBible.org cmnfeb',
    coverage: 'nt',
    notice:
      '免费的易读圣经 Free Easy-to-read Bible © 2022 Free Bible Ministry, Inc. Developed from the Free Bible Version. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Text from eBible.org.',
    load: feb,
  },
  {
    id: 'lsg',
    abbreviation: 'LSG',
    name: 'Louis Segond 1910 (Français)',
    language: 'fr',
    license: 'Public domain',
    source: 'eBible.org fraLSG',
    load: lsg,
  },
  {
    id: 'rv1909',
    abbreviation: 'RV1909',
    name: 'Reina-Valera 1909 (Español)',
    language: 'es',
    license: 'Public domain',
    source: 'eBible.org spaRV1909',
    load: rv1909,
  },
  {
    id: 'almeida',
    abbreviation: 'Almeida 1911',
    name: 'Almeida 1911 (Português)',
    language: 'pt',
    license: 'Public domain',
    source: 'CrossWire PorAlmeida1911',
    notice: 'Bíblia Sagrada, tradução de João Ferreira de Almeida, reimpressão de 1911. Domínio público. Texto do módulo PorAlmeida1911 da CrossWire.',
    load: almeida,
  },
  {
    id: 'blivre',
    abbreviation: 'BLivre',
    name: 'Bíblia Livre (Português)',
    language: 'pt',
    license: 'CC BY 3.0 BR',
    source: 'CrossWire PorBLivre',
    notice:
      'Bíblia Livre © Diego Santos, Mario Sérgio e Marco Teles (sites.google.com/site/biblialivre). ' +
      'Licença Creative Commons Atribuição 3.0 Brasil (creativecommons.org/licenses/by/3.0/br). Texto do módulo PorBLivre da CrossWire, sem as notas.',
    load: blivre,
  },
  {
    id: 'blivretr',
    abbreviation: 'BLivre TR',
    name: 'Bíblia Livre, Textus Receptus (Português)',
    language: 'pt',
    license: 'CC BY 3.0 BR',
    source: 'eBible.org porbr2018',
    notice:
      'Bíblia Livre (edição Textus Receptus) © 2018 Diego Santos, Mario Sérgio e Marco Teles (sites.google.com/site/biblialivre). ' +
      'Licença Creative Commons Atribuição 3.0 Brasil (creativecommons.org/licenses/by/3.0/br). Texto do eBible.org.',
    load: blivretr,
  },
  {
    id: 'onbv',
    abbreviation: 'NBV',
    name: 'Biblica® Nova Bíblia Viva (Português)',
    language: 'pt',
    license: 'CC BY-SA 4.0',
    source: 'eBible.org poronbv',
    notice:
      'Biblica® Open Nova Bíblia Viva™ Copyright © 2007, 2010 by Biblica, Inc. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Unmodified text from eBible.org.',
    load: onbv,
  },
  {
    id: 'bpm',
    abbreviation: 'BPM',
    name: 'Bíblia Portuguesa Mundial (Português)',
    language: 'pt',
    license: 'Public domain',
    source: 'eBible.org porbrbsl',
    notice: 'Bíblia Portuguesa Mundial. Domínio público. Rascunho de tradução ainda em revisão, segundo os seus autores. Texto do eBible.org.',
    load: bpm,
  },
  {
    id: 'nva',
    abbreviation: 'NVA',
    name: 'Bíblia Nova Versão de Acesso Livre (Português)',
    language: 'pt',
    license: 'CC BY-SA 4.0',
    source: 'CrossWire PorNVA',
    notice:
      'Bíblia Nova Versão de Acesso Livre (NVA), baseada na Unlocked Literal Bible. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Texto do módulo PorNVA da CrossWire, sem as notas.',
    load: nva,
  },
  {
    id: 'ulbpt',
    abbreviation: 'ULB',
    name: 'Unlocked Literal Bible (Português do Brasil)',
    language: 'pt',
    license: 'CC BY-SA 4.0',
    source: 'Door43 pt-br_ulb v6.9',
    notice:
      'Brazilian Portuguese Unlocked Literal Bible, Door43 (git.door43.org/Door43-Catalog/pt-br_ulb). ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Footnotes and headings not shown.',
    load: ulbpt,
  },
  {
    id: 'tftpt',
    abbreviation: 'TfT',
    name: 'Tradução para Tradutores (Português, Novo Testamento)',
    language: 'pt',
    license: 'CC BY-SA 4.0',
    source: 'eBible.org portft',
    coverage: 'nt',
    notice:
      'A Bíblia Sagrada, Tradução para Tradutores © 2018 Ellis W. Deibler, Jr. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Text from eBible.org.',
    load: tftpt,
  },
  {
    id: 'bltpt',
    abbreviation: 'BLT',
    name: 'Bíblia Livre Para Todos (Português, Novo Testamento)',
    language: 'pt',
    license: 'CC BY-SA 4.0',
    source: 'eBible.org porblt',
    coverage: 'nt',
    notice:
      'Bíblia Livre Para Todos © 2022 Free Bible Ministry, Inc. ' +
      'Licensed under CC BY-SA 4.0 (creativecommons.org/licenses/by-sa/4.0). Text from eBible.org.',
    load: bltpt,
  },
];

export const DEFAULT_TRANSLATION = 'kjv';

/** Bundled and ESV versions, then the YouVersion versions this app is licensed for. */
export function allTranslations(): Translation[] {
  return [...TRANSLATIONS, ...youVersionTranslations()];
}

/** Known id: listed, or a YouVersion id whose details haven't arrived yet. */
export function isKnownTranslation(id: string): boolean {
  return TRANSLATIONS.some((t) => t.id === id) || /^yv-d+$/.test(id);
}

export function getTranslation(id: string | undefined): Translation {
  return allTranslations().find((t) => t.id === id) ?? (id ? placeholderYouVersion(id) : undefined) ?? TRANSLATIONS[0];
}
