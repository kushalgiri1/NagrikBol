import type { Category, Extracted, FieldKey, Language, Urgency } from "./types";

/**
 * Rule-based multilingual complaint reader.
 *
 * It works on Marathi, Hindi and English (including Latin transliteration of
 * Marathi/Hindi), and is intentionally conservative: when a field is not
 * clearly present in the citizen's words it is returned as null so the UI can
 * ask a follow-up question instead of inventing an answer.
 */

const CATEGORY_KEYWORDS: Record<Exclude<Category, "other">, string[]> = {
  pothole: [
    "pothole",
    "potholes",
    "hole",
    "holes",
    "big hole",
    "road hole",
    "broken road",
    "road is broken",
    "damaged road",
    "होल",
    "गड्ढा",
    "गड्ढे",
    "गड्ढों",
    "खड्डा",
    "खड्डे",
    "खड्डे आहेत",
    "खड्ड्यांमुळे",
    "रस्ता खराब",
    "रोड खराब",
    "उखडलेला रस्ता",
    "सड़क टूट",
    "सड़क खराब",
    "सड़क पर गड्ढे",
    "khadda",
    "khadde",
    "gaddha",
    "gaddhe",
    "sadak kharab",
    "road tuta",
    "road toota",
  ],
  garbage: [
    "garbage",
    "trash",
    "waste",
    "kachra",
    "kuda",
    "dustbin",
    "dump",
    "कचरा",
    "कचऱ्याचा",
    "कचऱ्याची",
    "कचरा साचला",
    "कचरा उचलला नाही",
    "कचरा पेटी",
    "कूड़ा",
    "कूड़े",
    "कचरे",
    "कचरे का ढेर",
    "दुर्गंध",
    "बदबू",
    "डस्टबिन",
    "गंदगी",
    "gandagi",
    "badbu",
    "kachra pada",
    "kuda pada",
  ],
  water: [
    "water leak",
    "water leakage",
    "water is leaking",
    "leaking pipe",
    "pipe burst",
    "water supply",
    "पाणी गळ",
    "पाणी वाह",
    "पाण्याची गळती",
    "पाणी पुरवठा",
    "पाणी येत नाही",
    "नळ",
    "पाइप फुट",
    "पाईप फुट",
    "पानी लीक",
    "पानी बह",
    "पानी नहीं आ रहा",
    "नल खराब",
    "पाइप",
    "paani leak",
    "pani leak",
    "paani beh",
    "pani beh",
    "pipe phoot",
    "nal kharab",
  ],
  drainage: [
    "drainage",
    "drain",
    "sewer",
    "sewage",
    "overflow",
    "flood",
    "gutters",
    "नाला",
    "नाली",
    "गटार",
    "गटारी",
    "सांडपाणी",
    "पाणी साच",
    "पाणी साचले",
    "पाणी भरले",
    "पूर",
    "बाढ़",
    "सीवर",
    "पानी भर",
    "गंदा पानी",
    "gutter",
    "naali",
    "nali",
    "ganda paani",
    "paani bhar",
    "naali jam",
  ],
  streetlight: [
    "streetlight",
    "street light",
    "street-light",
    "light not working",
    "lights are off",
    "dull light",
    "दिवा",
    "दिवे",
    "दिवे बंद",
    "स्ट्रीट लाइट",
    "रोशनी",
    "बत्ती",
    "लाइट",
    "लाइट बंद",
    "अंधार",
    "अंधारात",
    "खांब",
    "खंभा",
    "light band",
    "batti band",
    "bijli",
    "andhera",
  ],
};

const LOCALITY_SUFFIXES = [
  "नगर",
  "कॉलनी",
  "कॉलोनी",
  "रोड",
  "मार्ग",
  "चौक",
  "गल्ली",
  "पाडा",
  "वसाहत",
  "सेक्टर",
  "पेठ",
  "वाडी",
  "पुल",
  "बाजार",
  "स्टेशन",
  "मंदिर",
  "शाळा",
  "सोसायटी",
  "अपार्टमेंट",
  "हॉस्पिटल",
  "Nagar",
  "Colony",
  "Road",
  "Rd",
  "Marg",
  "Chowk",
  "Circle",
  "Layout",
  "Society",
  "Sector",
  "Peth",
  "Wadi",
  "Lane",
  "Bridge",
  "Market",
  "Station",
  "Temple",
  "School",
  "Hospital",
  "Apartment",
  "Park",
];

