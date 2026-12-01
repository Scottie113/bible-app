/**
 * History and evidence outside the Bible, for the Atlas.
 *   history:  events recorded by ancient historians and records (kings, battles, decrees)
 *   evidence: inscriptions and finds that name people, places and events in the Bible
 *
 * Dates are real-world (astronomical) years from those outside records, so they stay
 * the same whichever Bible chronology is chosen. Each entry links to the verses it
 * relates to, so it appears with them on the timeline and in searches.
 * Summaries are written for this app; each entry names its ancient source and, for
 * objects, where it is kept today.
 */
import { parseRef, toVerseId } from '@/bible/verse-id';
import { getLocale, type Locale } from '@/i18n';

import TRANSLATIONS from './history-i18n.json';

export type HistoryKind = 'history' | 'evidence';

export type HistoryEntry = {
  id: string;
  kind: HistoryKind;
  title: string;
  /** Real-world years (astronomical: 0 = 1 BC). */
  start: number;
  end: number;
  /** "c." when the date is approximate. */
  approx?: boolean;
  place: string;
  lat: number;
  lon: number;
  summary: string;
  /** Ancient source(s) for the event, or what the object is. */
  source: string;
  /** Where the object is today (evidence). */
  keptAt?: string;
  /** When and by whom it was found (evidence). */
  found?: string;
  /** English Wikipedia article. */
  wikipedia: string;
  /** Bible passages it relates to, e.g. "Ezra 1:1-4". */
  refs: string[];
  /** The refs as verse ids (filled in below). */
  verses: number[];
};

const bc = (n: number) => 1 - n;
const ad = (n: number) => n;

type Raw = Omit<HistoryEntry, 'verses' | 'end'> & { end?: number };

