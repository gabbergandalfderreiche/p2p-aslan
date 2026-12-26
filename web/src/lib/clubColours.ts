/**
 * Club colours by the team name as it stands in the contract: shirt colour, second colour. Colours
 * only, never crests or logos. Checked against the home kits on Wikipedia
 * (season 2026/27). Teams that are missing stay neutral grey: a made-up colour is worse than none.
 */
const CLUBS: Record<string, [string, string]> = {
  // Premier League
  Arsenal: ["#e0121f", "#ffffff"],
  "Aston Villa": ["#7b1238", "#8fc7ee"],
  Bournemouth: ["#d81920", "#111111"],
  Brentford: ["#e0202a", "#ffffff"],
  "Brighton Hove": ["#0a5fc4", "#ffffff"],
  Chelsea: ["#0b4fc0", "#ffffff"],
  "Coventry City": ["#5fb4e6", "#ffffff"],
  "Crystal Palace": ["#1c51b0", "#d3232f"],
  Everton: ["#1340a8", "#ffffff"],
  Fulham: ["#f2f2f2", "#cc1420"],
  "Hull City": ["#f5921e", "#111111"],
  "Ipswich Town": ["#2350b4", "#ffffff"],
  "Leeds United": ["#f6f6fa", "#1d4a9c"],
  Liverpool: ["#cc0f26", "#f7c948"],
  "Man City": ["#6cbcec", "#ffffff"],
  "Man United": ["#d9161f", "#fbd62c"],
  Newcastle: ["#1b1b1f", "#ffffff"],
  Nottingham: ["#dd1020", "#ffffff"],
  Sunderland: ["#e3172a", "#ffffff"],
  Tottenham: ["#f4f5f9", "#1a2660"],
  // Bundesliga
  "1. FC Köln": ["#e01522", "#ffffff"],
  Augsburg: ["#ba3733", "#3f7d4b"],
  Bayern: ["#dc0a2d", "#1166b8"],
  Bremen: ["#16955a", "#ffffff"],
  Dortmund: ["#fde100", "#111111"],
  Elversberg: ["#f4f4f4", "#111111"],
  Frankfurt: ["#e1000f", "#111111"],
  Freiburg: ["#d8121f", "#111111"],
  HSV: ["#1459ab", "#ffffff"],
  Hoffenheim: ["#1c63b7", "#ffffff"],
  Leverkusen: ["#e32221", "#111111"],
  "M'gladbach": ["#f4f4f4", "#1f9a4c"],
  Mainz: ["#d5162a", "#ffffff"],
  "RB Leipzig": ["#f4f4f4", "#dd0741"],
  "SC Paderborn": ["#0b5cb5", "#111111"],
  Schalke: ["#0d56b3", "#ffffff"],
  Stuttgart: ["#f4f4f4", "#e32219"],
  "Union Berlin": ["#e0171f", "#fbdd2e"],
  // Serie A
  Atalanta: ["#1f66b8", "#111111"],
  Bologna: ["#b01a30", "#1a2f56"],
  Cagliari: ["#a81c33", "#17335e"],
  "Como 1907": ["#1b5fb5", "#ffffff"],
  Fiorentina: ["#6a2c91", "#ffffff"],
  Frosinone: ["#f8d517", "#1555a5"],
  Genoa: ["#b5182f", "#14284d"],
  Inter: ["#1267bd", "#111111"],
  Juventus: ["#f4f4f4", "#111111"],
  Lazio: ["#86d0f2", "#ffffff"],
  Lecce: ["#f8d412", "#d8232e"],
  Milan: ["#e0121f", "#111111"],
  Monza: ["#e1132c", "#ffffff"],
  Napoli: ["#149fdb", "#ffffff"],
  Parma: ["#fbd420", "#17509c"],
  Roma: ["#98172c", "#f4b324"],
  Sassuolo: ["#13a355", "#111111"],
  Torino: ["#8c2433", "#ffffff"],
  Udinese: ["#f4f4f4", "#111111"],
  "Venezia FC": ["#17181c", "#f0762a"],
  // Ligue 1
  "Angers SCO": ["#17181c", "#ffffff"],
  Auxerre: ["#f4f4f4", "#1258a8"],
  Brest: ["#e21a24", "#ffffff"],
  "Le Havre": ["#7cc0ea", "#13294f"],
  "Le Mans": ["#e23a24", "#f7c72b"],
  Lille: ["#e01b33", "#1d2f5c"],
  Lorient: ["#f47b1f", "#111111"],
  Marseille: ["#f4f7fa", "#2aa9e0"],
  Monaco: ["#e3142a", "#ffffff"],
  Nice: ["#d8132a", "#111111"],
  "Olympique Lyon": ["#f4f4f4", "#1b48a8"],
  PSG: ["#1b3f86", "#e01b33"],
  "Paris FC": ["#16336b", "#7db7e8"],
  "RC Lens": ["#f7cf1c", "#d8152a"],
  "Stade Rennais": ["#e01522", "#111111"],
  Strasbourg: ["#1c93dc", "#ffffff"],
  Toulouse: ["#66328c", "#ffffff"],
  Troyes: ["#1556ac", "#ffffff"],
  // Primera Division
  Alavés: ["#1356b8", "#ffffff"],
  Athletic: ["#e2182a", "#ffffff"],
  Atleti: ["#cf2334", "#ffffff"],
  Barça: ["#a81345", "#184f9e"],
  Celta: ["#86c4ea", "#ffffff"],
  Deportivo: ["#1b63bb", "#ffffff"],
  Elche: ["#f4f4f4", "#128a48"],
  Espanyol: ["#1b75c4", "#ffffff"],
  Getafe: ["#1551ac", "#ffffff"],
  Levante: ["#1c4f9e", "#b31a3c"],
  Málaga: ["#2296dc", "#ffffff"],
  Osasuna: ["#d6142a", "#16264e"],
  "Rayo Vallecano": ["#f4f4f4", "#e01e2c"],
  "Real Betis": ["#0f9a55", "#ffffff"],
  "Real Madrid": ["#f7f7fa", "#e6b52e"],
  "Real Sociedad": ["#1660b4", "#ffffff"],
  Santander: ["#f4f4f4", "#1b8f4d"],
  "Sevilla FC": ["#f4f4f4", "#d8182b"],
  Valencia: ["#f4f4f4", "#ee7a1c"],
  Villarreal: ["#fbe02a", "#155a9c"],
  // Champions League guests
  "Bodø/Glimt": ["#fbdc14", "#111111"],
  "Club Brugge": ["#1673c0", "#111111"],
  Fenerbahçe: ["#fbe122", "#17305f"],
  Feyenoord: ["#e01a28", "#ffffff"],
  Galatasaray: ["#f8a91b", "#a8152c"],
  LASK: ["#1b1b1d", "#ffffff"],
  "PAE AEK": ["#f9d616", "#111111"],
  PSV: ["#e3182a", "#ffffff"],
  Porto: ["#1659b0", "#ffffff"],
  "Sabah FK": ["#17181c", "#ffffff"],
  Shaktar: ["#f47a1c", "#111111"],
  "Sl. Bratislava": ["#5fb5e8", "#ffffff"],
  "Slavia Praha": ["#e0182a", "#ffffff"],
  "Sporting CP": ["#0f9156", "#ffffff"],
  Viking: ["#1f3d78", "#ffffff"],
  // Premier League and Championship
  "West Ham": ["#7a1c30", "#7fc4ea"],
  "Wolverhampton": ["#f4a81c", "#111111"],
  "Burnley": ["#6c1d45", "#99d6ea"],
  "Leicester City": ["#0b50b0", "#ffffff"],
  "Southampton": ["#d71a2a", "#ffffff"],
  "Sheffield Utd": ["#e0202a", "#ffffff"],
  "Middlesbrough": ["#dc1424", "#ffffff"],
  "Norwich": ["#ffee00", "#0a9a4a"],
  "West Brom": ["#14285a", "#ffffff"],
  "Wrexham": ["#d8141f", "#ffffff"],
  // 2. Bundesliga
  "Wolfsburg": ["#5fb832", "#ffffff"],
  "Heidenheim": ["#e01a28", "#1b3f86"],
  "St. Pauli": ["#5f3a26", "#ffffff"],
  "Hertha": ["#1057b0", "#ffffff"],
  "Bochum": ["#1256a6", "#ffffff"],
  "Hannover": ["#c8142a", "#1f9a4c"],
  "Nürnberg": ["#a5152b", "#ffffff"],
  "Düsseldorf": ["#dc1420", "#ffffff"],
  "Darmstadt": ["#1454a8", "#ffffff"],
  "Kaiserslautern": ["#d8101f", "#ffffff"],
  "Holstein Kiel": ["#1459b8", "#e0182a"],
  // More from Italy, France and Spain
  "Verona": ["#1c3f8a", "#ffd21f"],
  "Pisa": ["#17181c", "#1459b0"],
  "Cremonese": ["#d2202c", "#a9adb5"],
  "Empoli": ["#1666cc", "#ffffff"],
  "Sampdoria": ["#1f52b8", "#ffffff"],
  "Palermo": ["#f3a9bf", "#111111"],
  "Nantes": ["#fbe21c", "#14944a"],
  "Metz": ["#7d1c36", "#ffffff"],
  "Saint-Étienne": ["#12924f", "#ffffff"],
  "Reims": ["#e0182a", "#ffffff"],
  "Montpellier": ["#17306c", "#f2731c"],
  "Mallorca": ["#d8142a", "#111111"],
  "Girona": ["#d8182a", "#ffffff"],
  "Oviedo": ["#1450b4", "#ffffff"],
  "Las Palmas": ["#ffe21c", "#1459b4"],
  "Leganés": ["#1a5cb4", "#ffffff"],
  "Valladolid": ["#6b2a86", "#ffffff"],
  // Switzerland
  "Basel": ["#d8142a", "#1a45a0"],
  "Zürich": ["#f6f6fa", "#1c56b4"],
  "Young Boys": ["#ffdf00", "#111111"],
  "Servette": ["#8c1230", "#ffffff"],
  "Grasshoppers": ["#1c56b4", "#ffffff"],
  "Grasshopper": ["#1c56b4", "#ffffff"],
  "Luzern": ["#1450b0", "#ffffff"],
  "St. Gallen": ["#0f8f50", "#ffffff"],
  "Lugano": ["#17181c", "#ffffff"],
  "Lausanne": ["#f6f6fa", "#1660c0"],
  "Lausanne Sport": ["#f6f6fa", "#1660c0"],
  "Sion": ["#dc1424", "#ffffff"],
  "Winterthur": ["#dc1828", "#ffffff"],
  "Thun": ["#dc1424", "#ffffff"],
  "Aarau": ["#17181c", "#ffffff"],
  "Vaduz": ["#dc1424", "#ffffff"],
  "Neuchâtel Xamax": ["#dc1424", "#111111"],
  "Yverdon": ["#0f8f45", "#ffffff"],
  "Yverdon Sport": ["#0f8f45", "#ffffff"],
  // Rest of Europe
  "Ajax": ["#d8142a", "#ffffff"],
  "Benfica": ["#e0141f", "#ffffff"],
  "Braga": ["#dc1424", "#ffffff"],
  "Celtic": ["#0f9a4c", "#ffffff"],
  "Rangers": ["#1450b4", "#ffffff"],
  "Anderlecht": ["#5c2a91", "#ffffff"],
  "Union SG": ["#ffdf1c", "#14408c"],
  "Genk": ["#1c5cb8", "#ffffff"],
  "Beşiktaş": ["#17181c", "#ffffff"],
  "Trabzonspor": ["#7a1c34", "#5fb4e6"],
  "Olympiakos": ["#dc1424", "#ffffff"],
  "Olympiacos": ["#dc1424", "#ffffff"],
  "PAOK": ["#17181c", "#ffffff"],
  "Panathinaikos": ["#0f8a4c", "#ffffff"],
  "Copenhagen": ["#f6f6fa", "#1450b4"],
  "Midtjylland": ["#17181c", "#dc1424"],
  "Malmö": ["#78bcee", "#ffffff"],
  "Sparta Praha": ["#9a1a28", "#f4c61c"],
  "Viktoria Plzeň": ["#1450b4", "#dc1424"],
  "Dinamo Zagreb": ["#1450b4", "#ffffff"],
  "Crvena Zvezda": ["#dc1424", "#ffffff"],
  "Ferencváros": ["#0f8f45", "#ffffff"],
  "Qarabağ": ["#17181c", "#ffffff"],
  "Dynamo Kyiv": ["#f6f6fa", "#1c6cc0"],
  "Salzburg": ["#f6f6fa", "#dc1424"],
  "Sturm Graz": ["#17181c", "#ffffff"],
  "Rapid Wien": ["#0f9150", "#ffffff"],
  "Austria Wien": ["#5c2a91", "#ffffff"],
};