const LOCATION_MARKERS = [
  "in front of",
  "next to",
  "opposite of",
  "opposite",
  "behind",
  "beside",
  "outside",
  "nearby",
  "near",
  "जवळच्या",
  "जवळच",
  "जवळ",
  "समोर",
  "पुढे",
  "बाजूला",
  "शेजारी",
  "के सामने",
  "के बगल में",
  "के पास",
  "पास",
];

const LOCATION_STOPWORDS = new Set([
  "the",
  "a",
  "an",
  "our",
  "my",
  "this",
  "that",
  "there",
  "here",
  "just",
  "right",
  "on",
  "in",
  "at",
  "inside",
  "of",
  "to",
  "from",
  "by",
  "near",
  "nearby",
  "opposite",
  "behind",
  "beside",
  "outside",
  "next",
  "and",
  "is",
  "are",
  "was",
  "were",
  "has",
  "have",
  "been",
  "आमच्या",
  "आमचा",
  "आमची",
  "माझ्या",
  "माझा",
  "माझी",
  "हा",
  "ही",
  "हे",
  "या",
  "त्या",
  "हमारे",
  "हमारा",
  "हमारी",
  "मेरे",
  "मेरा",
  "मेरी",
  "यह",
  "वह",
  "आहे",
  "आहेत",
  "है",
  "हैं",
  "मध्ये",
  "में",
  "रोज",
  "खूप",
  "बहुत",
  "के",
  "पास",
  "पासून",
  "जवळ",
  "जवळच",
  "समोर",
  "मागे",
  "बाजूला",
  "शेजारी",
  "येथे",
  "से",
  "वर",
  "मागील",
  "पुढे",
]);

/** Words that mean the candidate is a time phrase or a verb clause, not a place. */
const LOCATION_CUT_PATTERN =
  /\s(?:since|for|because|as|which|that|where|when|and|from|is|are|was|were|has|have|been|will|पासून|पासुन|आहे|आहेत|है|हैं|राहत|येत|होत|साचला|साचले|बंद|खराब|(?:दिवस|आठवड|महिन|हफ्त|दिन)\S*)\s/iu;

const BARE_GENERIC_PLACES = new Set([
  "road",
  "street",
  "lane",
  "area",
  "village",
  "गल्ली",
  "रस्ता",
  "रोड",
  "मार्ग",
  "पाडा",
  "परिसर",
  "घर",
  "घरा",
  "घरी",
  "home",
  "house",
  "office",
  "ऑफिस",
]);

/** Prepositions that separate a place name from the words before it. */
const PREPOSITION_PATTERN =
  /\s(?:in front of|next to|on|in|at|near|opposite|behind|beside|outside|from|जवळच्या|जवळच|जवळ|समोर|मागे|बाजूला|शेजारी|येथे|मध्ये|में|के सामने|के बगल में|के पास|पास)\s/giu;

const WEAK_LANDMARK_SUFFIXES = new Set([
  "school",
  "hospital",
  "temple",
  "station",
  "market",
  "park",
  "bridge",
  "शाळा",
  "मंदिर",
  "हॉस्पिटल",
  "स्टेशन",
  "बाजार",
  "पुल",
]);

const CITY_NAMES = [
  "new delhi",
  "नई दिल्ली",
  "bengaluru",
  "bangalore",
  "ahmedabad",
  "chandigarh",
  "hyderabad",
  "guwahati",
  "kolkata",
  "चंदीगड",
  "बंगळुरू",
  "बेंगळुरू",
  "हैदराबाद",
  "अहमदाबाद",
  "कोलकाता",
  "नागपूर",
  "नाशिक",
  "लखनऊ",
  "भोपाळ",
  "इंदूर",
  "पाटणा",
  "गुवाहाटी",
  "चेन्नई",
  "मुंबई",
  "पुणे",
  "ठाणे",
  "दिल्ली",
  "सूरत",
  "जयपूर",
  "पुण्यात",
  "मुंबईत",
  "नागपुरात",
  "नाशिकात",
  "दिल्लीत",
  "pune",
  "mumbai",
  "nagpur",
  "nashik",
  "thane",
  "delhi",
  "lucknow",
  "chennai",
  "bhopal",
  "indore",
  "patna",
  "surat",
  "jaipur",
];