const RAW: Raw[] = [
  // --- Before the kings ---
  {
    id: 'amarna-letters', kind: 'evidence', title: 'Amarna letters', start: bc(1360), end: bc(1332), approx: true,
    place: 'Amarna, Egypt', lat: 27.645, lon: 30.897,
    summary:
      'Clay-tablet letters from rulers of Canaan to Pharaoh. Six come from Abdi-Heba, king of Jerusalem (Urusalim), showing the city existed as a royal seat long before David, and several complain of raiding "Habiru".',
    source: 'Diplomatic letters in Akkadian cuneiform', keptAt: 'Mostly the Vorderasiatisches Museum (Berlin), British Museum and Egyptian Museum (Cairo)',
    found: 'Found at Amarna from 1887', wikipedia: "Amarna letters", refs: ['Josh 10:1', 'Judg 1:8'],
  },
  {
    id: 'merneptah-stele', kind: 'evidence', title: 'Merneptah Stele', start: bc(1208), end: bc(1208), approx: true,
    place: 'Thebes, Egypt', lat: 25.72, lon: 32.61,
    summary:
      'A victory inscription of Pharaoh Merneptah. Among the peoples of Canaan it lists "Israel", written with the sign for a people rather than a land: the earliest mention of Israel outside the Bible.',
    source: 'Egyptian hieroglyphic victory hymn', keptAt: 'Egyptian Museum, Cairo', found: 'Found at Thebes by Flinders Petrie, 1896',
    wikipedia: "Merneptah Stele", refs: [],
  },
  // --- Kings of Israel and Judah ---
  {
    id: 'shishak-relief', kind: 'evidence', title: 'Shishak’s campaign relief at Karnak', start: bc(925), end: bc(925), approx: true,
    place: 'Karnak, Thebes, Egypt', lat: 25.7188, lon: 32.6573,
    summary:
      'Pharaoh Sheshonq I (Shishak) carved a list of the towns he took in Canaan on the Bubastite Portal of the Karnak temple. The Bible records his invasion in the fifth year of Rehoboam.',
    source: 'Egyptian temple relief and town list', keptAt: 'In place at the Karnak temple', wikipedia: "Bubastite Portal",
    refs: ['1 Kgs 14:25-26', '2 Chr 12:2-9'],
  },
  {
    id: 'qarqar', kind: 'history', title: 'Battle of Qarqar: “Ahab the Israelite”', start: bc(853), end: bc(853),
    place: 'Qarqar, on the Orontes', lat: 35.73, lon: 36.32,
    summary:
      'Shalmaneser III of Assyria fought a coalition of kings at Qarqar. His Kurkh Monolith lists "Ahab the Israelite" with 2,000 chariots, one of the largest forces there.',
    source: 'Kurkh Monolith of Shalmaneser III', keptAt: 'British Museum', found: 'Found at Kurkh (Üçtepe) by J. E. Taylor, 1861',
    wikipedia: "Kurkh Monoliths", refs: ['1 Kgs 16:29-30', '1 Kgs 22:1'],
  },
  {
    id: 'mesha-stele', kind: 'evidence', title: 'Mesha Stele (Moabite Stone)', start: bc(840), end: bc(840), approx: true,
    place: 'Dibon, Moab', lat: 31.501, lon: 35.776,
    summary:
      'King Mesha of Moab tells how "Omri, king of Israel" and his son oppressed Moab until Mesha rebelled. It names the God of Israel (YHWH) and probably the "House of David".',
    source: 'Moabite royal inscription', keptAt: 'Louvre, Paris', found: 'Found at Dhiban, 1868', wikipedia: "Mesha Stele",
    refs: ['2 Kgs 3:4-5', '1 Kgs 16:23-28'],
  },
  {
    id: 'tel-dan-stele', kind: 'evidence', title: 'Tel Dan Stele: “House of David”', start: bc(840), end: bc(840), approx: true,
    place: 'Dan', lat: 33.248, lon: 35.652,
    summary:
      'An Aramean king, probably Hazael, boasts of killing a king of Israel and a king of the "House of David". The first undisputed mention of David outside the Bible.',
    source: 'Aramaic royal inscription', keptAt: 'Israel Museum, Jerusalem', found: 'Found at Tel Dan, 1993–1994',
    wikipedia: "Tel Dan stele", refs: ['2 Kgs 8:28-29', '2 Kgs 9:14-16'],
  },
  {
    id: 'black-obelisk', kind: 'evidence', title: 'Black Obelisk: Jehu pays tribute', start: bc(841), end: bc(841),
    place: 'Nimrud (Calah), Assyria', lat: 36.098, lon: 43.329,
    summary:
      'Shalmaneser III’s obelisk shows "Jehu, son of Omri" bowing before him with tribute: the only known picture of a king of Israel or Judah.',
    source: 'Assyrian royal monument', keptAt: 'British Museum', found: 'Found at Nimrud by Austen Henry Layard, 1846',
    wikipedia: "Black Obelisk of Shalmaneser III", refs: ['2 Kgs 9:1-13', '2 Kgs 10:28-36'],
  },
  {
    id: 'fall-of-samaria', kind: 'history', title: 'Assyria takes Samaria', start: bc(722), end: bc(720),
    place: 'Samaria', lat: 32.276, lon: 35.197,
    summary:
      'Shalmaneser V besieged Samaria, and Sargon II claimed its capture and the deportation of about 27,290 people. The northern kingdom of Israel ended.',
    source: 'Babylonian Chronicle; inscriptions of Sargon II', wikipedia: "Samaria", refs: ['2 Kgs 17:3-6', '2 Kgs 18:9-11'],
  },
  {
    id: 'siloam-tunnel', kind: 'evidence', title: 'Hezekiah’s Tunnel and the Siloam Inscription', start: bc(701), end: bc(701), approx: true,
    place: 'Jerusalem', lat: 31.7725, lon: 35.2365,
    summary:
      'A 533-metre tunnel cut through rock to bring the Gihon spring inside Jerusalem’s walls before the Assyrian siege. An inscription inside describes the two crews of diggers meeting.',
    source: 'Hebrew inscription in the tunnel', keptAt: 'Inscription: Istanbul Archaeology Museums; the tunnel can still be walked',
    found: 'Inscription found 1880', wikipedia: "Siloam inscription", refs: ['2 Kgs 20:20', '2 Chr 32:2-4', '2 Chr 32:30'],
  },
  {
    id: 'sennacherib-prism', kind: 'evidence', title: 'Sennacherib’s Prism: Hezekiah “like a bird in a cage”', start: bc(701), end: bc(701),
    place: 'Nineveh, Assyria', lat: 36.359, lon: 43.153,
    summary:
      'Sennacherib’s annals list 46 walled towns of Judah he took and say he shut up "Hezekiah the Judean" in Jerusalem "like a bird in a cage", but do not claim to have captured the city.',
    source: 'Annals of Sennacherib (Taylor Prism)', keptAt: 'British Museum (other copies in Chicago and Jerusalem)',
    found: 'Bought at Nineveh by Col. Robert Taylor, 1830', wikipedia: "Sennacherib's Annals",
    refs: ['2 Kgs 18:13-16', '2 Kgs 19:32-36', 'Isa 36:1'],
  },
  {
    id: 'lachish-reliefs', kind: 'evidence', title: 'Lachish reliefs', start: bc(701), end: bc(701),
    place: 'Lachish', lat: 31.565, lon: 34.849,
    summary:
      'Carved wall panels from Sennacherib’s palace show the siege and capture of Lachish, the city from which he sent his officials to Jerusalem.',
    source: 'Assyrian palace reliefs', keptAt: 'British Museum', found: 'Found at Nineveh by Austen Henry Layard, 1845–1847',
    wikipedia: "Lachish reliefs", refs: ['2 Kgs 18:14', '2 Kgs 18:17', '2 Chr 32:9'],
  },
  {
    id: 'hezekiah-bulla', kind: 'evidence', title: 'Seal impression of King Hezekiah', start: bc(715), end: bc(687), approx: true,
    place: 'Jerusalem (Ophel)', lat: 31.7745, lon: 35.2365,
    summary: 'A clay seal impression reading "Belonging to Hezekiah, son of Ahaz, king of Judah", from a royal building near the Temple Mount.',
    source: 'Royal seal impression (bulla)', found: 'Found in the Ophel excavations of Eilat Mazar, 2009 (announced 2015)',
    wikipedia: "Hezekiah", refs: ['2 Kgs 18:1'],
  },
  {
    id: 'carchemish', kind: 'history', title: 'Battle of Carchemish', start: bc(605), end: bc(605),
    place: 'Carchemish', lat: 36.83, lon: 38.015,
    summary:
      'Crown prince Nebuchadnezzar of Babylon defeated Pharaoh Neco of Egypt, making Babylon master of Syria and Judah. Jeremiah dates a prophecy to this battle.',
    source: 'Babylonian Chronicle', wikipedia: "Battle of Carchemish", refs: ['Jer 46:2', '2 Chr 35:20', 'Dan 1:1'],
  },
  {
    id: 'ketef-hinnom', kind: 'evidence', title: 'Ketef Hinnom silver scrolls', start: bc(600), end: bc(600), approx: true,
    place: 'Jerusalem (Hinnom Valley)', lat: 31.768, lon: 35.2275,
    summary: 'Two tiny rolled silver amulets inscribed with the priestly blessing, "The LORD bless you and keep you": the oldest known text of a Bible passage.',
    source: 'Hebrew inscriptions on silver amulets', keptAt: 'Israel Museum, Jerusalem', found: 'Found by Gabriel Barkay, 1979',
    wikipedia: "Ketef Hinnom scrolls", refs: ['Num 6:24-26'],
  },
  {
    id: 'chronicle-597', kind: 'evidence', title: 'Babylonian Chronicle: Jerusalem taken, 597 BC', start: bc(597), end: bc(597),
    place: 'Babylon', lat: 32.5364, lon: 44.4209,
    summary:
      'The chronicle records that Nebuchadnezzar captured "the city of Judah" on the second of Adar (16 March 597 BC), seized its king and appointed a king of his own choice.',
    source: 'Babylonian Chronicle (ABC 5)', keptAt: 'British Museum', wikipedia: "Babylonian Chronicles",
    refs: ['2 Kgs 24:10-17'],
  },
  {
    id: 'lachish-letters', kind: 'evidence', title: 'Lachish Letters', start: bc(588), end: bc(587), approx: true,
    place: 'Lachish', lat: 31.565, lon: 34.849,
    summary:
      'Letters written on pottery by an officer near Lachish during the Babylonian invasion. One says they can no longer see the signals of Azekah: Jeremiah names Lachish and Azekah as the last cities left.',
    source: 'Hebrew letters on pottery (ostraca)', keptAt: 'British Museum and Israel Museum', found: 'Found at Lachish, 1935',
    wikipedia: "Lachish letters", refs: ['Jer 34:6-7'],
  },
  {
    id: 'jehoiachin-tablets', kind: 'evidence', title: 'Jehoiachin’s ration tablets', start: bc(592), end: bc(592), approx: true,
    place: 'Babylon', lat: 32.5364, lon: 44.4209,
    summary: 'Palace records in Babylon list oil rations for "Ya’ukin, king of the land of Judah" and his sons: the exiled king Jehoiachin.',
    source: 'Babylonian administrative tablets', keptAt: 'Vorderasiatisches Museum, Berlin', found: 'Found in Babylon, 1899–1917',
    wikipedia: "Jehoiachin's Rations Tablets", refs: ['2 Kgs 25:27-30', 'Jer 52:31-34'],
  },
  // --- Persian period ---
  {
    id: 'nabonidus-cylinder', kind: 'evidence', title: 'Nabonidus Cylinder: Belshazzar named', start: bc(545), end: bc(540), approx: true,
    place: 'Ur', lat: 30.9626, lon: 46.1031,
    summary:
      'King Nabonidus prays for "Belshazzar, my firstborn son". It explains how Belshazzar could rule Babylon while his father was away, and why he could only offer Daniel third place in the kingdom.',
    source: 'Babylonian building inscription', keptAt: 'British Museum', found: 'Found at Ur by J. E. Taylor, 1854',
    wikipedia: "Belshazzar", refs: ['Dan 5:1', 'Dan 5:16', 'Dan 5:29'],
  },
  {
    id: 'fall-of-babylon', kind: 'history', title: 'Cyrus takes Babylon', start: bc(539), end: bc(539),
    place: 'Babylon', lat: 32.5364, lon: 44.4209,
    summary:
      'Cyrus the Great’s army entered Babylon in October 539 BC. The Nabonidus Chronicle says it was taken without a battle; Herodotus tells how the Persians entered along the river while the city celebrated a festival.',
    source: 'Nabonidus Chronicle; Herodotus, Histories 1.188–191', wikipedia: "Fall of Babylon",
    refs: ['Dan 5:30-31', 'Isa 45:1', 'Jer 51:30-32'],
  },
  {
    id: 'cyrus-cylinder', kind: 'evidence', title: 'Cyrus Cylinder', start: bc(539), end: bc(538), approx: true,
    place: 'Babylon', lat: 32.5364, lon: 44.4209,
    summary:
      'Cyrus’s own account of taking Babylon. He says he returned displaced peoples to their homelands and restored their sanctuaries: the policy behind his decree letting the Jews go home to rebuild the Temple.',
    source: 'Babylonian cuneiform inscription of Cyrus', keptAt: 'British Museum', found: 'Found at Babylon by Hormuzd Rassam, 1879',
    wikipedia: "Cyrus Cylinder", refs: ['Ezra 1:1-4', '2 Chr 36:22-23', 'Isa 44:28'],
  },
  {
    id: 'pelusium', kind: 'history', title: 'Cambyses conquers Egypt', start: bc(525), end: bc(525),
    place: 'Pelusium, Egypt', lat: 31.0418, lon: 32.545,
    summary: 'Cyrus’s son Cambyses II defeated Pharaoh Psamtik III at Pelusium and added Egypt to the Persian Empire.',
    source: 'Herodotus, Histories 3.1–16', wikipedia: "Battle of Pelusium", refs: [],
  },
  {
    id: 'behistun', kind: 'evidence', title: 'Behistun Inscription of Darius', start: bc(520), end: bc(520), approx: true,
    place: 'Behistun, Persia', lat: 34.3906, lon: 47.4363,
    summary:
      'Darius I carved the story of how he became king in 522 BC on a cliff, in three languages. Haggai and Zechariah date their messages, and the Temple’s rebuilding, by the years of this Darius.',
    source: 'Royal inscription in Old Persian, Elamite and Babylonian', keptAt: 'In place on Mount Behistun, Iran',
    wikipedia: "Behistun inscription", refs: ['Ezra 4:24', 'Hag 1:1', 'Zech 1:1'],
  },
  {
    id: 'tattenai', kind: 'evidence', title: 'Tattenai, governor “Beyond the River”', start: bc(502), end: bc(502),
    place: 'Babylon', lat: 32.5364, lon: 44.4209,
    summary:
      'A Babylonian business tablet dated to Darius’s 20th year names Tattannu, governor of "Across-the-River": the Tattenai who questioned the Jews about rebuilding the Temple.',
    source: 'Babylonian contract tablet', wikipedia: "Tattenai", refs: ['Ezra 5:3', 'Ezra 6:6-13'],
  },
  {
    id: 'marathon', kind: 'history', title: 'Battle of Marathon', start: bc(490), end: bc(490),
    place: 'Marathon, Greece', lat: 38.1182, lon: 23.9787,
    summary:
      'Darius I sent an army to punish Athens; the Athenians and Plataeans defeated it at Marathon. This is the same Darius whose decree had the Temple in Jerusalem finished in 515 BC.',
    source: 'Herodotus, Histories 6.102–117', wikipedia: "Battle of Marathon", refs: ['Ezra 6:1-15'],
  },
  {
    id: 'xerxes-king', kind: 'history', title: 'Xerxes I (Ahasuerus) becomes king', start: bc(486), end: bc(465),
    place: 'Susa, Persia', lat: 32.1894, lon: 48.2578,
    summary:
      'Xerxes ruled the Persian Empire "from India to Cush" (Esther 1:1) from Susa and Persepolis. Ahasuerus is the Hebrew form of his Persian name, Khshayarsha; Greek historians describe the same vast empire.',
    source: 'Herodotus, Histories 7; Persepolis and Susa inscriptions', wikipedia: "Xerxes I", refs: ['Esth 1:1-3', 'Ezra 4:6'],
  },
  {
    id: 'susa-palace', kind: 'evidence', title: 'The Persian palace at Susa', start: bc(486), end: bc(465),
    place: 'Susa, Persia', lat: 32.1894, lon: 48.2578,
    summary:
      'Excavations uncovered the palace of Darius and Xerxes at Susa: its great columned hall, courts and gates match the setting of Esther and Nehemiah, who served there.',
    source: 'Archaeological site', keptAt: 'Finds in the Louvre, Paris; site in Iran', found: 'Excavated by Marcel Dieulafoy, 1884–1886, and later French missions',
    wikipedia: "Palace of Darius in Susa", refs: ['Esth 1:5-6', 'Neh 1:1', 'Dan 8:2'],
  },
  {
    id: 'thermopylae-salamis', kind: 'history', title: 'Xerxes invades Greece: Thermopylae and Salamis', start: bc(480), end: bc(480),
    place: 'Salamis, Greece', lat: 37.95, lon: 23.57,
    summary:
      'Herodotus describes a great council of nobles where Xerxes planned the invasion, around his third year, the year of the banquet in Esther 1. After his defeat he went home to Persia, and in his seventh year (479 BC) Esther was brought to him.',
    source: 'Herodotus, Histories 7.8–8.97', wikipedia: "Battle of Salamis", refs: ['Esth 1:3', 'Esth 2:16'],
  },
  {
    id: 'plataea', kind: 'history', title: 'Battle of Plataea', start: bc(479), end: bc(479),
    place: 'Plataea, Greece', lat: 38.217, lon: 23.27,
    summary: 'The Greeks defeated the Persian army Xerxes had left behind, ending his invasion of Greece.',
    source: 'Herodotus, Histories 9', wikipedia: "Battle of Plataea", refs: ['Esth 2:16'],
  },
  {
    id: 'artaxerxes', kind: 'history', title: 'Artaxerxes I sends Ezra and Nehemiah', start: bc(465), end: bc(424),
    place: 'Susa, Persia', lat: 32.1894, lon: 48.2578,
    summary:
      'Artaxerxes I sent Ezra to Jerusalem in his 7th year (458 BC) and his cupbearer Nehemiah in his 20th year (445 BC) to rebuild the city walls.',
    source: 'Thucydides 1.137; Persian records', wikipedia: "Artaxerxes I", refs: ['Ezra 7:1-8', 'Neh 2:1-8'],
  },
  {
    id: 'geshem-bowl', kind: 'evidence', title: 'Geshem the Arab', start: bc(400), end: bc(400), approx: true,
    place: 'Tell el-Maskhuta, Egypt', lat: 30.55, lon: 32.1,
    summary: 'A silver bowl dedicated by "Qaynu, son of Geshem, king of Qedar" shows that Geshem, one of Nehemiah’s opponents, was a powerful Arab king.',
    source: 'Aramaic inscription on a silver bowl', keptAt: 'Brooklyn Museum, New York', wikipedia: "Geshem the Arabian",
    refs: ['Neh 2:19', 'Neh 6:1-6'],
  },
  {
    id: 'elephantine', kind: 'evidence', title: 'Elephantine Papyri: the sons of Sanballat', start: bc(407), end: bc(407),
    place: 'Elephantine, Egypt', lat: 24.0854, lon: 32.8869,
    summary:
      'Jews living at Elephantine wrote to Bagohi, governor of Judah, mentioning "Johanan the high priest" and the sons of "Sanballat, governor of Samaria": people named in Nehemiah.',
    source: 'Aramaic letters on papyrus', keptAt: 'Ägyptisches Museum, Berlin; Brooklyn Museum', found: 'Found on Elephantine Island, early 1900s',
    wikipedia: "Elephantine papyri and ostraca", refs: ['Neh 2:10', 'Neh 12:22'],
  },
  {
    id: 'yehud-coins', kind: 'evidence', title: '“Yehud” coins', start: bc(400), end: bc(333), approx: true,
    place: 'Jerusalem', lat: 31.7767, lon: 35.2345,
    summary: 'Small silver coins stamped "YHD" (Yehud), the Persian name of the province of Judah used in Ezra.',
    source: 'Coins of the province of Judah', keptAt: 'Israel Museum and other collections', wikipedia: "Yehud coinage",
    refs: ['Ezra 5:8', 'Neh 1:3'],
  },
  // --- Greek period ---
  {
    id: 'issus', kind: 'history', title: 'Alexander defeats Persia at Issus', start: bc(333), end: bc(333),
    place: 'Issus', lat: 36.84, lon: 36.2,
    summary:
      'Alexander the Great defeated Darius III at Issus and went on to take Tyre and Egypt. Daniel saw Greece as a goat that struck down the two-horned ram of Media and Persia.',
    source: 'Arrian, Anabasis 2.6–11', wikipedia: "Battle of Issus", refs: ['Dan 8:5-8', 'Dan 8:20-21'],
  },
  {
    id: 'tyre-332', kind: 'history', title: 'Alexander’s siege of Tyre', start: bc(332), end: bc(332),
    place: 'Tyre', lat: 33.271, lon: 35.196,
    summary: 'Alexander built a causeway to the island city of Tyre and took it after seven months, ending its long power.',
    source: 'Arrian, Anabasis 2.15–24', wikipedia: "Siege of Tyre (332 BC)", refs: ['Zech 9:3-4', 'Ezek 26:3-5'],
  },
  {
    id: 'gaugamela', kind: 'history', title: 'Battle of Gaugamela: the Persian Empire falls', start: bc(331), end: bc(331),
    place: 'Gaugamela', lat: 36.57, lon: 43.44,
    summary: 'Alexander’s final victory over Darius III. The Persian Empire that had sent the Jews home passed to the Greeks.',
    source: 'Arrian, Anabasis 3.8–15', wikipedia: "Battle of Gaugamela", refs: ['Dan 8:7', 'Dan 11:2-4'],
  },
  {
    id: 'septuagint', kind: 'history', title: 'The Septuagint: the Bible in Greek', start: bc(250), end: bc(250), approx: true,
    place: 'Alexandria, Egypt', lat: 31.2001, lon: 29.9187,
    summary: 'Jewish scholars in Alexandria translated the books of Moses into Greek, followed by the rest of the Scriptures. The New Testament writers often quote it.',
    source: 'Letter of Aristeas; Philo; Josephus', wikipedia: "Septuagint", refs: ['Heb 10:5-7'],
  },
  {
    id: 'antiochus', kind: 'history', title: 'Antiochus IV defiles the Temple', start: bc(167), end: bc(167),
    place: 'Jerusalem', lat: 31.7781, lon: 35.2354,
    summary:
      'The Seleucid king Antiochus IV Epiphanes set up a pagan altar in the Temple and banned Jewish worship, as Daniel foretold of "the abomination that makes desolate".',
    source: '1 Maccabees 1; Josephus, Antiquities 12.5', wikipedia: "Antiochus IV Epiphanes", refs: ['Dan 11:31', 'Dan 8:9-12'],
  },
  {
    id: 'hanukkah', kind: 'history', title: 'The Temple rededicated (Hanukkah)', start: bc(164), end: bc(164),
    place: 'Jerusalem', lat: 31.7781, lon: 35.2354,
    summary: 'Judas Maccabeus retook Jerusalem and cleansed the Temple. Jesus was in the Temple at this "Feast of Dedication".',
    source: '1 Maccabees 4; Josephus, Antiquities 12.7', wikipedia: "Hanukkah", refs: ['John 10:22-23'],
  },
  {
    id: 'isaiah-scroll', kind: 'evidence', title: 'The Great Isaiah Scroll (Dead Sea Scrolls)', start: bc(125), end: bc(125), approx: true,
    place: 'Qumran', lat: 31.7414, lon: 35.4593,
    summary:
      'A complete scroll of Isaiah, about 1,000 years older than the previous oldest Hebrew copies, yet in close agreement with them, including Isaiah 53.',
    source: 'Hebrew manuscript', keptAt: 'Shrine of the Book, Israel Museum, Jerusalem', found: 'Found in Qumran Cave 1, 1947',
    wikipedia: "Isaiah Scroll", refs: ['Isa 53:1-12', 'Isa 40:3'],
  },
  {
    id: 'pompey', kind: 'history', title: 'Pompey takes Jerusalem', start: bc(63), end: bc(63),
    place: 'Jerusalem', lat: 31.7781, lon: 35.2354,
    summary: 'The Roman general Pompey captured Jerusalem and entered the Holy of Holies. Judea came under Rome.',
    source: 'Josephus, Antiquities 14.4', wikipedia: "Siege of Jerusalem (63 BC)", refs: [],
  },
  // --- Gospels and early church ---
  {
    id: 'augustus', kind: 'history', title: 'Caesar Augustus rules Rome', start: bc(27), end: ad(14),
    place: 'Rome', lat: 41.8925, lon: 12.4853,
    summary: 'Augustus, first Roman emperor, ordered the census that brought Joseph and Mary to Bethlehem.',
    source: 'Res Gestae Divi Augusti; Suetonius; Tacitus', wikipedia: "Augustus", refs: ['Luke 2:1-5'],
  },
  {
    id: 'herod-death', kind: 'history', title: 'Herod the Great dies', start: bc(4), end: bc(4), approx: true,
    place: 'Jericho', lat: 31.871, lon: 35.444,
    summary: 'Herod died at Jericho, shortly after a lunar eclipse, according to Josephus. Jesus was born before his death.',
    source: 'Josephus, Antiquities 17.6–8', wikipedia: "Herod the Great", refs: ['Matt 2:1', 'Matt 2:16-19'],
  },
  {
    id: 'herodium', kind: 'evidence', title: 'Herodium: Herod’s palace and tomb', start: bc(4), end: bc(4), approx: true,
    place: 'Herodium', lat: 31.6658, lon: 35.2414,
    summary: 'Herod’s fortress-palace near Bethlehem, where Josephus says he was buried. The tomb was found on its slope.',
    source: 'Josephus, War 1.673', keptAt: 'Finds at the Israel Museum; site near Bethlehem', found: 'Tomb found by Ehud Netzer, 2007',
    wikipedia: "Herodium", refs: ['Matt 2:1-3', 'Matt 2:19'],
  },
  {
    id: 'tiberius', kind: 'history', title: 'Tiberius Caesar rules Rome', start: ad(14), end: ad(37),
    place: 'Rome', lat: 41.8925, lon: 12.4853,
    summary: 'John the Baptist began preaching "in the fifteenth year of the reign of Tiberius Caesar".',
    source: 'Tacitus, Annals; Suetonius', wikipedia: "Tiberius", refs: ['Luke 3:1-3'],
  },
  {
    id: 'pilate-stone', kind: 'evidence', title: 'Pilate Stone', start: ad(26), end: ad(36),
    place: 'Caesarea Maritima', lat: 32.5, lon: 34.892,
    summary: 'A building dedication from Caesarea naming "Pontius Pilate, prefect of Judea": the governor who sentenced Jesus.',
    source: 'Latin inscription', keptAt: 'Israel Museum, Jerusalem', found: 'Found in the theatre at Caesarea, 1961',
    wikipedia: "Pilate stone", refs: ['Luke 3:1', 'Matt 27:2', 'John 19:13-16'],
  },
  {
    id: 'caiaphas-ossuary', kind: 'evidence', title: 'Caiaphas ossuary', start: ad(18), end: ad(36),
    place: 'Jerusalem', lat: 31.761, lon: 35.229,
    summary: 'A decorated bone box inscribed "Joseph, son of Caiaphas", from a family tomb south of Jerusalem: very likely the high priest at Jesus’ trial.',
    source: 'Aramaic inscription on an ossuary', keptAt: 'Israel Museum, Jerusalem', found: 'Found in Jerusalem, 1990',
    wikipedia: "Caiaphas ossuary", refs: ['Matt 26:57', 'John 18:13-14'],
  },
  {
    id: 'pool-of-siloam', kind: 'evidence', title: 'The Pool of Siloam', start: ad(30), end: ad(30), approx: true,
    place: 'Jerusalem', lat: 31.7703, lon: 35.2353,
    summary: 'The stepped pool of Jesus’ time, where he sent the man born blind to wash, was uncovered during sewer work.',
    source: 'Archaeological site', keptAt: 'In place in the City of David, Jerusalem', found: 'Found in 2004',
    wikipedia: "Pool of Siloam", refs: ['John 9:7'],
  },
  {
    id: 'gallio', kind: 'evidence', title: 'Gallio Inscription', start: ad(52), end: ad(52),
    place: 'Delphi, Greece', lat: 38.4824, lon: 22.501,
    summary:
      'A letter of Emperor Claudius names Gallio as proconsul of Achaia, dating him to AD 51–52. It fixes when Paul stood before Gallio in Corinth, a key date for Paul’s life.',
    source: 'Greek inscription of a letter of Claudius', keptAt: 'Delphi Archaeological Museum', found: 'Found at Delphi, published 1905',
    wikipedia: "Delphi Inscription", refs: ['Acts 18:12-17'],
  },
  {
    id: 'erastus', kind: 'evidence', title: 'Erastus Inscription', start: ad(50), end: ad(60), approx: true,
    place: 'Corinth', lat: 37.9057, lon: 22.8786,
    summary: 'A paving stone in Corinth says Erastus laid it at his own expense as aedile: probably the city official Paul greets from Corinth.',
    source: 'Latin inscription', keptAt: 'In place at ancient Corinth', found: 'Found in 1929', wikipedia: "Erastus of Corinth",
    refs: ['Rom 16:23', 'Acts 19:22'],
  },
  {
    id: 'jerusalem-70', kind: 'history', title: 'Rome destroys Jerusalem and the Temple', start: ad(70), end: ad(70),
    place: 'Jerusalem', lat: 31.7781, lon: 35.2354,
    summary: 'Titus’s army burned the Temple after a long siege, as Jesus had foretold: "not one stone here will be left on another".',
    source: 'Josephus, The Jewish War 6', wikipedia: "Siege of Jerusalem (70 CE)", refs: ['Matt 24:1-2', 'Luke 19:41-44', 'Luke 21:20-24'],
  },
  {
    id: 'arch-of-titus', kind: 'evidence', title: 'Arch of Titus', start: ad(81), end: ad(81), approx: true,
    place: 'Rome', lat: 41.8908, lon: 12.4887,
    summary: 'A triumphal arch in Rome shows soldiers carrying the Temple’s lampstand and trumpets from Jerusalem.',
    source: 'Roman monument', keptAt: 'In place in the Roman Forum', wikipedia: "Arch of Titus", refs: ['Luke 21:5-6'],
  },
];

function versesOf(ref: string): number[] {
  const r = parseRef(ref);
  if (!r) throw new Error(`Bad reference in history.ts: ${ref}`);
  if (!r.verse) return [toVerseId({ ...r, verse: 1 })];
  const last = r.endVerse ?? r.verse;
  return Array.from({ length: last - r.verse + 1 }, (_, i) => toVerseId({ ...r, verse: r.verse + i }));
}

export const HISTORY: HistoryEntry[] = RAW.map((e) => ({ ...e, end: e.end ?? e.start, verses: e.refs.flatMap(versesOf) }));
export const historyById = new Map(HISTORY.map((e) => [e.id, e]));

const translations = TRANSLATIONS as unknown as Record<string, Partial<Record<Exclude<Locale, 'en'>, [string, string, string]>>>;

/** An entry's title, place and summary in the interface language (English if not translated). */
export function historyText(h: HistoryEntry): { title: string; place: string; summary: string } {
  const locale = getLocale();
  const tr = locale === 'en' ? undefined : translations[h.id]?.[locale];
  return tr ? { title: tr[0], place: tr[1], summary: tr[2] } : { title: h.title, place: h.place, summary: h.summary };
}
