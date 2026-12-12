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

const AAMU = 'Procession of the Aamu, Tomb of Khnumhotep II (composite).jpg';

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
  harp: [
    ['Kinnor played before a king 1350-1150bc final.jpg', 'A lyre (kinnor) played before a king, carving from Canaan, 1350–1150 BC'],
    [AAMU, 'A traveller from Canaan playing a lyre, painted in an Egyptian tomb at Beni Hasan, about 1890 BC'],
  ],
  cymbal: [
    ['Bronze Cymbal LACMA M.80.198.21.jpg', 'Ancient bronze cymbal (Los Angeles County Museum of Art)'],
    ['Bronze finger cymbals (Boston MFA 96.670).jpg', 'Ancient bronze finger cymbals (Museum of Fine Arts, Boston)'],
  ],
  clothing: [
    [AAMU, 'Semitic travellers in patterned wool tunics, painted in an Egyptian tomb at Beni Hasan, about 1890 BC'],
    ['Black Obelisk- Israelite tribute bearers.jpg', 'Israelites in long robes bringing tribute to Assyria: the Black Obelisk, about 825 BC'],
  ],
  tunic: [[AAMU, 'Men and women from Canaan in knee- and ankle-length wool tunics: Beni Hasan tomb painting, about 1890 BC']],
  robe: [['Holman The High Priest in Full Dress.jpg', "The high priest's blue robe under the ephod (Holman Bible, 1890)"]],
  belt: [['Holman Kohen Gadol.jpg', 'The high priest with the embroidered sash at his waist (Holman Bible, 1890)']],
  sandal: [
    ['Votive statue of a foot wearing a Roman sandal, marble - Museo Egizio Turin S 17137 p09.jpg', 'Marble foot wearing a Roman sandal (Museo Egizio, Turin)'],
    [AAMU, 'Travellers from Canaan in sandals: Beni Hasan tomb painting, about 1890 BC'],
  ],
  turban: [['Holman Kohen Gadol.jpg', "The high priest's turban with its gold plate (Holman Bible, 1890)"]],
  crown: [
    [
      'Detail. A high-ranking neo-Assyrian official wearing a diadem (crown prince?). From the North-West of Ashurnasipal II at Nimrud, Iraq. 883-859 BCE. Museum of the Ancient Orient, Istanbul, Turkey.jpg',
      'An Assyrian prince wearing a diadem, palace relief from Nimrud, 883–859 BC',
    ],
  ],
  seal: [
    ['Shema Seal (Replica).jpg', 'Copy of the seal of "Shema, servant of Jeroboam", found at Megiddo, 8th century BC'],
    ['Lmlk-seal impression-h2d-gg22 2003-02-21.jpg', 'Jar-handle stamp "belonging to the king" (lmlk), Judah, about 700 BC'],
  ],
  housetop: [
    ['Northern views. Safad and the Mission compound. Flat roofs covered with drying wheat LOC matpc.15356.jpg', 'Flat roofs covered with drying wheat, Safed (Matson photo, early 1900s)'],
    ['Jerusalem (El-Kouds). Jerusalem from the north, showing flat-roofed houses LOC matpc.06733.jpg', 'Flat-roofed houses of Jerusalem (Matson photo, early 1900s)'],
  ],
  tent: [
    ['Bedouin Tent MET DT235914.jpg', 'A Bedouin tent of black goat hair: watercolour by John Singer Sargent (Metropolitan Museum)'],
    ["Bedouin life in Trans-Jordan. Guests in the sheik's tent LOC matpc.15659.jpg", "Guests in a sheikh's tent east of the Jordan (Matson photo, early 1900s)"],
  ],
  jar: [
    ['Jarre à manuscrit de la mer Morte (Louvre, AO 31164).jpg', 'Clay jar from Qumran, the kind that held the Dead Sea Scrolls (Louvre)'],
    ['View of Bethlehem from the south. Woman leaving well, water jar on head LOC matpc.22402.jpg', 'A woman carrying a water jar from the well, Bethlehem (Matson photo, early 1900s)'],
  ],
  well: [
    ['Drawing water by camel and cow power. Camel drawing water from deep well. Taken in the Shafelah country LOC matpc.15649.jpg', 'A camel drawing water from a deep well in the Shephelah (Matson photo, early 1900s)'],
    ['View of Bethlehem from the south. Woman leaving well, water jar on head LOC matpc.22402.jpg', 'Leaving the well at Bethlehem (Matson photo, early 1900s)'],
  ],
  'threshing-floor': [
    ['Threshing floor in Syria. LOC matpc.07222.jpg', 'Threshing grain on a threshing floor (Matson photo, early 1900s)'],
    ['Northern views. Threshing floor at Samaria LOC matpc.01071.jpg', 'Threshing floor at Samaria (Matson photo, early 1900s)'],
  ],
  winepress: [
    ['Ain Karim wine press LOC matpc.03408.jpg', 'Rock-cut winepress at Ein Karem (Matson photo, early 1900s)'],
    ["'Treading the wine press' in Greek convent cellars, Jerusalem LOC matpc.22417.jpg", 'Treading grapes in a winepress, Jerusalem (Matson photo, early 1900s)'],
  ],
  yoke: [['Peasant types. Plowing. (With yoke of cattle. Cows and oxen are both used) LOC matpc.05921.jpg', 'Plowing with a yoke of cattle (Matson photo, early 1900s)']],
  net: [
    ['Fishermen with nets, Sea of Galilee LOC matpc.10483.jpg', 'Fishermen with their nets on the Sea of Galilee (Matson photo, early 1900s)'],
    ['Galilee. Galilee Sea. Fishermen mending nets at early dawn LOC matpc.04569.jpg', 'Mending nets at dawn by the Sea of Galilee (Matson photo, early 1900s)'],
  ],
  cart: [['Various types, etc. Circassian ox-cart. LOC matpc.05647.jpg', 'An ox-cart with solid wooden wheels (Matson photo, early 1900s)']],
  talent: [['Assyrian Lion weight.png', 'Assyrian bronze lion weight: silver was weighed against weights like this in minas and talents']],
  spear: [['Assyrian Helmeted Spearmen Relief from Reign of Tiglath-Pileser III Istanbul Archaeology Museums.jpg', 'Assyrian spearmen with helmets and shields, time of Tiglath-Pileser III (8th century BC)']],
  bow: [['Assyrian archers attacking a city. From Khorsabad, Iraq. The Iraq Museum.jpg', 'Assyrian archers attacking a city, relief from Khorsabad, about 710 BC']],
  helmet: [
    ['Neo-Assyrian Iron Helmet, Nimrud, 800-700 BC.jpg', 'Iron helmet from Nimrud, Assyria, 800–700 BC'],
    ['Assyrian Helmeted Spearmen Relief from Reign of Tiglath-Pileser III Istanbul Archaeology Museums.jpg', 'Pointed Assyrian helmets, 8th century BC'],
  ],
  tower: [
    ['David Roberts - Citadel of Jerusalem, without the Walls, Tower of David - 1927.96 - Cleveland Museum of Art.tif', 'The citadel of Jerusalem ("Tower of David"), drawn by David Roberts, 1839'],
    ['Jerusalem-Tower-of-David-0568.jpg', 'The citadel of Jerusalem today; its lowest stones go back to Herod\'s towers'],
  ],
  wall: [
    ["Hezekiah's Broad Wall (3622125215).jpg", 'The "Broad Wall" of Jerusalem, built about 700 BC (Nehemiah 3:8)'],
    [
      'Assyrian siege-engine attacking the city wall of Lachish, part of the ascending assaulting wave. Detail of a wall relief dating back to the reign of Sennacherib, 700-692 BCE. From Nineveh, Iraq, currently housed in the British Museum.jpg',
      'An Assyrian siege engine attacking the wall of Lachish, 701 BC',
    ],
  ],
  'mercy-seat': [['Holman The Mercy Seat.jpg', 'The mercy seat with its two cherubim on the ark (Holman Bible, 1890)']],
  'urim-thummim': [
    [
      '“REPRESENTATION OF THE BREAST PLATE” 1851 book illustration- Precious stones - being an account of the stones mentioned in the Sacred Scriptures (IA PreciousStonesBeingAnAccountOfTheStonesMentionedInTheSacred) (page 69 crop).jpg',
      'The high priest’s breastpiece, which held the Urim and Thummim (book illustration, 1851)',
    ],
  ],
  censer: [['Bronze batillum (incense shovel) MET DP20384.jpg', 'Roman bronze incense shovel (Metropolitan Museum)']],
  timbrel: [['Ancient Egypt Flutes & Tambourines (28305058022).jpg', 'Ancient Egyptian flutes and tambourines']],
  pipe: [
    ['Greek - Papposilenos Playing the Double Flute - Walters 541076.jpg', 'Playing the double flute (aulos): Greek figure (Walters Art Museum)'],
    ['Ancient Egypt Flutes & Tambourines (28305058022).jpg', 'Ancient Egyptian flutes and tambourines'],
  ],
  phylactery: [['Tefillin worn by a man at the Western Wall in Jerusalem.jpg', 'Phylacteries (tefillin) worn at the Western Wall, Jerusalem']],
  cross: [['Gustave Doré - Crucifixion of Jesus.jpg', 'The crucifixion, engraving after Gustave Doré']],
  manger: [['Sano di Pietro - The Nativity - WGA20764.jpg', 'The nativity, by Sano di Pietro (15th century)']],
  tablets: [['Rembrandt - Moses with the Ten Commandments - Google Art Project.jpg', 'Moses with the tablets of the law, by Rembrandt (1659)']],
  throne: [['Tutankhamun throne.jpg', "Tutankhamun's golden throne, Egypt, 14th century BC"]],
  mantle: [['095.Elijah Ascends to Heaven in a Chariot of Fire.jpg', 'Elijah taken up, his mantle falling to Elisha (Gustave Doré)']],
  sackcloth: [['Tissot Drawing 408 Jonah Jonah 2 10 for Brunoff 395 Jonas.jpg', 'Jonah, whose preaching moved Nineveh to put on sackcloth (James Tissot)']],
  cup: [
    ['Roman - Glass Cup with Wreaths - Walters 4755 - Side A.jpg', 'Roman glass cup (Walters Art Museum)'],
    ['Leonardo da Vinci (1452-1519) - The Last Supper (1495-1498).jpg', 'The Last Supper, by Leonardo da Vinci'],
  ],
  alabaster: [['Alabastron MET 10.130.2631 EGDP018987.jpg', 'An alabaster perfume jar (alabastron), Egypt (Metropolitan Museum)']],
  wineskin: [['Bethlehem woman carrying water in a goatskin LOC matpc.18975.jpg', 'Carrying water in a goatskin, Bethlehem (Matson photo, early 1900s)']],
  bed: [
    [
      'Brooklyn Museum - The Palsied Man Let Down through the Roof (Le paralytique descendu du toit) - James Tissot - overall.jpg',
      'The paralysed man let down through the roof on his mat (James Tissot)',
    ],
  ],
  oven: [['Villageoven.JPG', 'A village bread oven in Palestine (American Colony photo)']],
  table: [['Leonardo da Vinci (1452-1519) - The Last Supper (1495-1498).jpg', 'The Last Supper, by Leonardo da Vinci']],
  key: [['Key, bronze - Museo Egizio (Turin) S 3438 p01.jpg', 'Ancient bronze key (Museo Egizio, Turin)']],
  torch: [['055.The Midianites Are Routed.jpg', "Gideon's men with torches and jars rout the Midianites (Gustave Doré)"]],
  tomb: [
    ['A reconstructed tomb with rolling stone at Nazareth Village (5803250852).jpg', 'A rock tomb with a rolling stone, Nazareth Village'],
    ['Jerusalem Garden Tomb (43300924231).jpg', 'The Garden Tomb, Jerusalem'],
  ],
  sickle: [['Bronze Age sickle (FindID 1011719-1117635).jpg', 'Bronze Age sickle (North Lincolnshire Museum)']],
  balance: [['BD Hunefer cropped 1.jpg', 'Weighing on a balance, Egyptian Book of the Dead of Hunefer (about 1300 BC)']],
  brick: [['Brickmakers, Tomb of Rekhmire MET DT10882.jpg', 'Brickmakers in Egypt: painting from the tomb of Rekhmire, copied by Nina de Garis Davies']],
  anchor: [['PikiWiki Israel 14180 Roman anchor in Ashkelon.JPG', 'Roman anchor found at Ashkelon']],
  drachma: [['Athens - 500-400 BC - silver drachm - head of Athena - owl - Athens Agora Museum.jpg', 'Silver drachma of Athens, 500–400 BC']],
  mite: [
    ['Monnaie - Prutah, bronze, Jérusalem, Judée, Alexandre Jannée - btv1b8480194p (1 of 2).jpg', 'Small bronze coin of Alexander Jannaeus, Judea: the kind of coin the widow gave'],
  ],
};

