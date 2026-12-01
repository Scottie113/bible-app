/**
 * Well-known Old Testament prophecies about the Messiah, as quoted or applied to Jesus
 * in the New Testament. Searching "Jesus", "Christ" or "Messiah" includes these.
 * Each entry: [book, chapter, first verse, last verse].
 */
const LIST: [number, number, number, number][] = [
  [1, 3, 15, 15], // Gen 3:15 — the woman's offspring crushes the serpent
  [1, 12, 3, 3], // Gen 12:3 — all nations blessed through Abraham
  [1, 22, 18, 18], // Gen 22:18
  [1, 49, 10, 10], // Gen 49:10 — the scepter shall not depart from Judah
  [4, 24, 17, 17], // Num 24:17 — a star out of Jacob
  [5, 18, 15, 18], // Deut 18:15-18 — a prophet like Moses
  [10, 7, 12, 16], // 2 Sam 7:12-16 — David's throne forever
  [19, 2, 7, 7], // Ps 2:7 — "You are my Son"
  [19, 16, 10, 10], // Ps 16:10 — not abandoned to the grave
  [19, 22, 1, 1], // Ps 22:1 — "My God, my God"
  [19, 22, 16, 18], // Ps 22:16-18 — hands and feet pierced, lots cast
  [19, 34, 20, 20], // Ps 34:20 — no bone broken
  [19, 41, 9, 9], // Ps 41:9 — betrayed by a friend
  [19, 69, 21, 21], // Ps 69:21 — vinegar to drink
  [19, 110, 1, 1], // Ps 110:1 — "Sit at my right hand"
  [19, 110, 4, 4], // Ps 110:4 — priest after Melchizedek
  [19, 118, 22, 22], // Ps 118:22 — the rejected cornerstone
  [23, 7, 14, 14], // Isa 7:14 — born of a virgin, Immanuel
  [23, 9, 1, 2], // Isa 9:1-2 — light in Galilee
  [23, 9, 6, 7], // Isa 9:6-7 — "For unto us a child is born"
  [23, 11, 1, 2], // Isa 11:1-2 — the branch from Jesse
  [23, 35, 5, 6], // Isa 35:5-6 — the blind see, the lame walk
  [23, 40, 3, 3], // Isa 40:3 — a voice in the wilderness
  [23, 42, 1, 4], // Isa 42:1-4 — the chosen servant
  [23, 49, 6, 6], // Isa 49:6 — a light to the nations
  [23, 50, 6, 6], // Isa 50:6 — struck and spat upon
  [23, 52, 13, 15], // Isa 52:13-15
  [23, 53, 1, 12], // Isa 53 — the suffering servant
  [23, 61, 1, 2], // Isa 61:1-2 — read by Jesus at Nazareth
  [24, 23, 5, 6], // Jer 23:5-6 — a righteous branch for David
  [24, 31, 15, 15], // Jer 31:15 — Rachel weeping
  [24, 31, 31, 34], // Jer 31:31-34 — the new covenant
  [26, 34, 23, 24], // Ezek 34:23-24 — one shepherd, David
  [27, 7, 13, 14], // Dan 7:13-14 — one like a son of man
  [27, 9, 25, 26], // Dan 9:25-26 — the Anointed One cut off
  [28, 11, 1, 1], // Hos 11:1 — "Out of Egypt I called my son"
  [33, 5, 2, 2], // Mic 5:2 — born in Bethlehem
  [38, 9, 9, 9], // Zech 9:9 — the king on a donkey
  [38, 11, 12, 13], // Zech 11:12-13 — thirty pieces of silver
  [38, 12, 10, 10], // Zech 12:10 — the one they pierced
  [38, 13, 7, 7], // Zech 13:7 — strike the shepherd
  [39, 3, 1, 1], // Mal 3:1 — the messenger before the Lord
  [39, 4, 5, 6], // Mal 4:5-6 — Elijah before the day of the Lord
];

/** Verse ids of the prophecies. */
export const MESSIANIC_PROPHECIES: number[] = LIST.flatMap(([b, c, v1, v2]) =>
  Array.from({ length: v2 - v1 + 1 }, (_, i) => b * 1_000_000 + c * 1_000 + v1 + i),
);
