import { CLUB_NAMES, clubKey } from "./clubColours";

/** Lower case, no accents, only letters, digits and . , @; both what is typed and the club names go through it. */
export const plain = (s: string) =>
  s
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ø/g, "o")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.,@ ]/g, " ");

// What people call the clubs, next to the name in the contract. One nickname may fit several clubs.
const ALIASES: Record<string, string> = {
  Arsenal: "gunners|afc arsenal",
  "Aston Villa": "villa",
  "Brighton Hove": "brighton",
  Chelsea: "blues",
  "Coventry City": "coventry",
  "Crystal Palace": "palace",
  "Hull City": "hull",
  "Ipswich Town": "ipswich",
  "Leeds United": "leeds",
  Liverpool: "reds|lfc",
  "Man City": "manchester city|mancity|mcfc|manchester",
  "Man United": "manchester united|man utd|manu|man u|mufc|manchester",
  Newcastle: "newcastle united|magpies",
  Nottingham: "nottingham forest|forest",
  Tottenham: "spurs|tottenham hotspur",
  "West Ham": "west ham united",
  Wolverhampton: "wolves",
  "Leicester City": "leicester",
  "Sheffield Utd": "sheffield|sheffield united",
  "West Brom": "west bromwich",
  "1. FC Köln": "koln|koeln|cologne|effzeh|fc koln",
  Bayern: "bayern munchen|fc bayern|bayern munich|munchen|muenchen|fcb",
  Bremen: "werder",
  Dortmund: "bvb|borussia dortmund",
  Frankfurt: "eintracht|sge",
  HSV: "hamburg|hamburger sv",
  Leverkusen: "bayer|bayer leverkusen",
  "M'gladbach": "gladbach|monchengladbach|moenchengladbach|borussia monchengladbach|bmg",
  Mainz: "mainz 05",
  "RB Leipzig": "leipzig|rbl|rb",
  "SC Paderborn": "paderborn",
  Schalke: "schalke 04|s04",
  "Union Berlin": "eisern union",
  "St. Pauli": "st pauli|pauli",
  Hertha: "hertha berlin|hertha bsc",
  "Nürnberg": "nuernberg|glubb",
  "Düsseldorf": "duesseldorf|fortuna",
  "Holstein Kiel": "kiel",
  "Como 1907": "como",
  Inter: "inter mailand|inter milan|mailand",
  Milan: "ac milan|ac mailand|mailand",
  Juventus: "juve|turin",
  Torino: "fc turin|turin",
  Napoli: "neapel|naples",
  Roma: "as rom|as roma",
  Lazio: "lazio rom",
  Fiorentina: "florenz",
  Genoa: "genua",
  "Venezia FC": "venezia|venedig|venice",
  Verona: "hellas",
  PSG: "paris saint germain|paris st germain|paris",
  "Paris FC": "paris",
  "Olympique Lyon": "lyon|ol",
  Marseille: "olympique marseille|om",
  Monaco: "as monaco",
  Nice: "nizza|ogc nice",
  "Stade Rennais": "rennes",
  Strasbourg: "strassburg|strasburg",
  "RC Lens": "lens",
  "Angers SCO": "angers",
  Lille: "losc",
  "Saint-Étienne": "st etienne",
  "Barça": "barcelona|fc barcelona|fcb",
  "Real Madrid": "real|madrid|realmadrid",
  Atleti: "atletico|atletico madrid|madrid",
  Athletic: "bilbao|athletic bilbao",
  "Real Betis": "betis",
  "Real Sociedad": "sociedad|la real",
  Celta: "celta vigo|vigo",
  "Rayo Vallecano": "rayo",
  "Sevilla FC": "sevilla|sevilla fc",
  Santander: "racing santander",
  Deportivo: "la coruna|depor",
  "Bodø/Glimt": "bodo|glimt",
  "Club Brugge": "brugge|bruges|brugge",
  Galatasaray: "gala",
  "Fenerbahçe": "fener",
  "PAE AEK": "aek|aek athen|aek athens",
  PSV: "psv eindhoven|eindhoven",
  Porto: "fc porto",
  Shaktar: "schachtar|shakhtar|donezk|donetsk",
  "Sl. Bratislava": "slovan|bratislava",
  "Slavia Praha": "slavia|slavia prag",
  "Sparta Praha": "sparta|sparta prag",
  "Sporting CP": "sporting|sporting lissabon|sporting lisbon",
  "Sabah FK": "sabah",
  Benfica: "benfica lissabon",
  "Union SG": "union saint gilloise",
  Copenhagen: "kopenhagen",
  "Dinamo Zagreb": "zagreb",
  "Crvena Zvezda": "roter stern|red star",
  "Dynamo Kyiv": "kiew|kyiv",
  "Viktoria Plzeň": "pilsen|plzen",
  "Beşiktaş": "besiktas",
  Salzburg: "rb salzburg",
  "Sturm Graz": "sturm",
  "Rapid Wien": "rapid",
  "Austria Wien": "austria",
  Basel: "fc basel|fcb|bebbi",
  "Zürich": "fc zurich|fc zuerich|zuerich|fcz|zuri",
  "Young Boys": "yb|bsc yb|bern|bsc young boys",
  Grasshopper: "gc|grasshoppers|hoppers|grasshopper club|gcz",
  Luzern: "fcl|fc luzern|lucerne",
  "St. Gallen": "st gallen|fcsg|sankt gallen",
  Lugano: "fc lugano",
  Lausanne: "lausanne sport",
  Sion: "sitten|fc sion",
  Winterthur: "fcw|winti",
  Thun: "fc thun",
  Aarau: "fc aarau",
  "Neuchâtel Xamax": "xamax",
  Yverdon: "yverdon sport",
};
// The same club twice, under a spelling another source uses.
const DOUBLES = new Set(["Grasshoppers", "Lausanne Sport", "Yverdon Sport", "Olympiacos"]);

