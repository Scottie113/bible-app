import asv from '@/data/bibles/asv';
import bsb from '@/data/bibles/bsb';
import cuvs from '@/data/bibles/cuvs';
import cuvt from '@/data/bibles/cuvt';
import feb from '@/data/bibles/feb';
import kjv from '@/data/bibles/kjv';
import lsg from '@/data/bibles/lsg';
import occbs from '@/data/bibles/occbs';
import occbt from '@/data/bibles/occbt';
import rv1909 from '@/data/bibles/rv1909';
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
