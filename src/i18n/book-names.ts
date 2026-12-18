/**
 * The 66 book names in each interface language, in canonical order
 * (index 0 = Genesis). Chinese also lists the standard short forms.
 */
const lines = (s: string) => s.trim().split(/\s*\n\s*/);

export const BOOK_NAMES_ES = lines(`
  Génesis
  Éxodo
  Levítico
  Números
  Deuteronomio
  Josué
  Jueces
  Rut
  1 Samuel
  2 Samuel
  1 Reyes
  2 Reyes
  1 Crónicas
  2 Crónicas
  Esdras
  Nehemías
  Ester
  Job
  Salmos
  Proverbios
  Eclesiastés
  Cantares
  Isaías
  Jeremías
  Lamentaciones
  Ezequiel
  Daniel
  Oseas
  Joel
  Amós
  Abdías
  Jonás
  Miqueas
  Nahúm
  Habacuc
  Sofonías
  Hageo
  Zacarías
  Malaquías
  Mateo
  Marcos
  Lucas
  Juan
  Hechos
  Romanos
  1 Corintios
  2 Corintios
  Gálatas
  Efesios
  Filipenses
  Colosenses
  1 Tesalonicenses
  2 Tesalonicenses
  1 Timoteo
  2 Timoteo
  Tito
  Filemón
  Hebreos
  Santiago
  1 Pedro
  2 Pedro
  1 Juan
  2 Juan
  3 Juan
  Judas
  Apocalipsis
`);

export const BOOK_NAMES_FR = lines(`
  Genèse
  Exode
  Lévitique
  Nombres
  Deutéronome
  Josué
  Juges
  Ruth
  1 Samuel
  2 Samuel
  1 Rois
  2 Rois
  1 Chroniques
  2 Chroniques
  Esdras
  Néhémie
  Esther
  Job
  Psaumes
  Proverbes
  Ecclésiaste
  Cantique des cantiques
  Ésaïe
  Jérémie
  Lamentations
  Ézéchiel
  Daniel
  Osée
  Joël
  Amos
  Abdias
  Jonas
  Michée
  Nahum
  Habacuc
  Sophonie
  Aggée
  Zacharie
  Malachie
  Matthieu
  Marc
  Luc
  Jean
  Actes
  Romains
  1 Corinthiens
  2 Corinthiens
  Galates
  Éphésiens
  Philippiens
  Colossiens
  1 Thessaloniciens
  2 Thessaloniciens
  1 Timothée
  2 Timothée
  Tite
  Philémon
  Hébreux
  Jacques
  1 Pierre
  2 Pierre
  1 Jean
  2 Jean
  3 Jean
  Jude
  Apocalypse
`);

export const BOOK_NAMES_PT = lines(`
  Gênesis
  Êxodo
  Levítico
  Números
  Deuteronômio
  Josué
  Juízes
  Rute
  1 Samuel
  2 Samuel
  1 Reis
  2 Reis
  1 Crônicas
  2 Crônicas
  Esdras
  Neemias
  Ester
  Jó
  Salmos
  Provérbios
  Eclesiastes
  Cânticos
  Isaías
  Jeremias
  Lamentações
  Ezequiel
  Daniel
  Oseias
  Joel
  Amós
  Obadias
  Jonas
  Miqueias
  Naum
  Habacuque
  Sofonias
  Ageu
  Zacarias
  Malaquias
  Mateus
  Marcos
  Lucas
  João
  Atos
  Romanos
  1 Coríntios
  2 Coríntios
  Gálatas
  Efésios
  Filipenses
  Colossenses
  1 Tessalonicenses
  2 Tessalonicenses
  1 Timóteo
  2 Timóteo
  Tito
  Filemom
  Hebreus
  Tiago
  1 Pedro
  2 Pedro
  1 João
  2 João
  3 João
  Judas
  Apocalipse
`);