/** Words that can never be part of a place in this context. */
const LOCATION_REJECT_WORDS = [
  "pothole",
  "potholes",
  "garbage",
  "trash",
  "waste",
  "kachra",
  "leak",
  "leaking",
  "leakage",
  "drain",
  "drainage",
  "sewer",
  "streetlight",
  "light",
  "lights",
  "water",
  "pipe",
  "problem",
  "issue",
  "smell",
  "कचरा",
  "खड्डा",
  "खड्डे",
  "गड्ढा",
  "गड्ढे",
  "पाणी",
  "गटार",
  "नाला",
  "नाली",
  "स्ट्रीट",
  "लाइट",
  "दिवा",
  "दिवे",
  "समस्या",
  "दुर्गंध",
  "बदबू",
  "अंधेरा",
  "अंधार",
  "सड़क",
  "गली",
  "आठवड",
  "महिन",
  "दिवस",
  "हफ्त",
  "दिन",
  "पासून",
  "पासुन",
  "पिछले",
  "गेल्या",
  "गेले",
  "week",
  "month",
  "year",
  "hour",
  "since",
];

const URGENT_KEYWORDS = [
  "urgent",
  "emergency",
  "immediately",
  "right away",
  "as soon as possible",
  "danger",
  "dangerous",
  "accident",
  "injur",
  "fire",
  "live wire",
  "sparking",
  "sparks",
  "flood",
  "turant",
  "khatarnak",
  "bahut kharab",
  "bacche",
  "तातड",
  "तात्काळ",
  "तुरंत",
  "धोक",
  "अपघात",
  "जखम",
  "आग",
  "शॉर्ट सर्किट",
  "शॉक",
  "पूर आला",
  "पुराचे",
  "पूर आहे",
  "बाढ़",
  "बच्च",
  "मुलं",
  "मुले",
  "शाळ",
  "स्कूल",
  "हॉस्पिटल",
  "अस्पताल",
  "hospital",
  "school",
  "children",
  "elderly",
  "blind",
  "अंधारात",
  "अंधार",
  "अंधेरा",
  "रात्री",
  "रात में",
];

const LOW_KEYWORDS = [
  "minor",
  "small issue",
  "slight",
  "not urgent",
  "no rush",
  "किरकोळ",
  "थोड",
  "जरा",
  "छोट",
  "मामूली",
];

const DURATION_RE =
  /((?:since|from|for|गेल्या|गेले|गेल्या\s|पासून|पिछले|कल से|आजपासून|आज से|pichle|kal se|aaj se)?\s*(?:\d+|एक|दोन|तीन|चार|पाच|सहा|सात|आठ|नऊ|दहा|अकरा|बारा|one|two|three|four|five|six|seven|eight|nine|ten|ek|do|teen|char|paanch|a few|a couple of|couple of|few)\s*(?:दिवस|दिवसांपासून|आठवड|महिन|महिन्यांपासून|वर्ष|तास|मिनिट|days?|weeks?|months?|hours?|years?|mins?|minutes?|दिन|हफ्त|हफ़्त|महीन|महिनों|घंट|साल|sal|din|hafte?|mahin[eo]?|ghant[eo]?)\S*)/iu;

