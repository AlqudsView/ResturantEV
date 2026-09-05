// The DISC scoring engine — the heart of the assessment. Pure and deterministic so
// it can be unit-tested without a database. The SQL function submit_disc_assessment
// (db/migrations/013) mirrors this exactly; these are the proven reference rules.
//
// Rules:
//   - Each tetrad: the "most like me" type earns +2, the "least like me" type −1.
//   - Over N tetrads a type's raw score ranges from −N (least every time) to +2N.
//   - Normalize each type to 0..100 via (raw − min) / span, min = −N, span = 3N.
//   - Primary/secondary = the two highest raw scores; ties break by letter (C<D<I<S),
//     matching the SQL `order by raw desc, code`.
//   - A validity item makes the result unreliable if a social-desirability item is
//     strongly endorsed (>=4) or an honesty item is strongly denied (<=2).

import type { DiscType } from "./disc";

// Local copy of the type list keeps this engine free of runtime imports, so it loads
// standalone under `node --test` and is safe to import from anywhere in the app.
const DISC_TYPES: DiscType[] = ["D", "I", "S", "C"];

export type TetradPick = { mostType: DiscType; leastType: DiscType };
export type ValidityAnswer = { role: "social_desirability" | "honesty"; score: number };

export type DiscProfile = {
  raw: Record<DiscType, number>;
  scores: Record<DiscType, number>; // normalized 0..100, one decimal
  primary: DiscType;
  secondary: DiscType;
  reliable: boolean;
};

function emptyTotals(): Record<DiscType, number> {
  return { D: 0, I: 0, S: 0, C: 0 };
}

export function scoreDisc(
  picks: TetradPick[],
  validity: ValidityAnswer[] = []
): DiscProfile {
  const n = picks.length;
  const raw = emptyTotals();

  for (const pick of picks) {
    raw[pick.mostType] += 2;
    raw[pick.leastType] -= 1;
  }

  const min = -n;
  const span = 3 * n || 1; // guard against division by zero on an empty set
  const scores = emptyTotals();
  for (const type of DISC_TYPES) {
    const normalized = ((raw[type] - min) / span) * 100;
    scores[type] = Math.round(Math.max(0, Math.min(100, normalized)) * 10) / 10;
  }

  // Rank by raw desc, then by letter ascending (C, D, I, S) to mirror the SQL.
  const ranked = [...DISC_TYPES].sort(
    (a, b) => raw[b] - raw[a] || (a < b ? -1 : a > b ? 1 : 0)
  );

  const reliable = !validity.some(
    (item) =>
      (item.role === "social_desirability" && item.score >= 4) ||
      (item.role === "honesty" && item.score <= 2)
  );

  return {
    raw,
    scores,
    primary: ranked[0],
    secondary: ranked[1],
    reliable
  };
}