// Shirts that are known for their pattern.
const PATTERNS: Record<Pattern, string[]> = {
  stripes: [
    "Brentford", "Brighton Hove", "Sunderland", "Newcastle", "Bournemouth", "Crystal Palace", "Hull City", "Southampton", "Sheffield Utd", "West Brom",
    "Atleti", "Athletic", "Real Sociedad", "Real Betis", "Espanyol", "Alavés", "Barça", "Deportivo", "Girona", "Valladolid", "Leganés",
    "Inter", "Milan", "Juventus", "Atalanta", "Udinese", "Sassuolo", "Bologna", "Lecce", "Pisa", "Cremonese",
    "RC Lens", "Nice", "Porto", "PSV", "Club Brugge", "Olympiakos", "Olympiacos", "PAOK", "Trabzonspor", "Fenerbahçe", "Crvena Zvezda", "Hertha",
  ],
  halves: ["Basel", "Genoa", "Cagliari", "Feyenoord", "Slavia Praha", "Grasshoppers", "Grasshopper", "Galatasaray", "Monaco"],
  hoops: ["Celtic", "Sporting CP"],
};
type Pattern = "stripes" | "halves" | "hoops";

export const CLUB_NAMES = Object.keys(CLUBS);

/** "FC Basel 1893", "Basel" and "FC Basel" are the same club. */
export const clubKey = (name: string) => {
  const words = name
    .toLowerCase()
    .replace(/ß/g, "ss")
    .replace(/ø/g, "o")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f']/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  const core = words.filter((w) => !/^(fc|afc|sc|cf|ac|fk|sk|bsc|ss|ssc|sv|vfb|vfl|tsg|rc|as|us|cd|ud|\d+)$/.test(w));
  return (core.length ? core : words).join(" ");
};
const BY_KEY = new Map(Object.entries(CLUBS).map(([name, c]) => [clubKey(name), c]));
const PATTERN_BY_KEY = new Map((Object.keys(PATTERNS) as Pattern[]).flatMap((p) => PATTERNS[p].map((name) => [clubKey(name), p] as const)));

