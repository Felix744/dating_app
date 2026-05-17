// ── Types ─────────────────────────────────────────────────────────────────────

export type RankableProfile = {
  interests: string[];
  latitude: number | null;
  longitude: number | null;
  last_seen: string | null;
  elo_score: number | null;
};

export type RankingContext = {
  myInterests: string[];
  myLat: number | null;
  myLon: number | null;
  myElo: number;
};

// ── 1. Jaccard interest similarity (0 – 1) ────────────────────────────────────
// Measures the overlap between two interest arrays.
// score = |intersection| / |union|

export function jaccardScore(a: string[], b: string[]): number {
  if (!a.length && !b.length) return 0;
  const setA = new Set(a.map(s => s.toLowerCase()));
  const intersection = b.filter(i => setA.has(i.toLowerCase())).length;
  const union = new Set([...a, ...b].map(s => s.toLowerCase())).size;
  return union === 0 ? 0 : intersection / union;
}

// ── 2. Haversine distance (km) ────────────────────────────────────────────────
// Great-circle distance between two lat/lon points.

export function haversineKm(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// Converts km distance → 0–1 score. Decays to ~0.5 at 50 km, ~0.1 at 200 km.
export function proximityScore(distKm: number): number {
  return 1 / (1 + distKm / 50);
}

// ── 3. Activity recency (0 – 1) ───────────────────────────────────────────────
// Exponential decay: 1.0 now → ~0.5 at 24 h → ~0.1 at 72 h.

export function activityScore(lastSeen: string | null): number {
  if (!lastSeen) return 0.1;
  const hoursAgo = (Date.now() - new Date(lastSeen).getTime()) / 3_600_000;
  return Math.exp(-0.01 * hoursAgo);
}

// ── 4. Elo score normalised (0 – 1) ──────────────────────────────────────────
// Sigmoid centred at 1200 (the default starting Elo).
// A profile at 1200 scores 0.5; at 1600 scores ~0.85; at 800 scores ~0.15.

export function eloScore(elo: number): number {
  return 1 / (1 + Math.exp(-(elo - 1200) / 200));
}

// ── 5. Composite ranking ──────────────────────────────────────────────────────

const WEIGHTS = {
  interest:  0.30,
  proximity: 0.25,
  activity:  0.25,
  elo:       0.20,
} as const;

export function compositeScore(
  profile: RankableProfile,
  ctx: RankingContext,
): number {
  const interest = jaccardScore(profile.interests ?? [], ctx.myInterests);

  // Fall back to neutral 0.5 when either party has no coordinates
  let proximity = 0.5;
  if (profile.latitude && profile.longitude && ctx.myLat && ctx.myLon) {
    const km = haversineKm(ctx.myLat, ctx.myLon, profile.latitude, profile.longitude);
    proximity = proximityScore(km);
  }

  const activity = activityScore(profile.last_seen);
  const elo      = eloScore(profile.elo_score ?? 1200);

  return (
    WEIGHTS.interest  * interest  +
    WEIGHTS.proximity * proximity +
    WEIGHTS.activity  * activity  +
    WEIGHTS.elo       * elo
  );
}

export function rankProfiles<T extends RankableProfile>(
  profiles: T[],
  ctx: RankingContext,
): T[] {
  return [...profiles].sort(
    (a, b) => compositeScore(b, ctx) - compositeScore(a, ctx),
  );
}

// ── 6. Elo update (called on like) ───────────────────────────────────────────
// Standard Elo formula with K = 32.
// Getting liked by a high-Elo user earns more points than from a low-Elo user.

const ELO_K = 32;

export function computeEloGain(likerElo: number, likedElo: number): number {
  const expected = 1 / (1 + 10 ** ((likerElo - likedElo) / 400));
  // actual = 1 (a like happened)
  return Math.round(ELO_K * (1 - expected));
}