const DURATION_PHRASES = [
  "since last week",
  "since yesterday",
  "for a long time",
  "many days",
  "several days",
  "गेल्या आठवड्यापासून",
  "गेल्या महिन्यापासून",
  "बराच काळ",
  "बऱ्याच दिवसांपासून",
  "अनेक दिवसांपासून",
  "पिछले हफ्ते से",
  "कई दिनों से",
  "बहुत समय से",
  "कल से",
  "आज सुबह से",
];

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function cleanLocationCandidate(fragment: string): string | null {
  let value = clean(fragment).replace(/^[,.\-–—\s]+|[,.\-–—\s]+$/g, "");
  if (!value) return null;

  // Keep only the part after the last preposition: "gate on Paud Road" -> "Paud Road".
  let prepositionEnd = -1;
  for (const match of value.matchAll(PREPOSITION_PATTERN)) {
    const start = match.index ?? 0;
    prepositionEnd = Math.max(prepositionEnd, start + match[0].length);
  }
  if (prepositionEnd > 0) value = value.slice(prepositionEnd);

  // Stop at a clause or time expression: "Deccan Gymkhana since yesterday".
  const cut = value.search(LOCATION_CUT_PATTERN);
  if (cut > 0) value = value.slice(0, cut);
  value = clean(value).replace(/[,.\-–—\s]+$/g, "");
  if (!value) return null;

  // Drop leading articles, prepositions and pronouns.
  const words = value.split(/\s+/).filter(Boolean);
  let start = 0;
  while (start < words.length - 1 && LOCATION_STOPWORDS.has(words[start].toLowerCase())) {
    start += 1;
  }
  let end = words.length;
  while (end > start + 1 && LOCATION_STOPWORDS.has(words[end - 1].toLowerCase())) {
    end -= 1;
  }
  const candidateWords = words.slice(start, end);
  if (candidateWords.length === 0 || candidateWords.length > 6) return null;

  const candidate = candidateWords.join(" ").trim();
  if (candidate.length < 3) return null;

  const lower = candidate.toLowerCase();
  if (LOCATION_REJECT_WORDS.some((word) => lower.includes(word.toLowerCase()))) {
    return null;
  }

  // A bare quantity or a generic word is not a location.
  if (/^[\d\s.,–-]+$/.test(candidate)) return null;
  // "middle of the road", "side of the street" describe the scene, not a place.
  if (/\b(?:middle|side|edge|end|front|back|top|bottom)\s+of\b/iu.test(candidate)) {
    return null;
  }
  if (BARE_GENERIC_PLACES.has(candidate.toLowerCase())) return null;
  if (/^(it|this|that|there|here|everywhere|somewhere|आहे|है|लोग|लोक)$/iu.test(candidate)) {
    return null;
  }

  return candidate;
}

export function detectLocation(text: string): string | null {
  const source = clean(text);

  // 1. A place name built around a known locality suffix (Nagar, Road, चौक...).
  const suffixPattern = new RegExp(
    `([\\p{L}\\p{M}][\\p{L}\\p{M}\\d.'-]*(?:\\s+[\\p{L}\\p{M}][\\p{L}\\p{M}\\d.'-]*){0,2}\\s+(?:${LOCALITY_SUFFIXES.join("|")}))`,
    "giu",
  );
  for (const match of source.matchAll(suffixPattern)) {
    const candidate = cleanLocationCandidate(match[1] ?? "");
    if (!candidate) continue;
    const lastWord = candidate.split(/\s+/).pop()?.toLowerCase() ?? "";
    // "outside the school" is not precise enough to record as an address.
    if (WEAK_LANDMARK_SUFFIXES.has(lastWord)) continue;
    return candidate;
  }

  // 2. A known city name, optionally with the area before a comma.
  const orderedCities = [...CITY_NAMES].sort((a, b) => b.length - a.length);
  for (const city of orderedCities) {
    const cityPattern = new RegExp(
      `(?:(?:[\\p{L}\\p{M}][\\p{L}\\p{M}\\d.'-]*(?:\\s+[\\p{L}\\p{M}][\\p{L}\\p{M}\\d.'-]*){0,2})\\s*,\\s*)?(${city})`,
      "iu",
    );
    const match = source.match(cityPattern);
    if (match) {
      const candidate = cleanLocationCandidate(match[0]);
      if (candidate) return candidate;
      return match[1] ?? city;
    }
  }

  // 2a. A Marathi place word with an attached locative: "गेटसमोर", "रस्त्याजवळ".
  const attachedLocative =
    /((?:[\p{L}\p{M}][\p{L}\p{M}\d.'-]*\s+){0,2}[\p{L}\p{M}][\p{L}\p{M}\d.'-]*?(?:समोर|जवळ|पुढे|मागे|शेजारी|बाजूला)(?:ची|चा|चे|तील)?)/giu;
  for (const match of source.matchAll(attachedLocative)) {
    const stem = clean(match[1] ?? "").replace(
      /(?:समोर|जवळ|पुढे|मागे|शेजारी|बाजूला)(?:ची|चा|चे|तील)?$/u,
      "",
    );
    const candidate = cleanLocationCandidate(stem);
    if (candidate) return candidate;
  }

  // 2b. A place named before a Marathi/Hindi locative word ("Kothrud मध्ये").
  const postpositionPattern =
    /([\p{L}\p{M}][\p{L}\p{M}\d.'-]*(?:\s+[\p{L}\p{M}][\p{L}\p{M}\d.'-]*){0,2})\s+(?:मध्ये|मधे|में)/giu;
  for (const match of source.matchAll(postpositionPattern)) {
    const candidate = cleanLocationCandidate(match[1] ?? "");
    if (!candidate) continue;
    const lastWord = candidate.split(/\s+/).pop()?.toLowerCase() ?? "";
    if (WEAK_LANDMARK_SUFFIXES.has(lastWord)) continue;
    return candidate;
  }

  // A bare landmark without a street name is too vague; the app asks for detail.

  // 3. A phrase introduced by a location marker ("near the market", "जवळ ...").
  const ordered = [...LOCATION_MARKERS].sort((a, b) => b.length - a.length);
  for (const marker of ordered) {
    const needle = ` ${marker.toLowerCase()} `;
    const lower = source.toLowerCase();
    let index = lower.indexOf(needle);
    while (index !== -1) {
      const fragment = source.slice(index + needle.length).split(/[.,;।!?\n]/)[0];
      const candidate = cleanLocationCandidate(fragment);
      if (candidate) return candidate;
      index = lower.indexOf(needle, index + 1);
    }
  }

  // 4. An English preposition followed by a capitalised place name ("in Andheri East").
  const englishPlacePattern =
    /\b(?:in|at|on)\s+((?:[A-Z][\p{L}\p{M}.'-]*)(?:\s+[A-Z][\p{L}\p{M}.'-]*){0,2})/gu;
  for (const match of source.matchAll(englishPlacePattern)) {
    const candidate = cleanLocationCandidate(match[1] ?? "");
    if (candidate) return candidate;
  }

  return null;
}

