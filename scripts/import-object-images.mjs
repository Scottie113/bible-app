// Pictures for the Bible objects page, chosen by hand from Wikimedia Commons. Looks up each
// file's licence, author and a web-sized copy, keeps only free licences (public domain, CC0,
// CC BY, CC BY-SA) and writes src/data/objects/images.json. The app shows the pictures from
// Commons with the credit line those licences ask for.
//
//   node scripts/import-object-images.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** object id -> [Commons file name, caption, author when Commons' own is unclear]. */
const PICTURES = {
  'noahs-ark': [
    ["Internal view of Noah's Ark Wellcome L0032185.jpg", 'Inside the ark, floor by floor: Athanasius Kircher, Arca Noë (1675)', 'Wellcome Collection'],
    ['Arca Noe, entry of animals, by A. Kircher. Wellcome L0013359.jpg', 'The animals going in: Athanasius Kircher, Arca Noë (1675)', 'Wellcome Collection'],
    ["Noah's Ark by Edward Hicks, 1846 (Philadelphia museum of art).jpg", 'Painting by Edward Hicks (1846)', 'Edward Hicks; Philadelphia Museum of Art'],
    ['Nuremberg chronicles f 11r 1.png', 'Woodcut from the Nuremberg Chronicle (1493)'],
    ['Ark van Noach - Krimpen aan den IJssel (28907522361).jpg', "Full-size replica built by Johan Huibers, the Netherlands, to Genesis' measurements"],
  ],
  tabernacle: [
    ['Holman The Tabernacle in the Wilderness.jpg', 'The tabernacle in the wilderness (Holman Bible, 1890)'],
    ['Stiftshuette Modell Timnapark.jpg', 'Life-size model of the tabernacle, Timna Park, Israel'],
    ['Holman The Holy Place.jpg', 'Inside the Holy Place (Holman Bible, 1890)'],
  ],
  temple: [
    ['Jerusalem Modell BW 2.JPG', "Herod's temple in the model of first-century Jerusalem, Israel Museum"],
    ['Model of Jerusalem in the Late Second Temple Period 102.jpg', 'Model of Jerusalem in the late Second Temple period, Israel Museum'],
  ],
  'ark-covenant': [
    ['Ark of covenant replica.jpg', 'Modern replica of the ark of the covenant'],
    ['Holman Furniture of the Tabernacle.jpg', 'The ark and the other furniture of the tabernacle (Holman Bible, 1890)'],
  ],
  altar: [
    ['Holman Altar of Sacrifice.jpg', 'The altar of burnt offering (Holman Bible, 1890)'],
    ['PikiWiki Israel 33677 An Altar in Tel Beer Sheva.JPG', 'Horned altar found at Beersheba (reconstructed), 8th century BC'],
  ],
  lampstand: [
    [
      'Carrying off the Menorah from the Temple in Jerusalem depicted on a frieze on the Arch of Titus in the Forum Romanum.JPG',
      'Roman soldiers carrying the temple lampstand to Rome: Arch of Titus, AD 81',
    ],
  ],
  showbread: [['Holman Furniture of the Tabernacle.jpg', 'The table of showbread with the other furniture (Holman Bible, 1890)']],
  incense: [['Holman The Altar of Incense.jpg', 'The altar of incense (Holman Bible, 1890)']],
  laver: [['Holman Molten Sea.jpg', "The great bronze basin (\"sea\") of Solomon's temple (Holman Bible, 1890)"]],
  ephod: [['Holman The High Priest in Full Dress.jpg', 'The high priest in the ephod and breastpiece (Holman Bible, 1890)']],
  breastpiece: [
    ['Holman Breast Plate.jpg', "The high priest's breastpiece with its twelve stones (Holman Bible, 1890)"],
    ['Holman The High Priest in Full Dress.jpg', 'The high priest in full dress (Holman Bible, 1890)'],
  ],
  trumpet: [['Shofar-16-Zachi-Evenor.jpg', "A shofar (ram's horn trumpet)"]],
  house: [
    [
      'Israelite house mockup, Iron Age, 1200-586 BC - Harvard Semitic Museum - Cambridge, MA - DSC06022.jpg',
      'Model of an Israelite house, 1200–586 BC (Harvard Semitic Museum)',
    ],
    ['4 room house (archiology).jpg', 'Plan of a "four-room" Israelite house'],
  ],
  lamp: [
    ['Oil Lamps, Levant, -9-10 Hellenistic, -11-12 Herodian (10450515293).jpg', 'Clay oil lamps from the Holy Land, including lamps of Jesus’ time'],
  ],
  millstone: [['Lower mill-stone at Capernaum (5830976474).jpg', 'Lower millstone at Capernaum']],
  scroll: [['Great Isaiah Scroll Ch53.jpg', 'The Great Isaiah Scroll from Qumran (Dead Sea Scrolls), Isaiah 53', 'Photo: Ardon Bar Hama']],
  boat: [
    ['Ancient Boat of Sea of Galilee.jpg', 'Fishing boat from the Sea of Galilee, 1st century (found 1986)'],
    ['2,000 year-old Galilee Boat (25590631200).jpg', 'The 2,000-year-old Galilee boat'],
  ],
  denarius: [['Silver Denarius of Tiberius, Lugdunum (MANTIS).jpg', 'Silver denarius of Tiberius, emperor in Jesus’ time ("tribute penny")']],
  shekel: [['Huseifa hoard - Tyrian shekel (1).JPG', 'Silver shekel of Tyre, the coin used for the temple tax']],
  chariot: [
    ['Chariot of Tutankhamun.jpg', "Tutankhamun's chariot, Egypt, 14th century BC"],
    ['Tutankhamun tomb photographs 2 044.jpg', "Chariots in Tutankhamun's tomb as found in 1922"],
  ],
  armor: [['Lachish Relief, British Museum.jpg', 'Assyrian soldiers attacking Lachish, 701 BC (relief from Nineveh)']],
  sling: [['Lachish Relief, British Museum.jpg', 'Assyrian slingers and archers at Lachish, 701 BC']],
  shield: [['Lachish Relief, British Museum.jpg', 'Shields, spears and bows at the siege of Lachish, 701 BC']],
  sword: [['Albion Pedite Roman Gladius 2 (6093710695) (II).jpg', 'Modern copy of a Roman short sword (gladius)']],
  gate: [
    ['Tel Dan Canaanite Gate.JPG', 'Mud-brick city gate at Dan, about 1750 BC'],
    ['Tel-dan-israelite-gate-a.JPG', 'Israelite city gate at Dan'],
  ],
};

