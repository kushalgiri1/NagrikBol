import type { Category, Complaint } from "./types";

export interface DuplicateCandidate {
  complaintId: string;
  confidence: number;
  categoryMatch: boolean;
  locationSimilarity: number;
  textSimilarity: number;
  hoursApart: number;
  reason: string;
}

function tokenize(text: string): Set<string> {
  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  return new Set(normalized);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function scoreDuplicatePair(
  target: {
    id?: string;
    category: Category;
    location: string;
    description: string;
    created_at?: string;
    coords?: { lat: number; lng: number } | null;
  },
  existing: Complaint & { coords?: { lat: number; lng: number } | null },
): DuplicateCandidate | null {
  if (target.id && target.id === existing.id) return null;
  if (existing.parent_complaint_id) return null; // Only match against parent/root complaints

  const categoryMatch = target.category === existing.category;
  const locA = tokenize(target.location);
  const locB = tokenize(existing.location);
  let locationSimilarity = jaccard(locA, locB);

  // If coordinates are provided on both, blend Haversine proximity
  if (target.coords && existing.coords) {
    const meters = haversineMeters(
      target.coords.lat,
      target.coords.lng,
      existing.coords.lat,
      existing.coords.lng,
    );
    const geoScore = meters <= 100 ? 1 : meters <= 500 ? 0.7 : meters <= 1500 ? 0.3 : 0;
    locationSimilarity = Math.max(locationSimilarity, geoScore);
  }

  const descA = tokenize(target.description);
  const descB = tokenize(existing.description);
  const textSimilarity = jaccard(descA, descB);

  const t1 = target.created_at ? new Date(target.created_at).getTime() : Date.now();
  const t2 = new Date(existing.created_at).getTime();
  const hoursApart = Math.abs(t1 - t2) / 3_600_000;
  const timeScore = hoursApart <= 24 ? 1 : hoursApart <= 168 ? 0.7 : hoursApart <= 336 ? 0.4 : 0.1;

  // Never match solely on location if category differs AND text similarity is very low
  if (!categoryMatch && textSimilarity < 0.25) {
    return null;
  }

  // Weighted confidence score
  const confidence = Math.round(
    ((categoryMatch ? 0.35 : 0) +
      locationSimilarity * 0.35 +
      textSimilarity * 0.2 +
      timeScore * 0.1) *
      100,
  ) / 100;

  if (confidence < 0.45 || locationSimilarity < 0.2) {
    return null;
  }

  const reasons: string[] = [];
  if (categoryMatch) reasons.push(`same category (${target.category})`);
  reasons.push(`location match ${Math.round(locationSimilarity * 100)}%`);
  if (textSimilarity > 0.15) reasons.push(`description overlap ${Math.round(textSimilarity * 100)}%`);
  reasons.push(`${Math.round(hoursApart)}h apart`);

  return {
    complaintId: existing.id,
    confidence,
    categoryMatch,
    locationSimilarity: Math.round(locationSimilarity * 100) / 100,
    textSimilarity: Math.round(textSimilarity * 100) / 100,
    hoursApart: Math.round(hoursApart * 10) / 10,
    reason: reasons.join(" · "),
  };
}

export function findDuplicateCandidates(
  target: {
    id?: string;
    category: Category;
    location: string;
    description: string;
    created_at?: string;
    coords?: { lat: number; lng: number } | null;
  },
  pool: Complaint[],
): DuplicateCandidate[] {
  return pool
    .map((existing) => scoreDuplicatePair(target, existing))
    .filter((item): item is DuplicateCandidate => item !== null)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 5);
}