const UNKNOWN: [string, string] = ["#5a5468", "#d9d3e6"];

export const clubColours = (name: string): [string, string] => BY_KEY.get(clubKey(name)) ?? UNKNOWN;
export const clubPattern = (name: string) => PATTERN_BY_KEY.get(clubKey(name));

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Perceived brightness, 0 (black) to 1 (white). */
export function brightness(hex: string) {
  const [r, g, b] = rgb(hex);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const vivid = (hex: string) => {
  const c = rgb(hex);
  return Math.max(...c) - Math.min(...c);
};
const distance = (a: string, b: string) => {
  const y = rgb(b);
  return Math.hypot(...rgb(a).map((v, i) => v - y[i]));
};

/** Colour the club shines in on the dark stage: its shirt, or the second colour for white and black shirts. */
function glow(name: string) {
  const [a, b] = clubColours(name);
  if (vivid(a) > 60) return a;
  return vivid(b) > 60 ? b : "#dfe6f5";
}

/** One light per side; two clubs in the same colour (red v red) get told apart by the guest's second colour. */
export function stageColours(home: string, away: string): [string, string] {
  const h = glow(home);
  const a = glow(away);
  if (distance(h, a) > 90) return [h, a];
  const other = clubColours(away).find((c) => distance(c, h) > 90 && brightness(c) > 0.15);
  return [h, other ?? "#dfe6f5"];
}