const PHRASES = new Map<string, Set<string>>();
for (const name of CLUB_NAMES) {
  if (DOUBLES.has(name)) continue;
  for (const phrase of [name, ...(ALIASES[name]?.split("|") ?? [])]) {
    const key = plain(phrase).replace(/\./g, " ").replace(/\s+/g, " ").trim();
    PHRASES.set(key, (PHRASES.get(key) ?? new Set()).add(name));
  }
}
const LONGEST_FIRST = [...PHRASES].sort((a, b) => b[0].length - a[0].length);

export type Mention = { at: number; phrase: string; clubs: string[] };

/**
 * All clubs named in a text, in the order they appear, plus the text without them (so the 05 in
 * "Mainz 05" is not taken for a stake). While somebody is still typing, the last word may be a beginning.
 */
export function clubsIn(input: string, typing = false): { mentions: Mention[]; rest: string } {
  let text = ` ${plain(input).replace(/\.(?!\d)/g, " ")} `;
  const mentions: Mention[] = [];
  for (const [phrase, clubs] of LONGEST_FIRST) {
    const at = text.search(new RegExp(`(?<=\\s)${phrase.replace(/ /g, "\\s+")}(?=[\\s,])`));
    if (at < 0) continue;
    const length = text.slice(at).match(new RegExp(`^${phrase.replace(/ /g, "\\s+")}`))![0].length;
    mentions.push({ at, phrase, clubs: [...clubs] });
    text = text.slice(0, at) + " ".repeat(length) + text.slice(at + length);
  }
  if (typing && mentions.length === 0) {
    const last = text.trimEnd().match(/[a-z]{3,}$/)?.[0];
    const clubs = last ? new Set(LONGEST_FIRST.filter(([p]) => p.startsWith(last)).flatMap(([, c]) => [...c])) : new Set<string>();
    if (last && clubs.size) mentions.push({ at: text.lastIndexOf(last), phrase: last, clubs: [...clubs] });
  }
  return { mentions: mentions.sort((a, b) => a.at - b.at), rest: text };
}

const same = new Map(CLUB_NAMES.map((n) => [n, clubKey(n)]));
/** Whether a team as written in the contract is one of the named clubs. */
export const isOneOf = (team: string, clubs: string[]) => {
  const key = clubKey(team);
  return clubs.some((c) => (same.get(c) ?? clubKey(c)) === key);
};