export function detectCategory(text: string): Category | null {
  const lower = text.toLowerCase();
  const scored: Array<{ category: Category; score: number; first: number }> = [];

  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS) as [
    Exclude<Category, "other">,
    string[],
  ][]) {
    let score = 0;
    let first = Number.POSITIVE_INFINITY;
    for (const keyword of keywords) {
      const needle = keyword.toLowerCase();
      const index = lower.indexOf(needle);
      if (index === -1) continue;
      const words = needle.split(/\s+/).length;
      score += words + (needle.length > 6 ? 1 : 0);
      if (index < first) first = index;
    }
    if (score > 0) scored.push({ category, score, first });
  }

  if (scored.length === 0) return null;

  // The problem a citizen names first is normally the subject of the complaint,
  // so give the earliest-mentioned category a small lead.
  const earliest = Math.min(...scored.map((item) => item.first));
  for (const item of scored) {
    if (item.first === earliest) item.score += 2;
  }
  scored.sort((a, b) => b.score - a.score || a.first - b.first);
  return scored[0]?.category ?? null;
}

export function detectDuration(text: string): string | null {
  const direct = text.match(DURATION_RE);
  if (direct) {
    const value = cleanDuration(direct[1]);
    if (value.length > 1) return value;
  }
  const lower = text.toLowerCase();
  for (const phrase of DURATION_PHRASES) {
    if (lower.includes(phrase.toLowerCase())) return phrase;
  }
  return null;
}

function cleanDuration(value: string): string {
  return clean(value)
    .replace(/^[,.;:\s]+/, "")
    .replace(/[.,;:।\s]+$/, "");
}

export function detectUrgency(text: string): Urgency | null {
  const lower = text.toLowerCase();
  if (URGENT_KEYWORDS.some((keyword) => lower.includes(keyword.toLowerCase()))) {
    return "high";
  }
  if (LOW_KEYWORDS.some((keyword) => lower.includes(keyword.toLowerCase()))) {
    return "low";
  }
  return null;
}

export function missingFields(fields: Omit<Extracted, "missing" | "source">): FieldKey[] {
  const order: FieldKey[] = ["category", "description", "location", "duration", "urgency"];
  return order.filter((key) => !fields[key]);
}

/** Reads a complaint from free text without inventing any field. */
export function readComplaint(text: string, _language: Language): Extracted {
  const description = clean(text);
  const fields = {
    category: detectCategory(description),
    description: description.length >= 6 ? description : null,
    location: detectLocation(description),
    duration: detectDuration(description),
    urgency: detectUrgency(description),
  };

  return {
    ...fields,
    missing: missingFields(fields),
    source: "rules",
  };
}