/** Cleaner credit lines for files whose Commons author field is messy. */
const AUTHORS = {
  [AAMU]: 'A. D. Riddle (composite photograph)',
  'Bronze Cymbal LACMA M.80.198.21.jpg': 'Los Angeles County Museum of Art',
  'Assyrian Lion weight.png': 'British Museum drawing, 19th century',
  'Monnaie - Prutah, bronze, Jérusalem, Judée, Alexandre Jannée - btv1b8480194p (1 of 2).jpg': 'Bibliothèque nationale de France',
  'Bronze batillum (incense shovel) MET DP20384.jpg': 'Metropolitan Museum of Art',
  'Alabastron MET 10.130.2631 EGDP018987.jpg': 'Metropolitan Museum of Art',
  'Key, bronze - Museo Egizio (Turin) S 3438 p01.jpg': 'Museo Egizio, Turin',
  'Roman - Glass Cup with Wreaths - Walters 4755 - Side A.jpg': 'Walters Art Museum',
  'BD Hunefer cropped 1.jpg': 'Papyrus of Hunefer, British Museum',
  'Greek - Papposilenos Playing the Double Flute - Walters 541076.jpg': 'Walters Art Museum',
  'Holman Molten Sea.jpg': 'illustrators of the 1890 Holman Bible',
  'Votive statue of a foot wearing a Roman sandal, marble - Museo Egizio Turin S 17137 p09.jpg': 'Museo Egizio, Turin',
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
      author: strip(m.Artist?.value).replace(/^Matson Collection$/, 'Matson Collection, Library of Congress').slice(0, 120) || 'unknown',
      license,
      licenseUrl: m.LicenseUrl?.value,
    });
  }
}

const out = {};
for (const [id, list] of Object.entries(PICTURES)) {
  out[id] = list
    .filter(([f]) => info.has(f))
    .map(([f, caption, author]) => ({ caption, ...info.get(f), ...((author ?? AUTHORS[f]) ? { author: author ?? AUTHORS[f] } : {}) }));
}
fs.writeFileSync(path.join(root, 'src/data/objects/images.json'), JSON.stringify(out, null, 1));
console.log(`${Object.values(out).flat().length} pictures for ${Object.keys(out).length} objects`);