const UA = { 'User-Agent': 'BibleAppObjectsPrototype/0.1 (open-source study app; image licence lookup)' };
const FREE = /^(public domain|pd\b|cc0|cc by(-sa)? \d|cc by(-sa)?$)/i;
const strip = (html = '') =>
  html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#039;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function lookup(titles) {
  const params = new URLSearchParams({
    action: 'query',
    titles: titles.map((t) => `File:${t}`).join('|'),
    prop: 'imageinfo',
    iiprop: 'url|extmetadata|size',
    iiurlwidth: '960',
    format: 'json',
    formatversion: '2',
  });
  for (const wait of [0, 10_000, 30_000, 60_000]) {
    await sleep(wait);
    const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: UA });
    if (res.status === 429) continue;
    if (!res.ok) throw new Error(`Commons: ${res.status}`);
    return (await res.json()).query;
  }
  throw new Error('Commons: rate limited');
}

const files = [...new Set(Object.values(PICTURES).flatMap((list) => list.map(([f]) => f)))];
const info = new Map();
for (let i = 0; i < files.length; i += 40) {
  const query = await lookup(files.slice(i, i + 40));
  const renamed = new Map((query.normalized ?? []).map((n) => [n.to, n.from]));
  for (const page of query.pages) {
    const ii = page.imageinfo?.[0];
    const asked = (renamed.get(page.title) ?? page.title).replace(/^File:/, '');
    if (!ii) {
      console.warn(`missing on Commons: ${asked}`);
      continue;
    }
    const m = ii.extmetadata ?? {};
    const license = strip(m.LicenseShortName?.value);
    if (!FREE.test(license)) {
      console.warn(`not a free licence (${license}): ${asked}`);
      continue;
    }
    info.set(asked, {
      src: ii.thumburl ?? ii.url,
      width: ii.thumbwidth ?? ii.width,
      height: ii.thumbheight ?? ii.height,
      page: ii.descriptionurl,
      author: strip(m.Artist?.value).slice(0, 120) || 'unknown',
      license,
      licenseUrl: m.LicenseUrl?.value,
    });
  }
}

const out = {};
for (const [id, list] of Object.entries(PICTURES)) {
  out[id] = list
    .filter(([f]) => info.has(f))
    .map(([f, caption, author]) => ({ caption, ...info.get(f), ...(author ? { author } : {}) }));
}
fs.writeFileSync(path.join(root, 'src/data/objects/images.json'), JSON.stringify(out, null, 1));
console.log(`${Object.values(out).flat().length} pictures for ${Object.keys(out).length} objects`);
