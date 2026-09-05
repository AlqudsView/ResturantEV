import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreDisc, type TetradPick } from "./disc-score.ts";
import type { DiscType } from "./disc";

// Helper: build N tetrads where one type is always "most" and another always "least".
function constantPicks(most: DiscType, least: DiscType, n: number): TetradPick[] {
  return Array.from({ length: n }, () => ({ mostType: most, leastType: least }));
}

test("a type chosen 'most' every time normalizes to 100, 'least' every time to 0", () => {
  const profile = scoreDisc(constantPicks("D", "I", 22));
  assert.equal(profile.raw.D, 44); // +2 * 22
  assert.equal(profile.raw.I, -22); // -1 * 22
  assert.equal(profile.scores.D, 100);
  assert.equal(profile.scores.I, 0);
  assert.equal(profile.primary, "D");
});

test("untouched types land at the neutral midpoint", () => {
  const profile = scoreDisc(constantPicks("D", "I", 22));
  // raw 0 -> (0 - (-22)) / 66 * 100 = 33.3
  assert.equal(profile.scores.S, 33.3);
  assert.equal(profile.scores.C, 33.3);
});

test("primary and secondary follow raw rank", () => {
  // D most x10, C most x12; I least x12, S least x10
  const picks: TetradPick[] = [
    ...Array.from({ length: 10 }, () => ({ mostType: "D" as const, leastType: "I" as const })),
    ...Array.from({ length: 12 }, () => ({ mostType: "C" as const, leastType: "S" as const }))
  ];
  const profile = scoreDisc(picks);
  // raw: C = 24, D = 20, I = -12, S = -12
  assert.equal(profile.raw.C, 24);
  assert.equal(profile.raw.D, 20);
  assert.equal(profile.primary, "C");
  assert.equal(profile.secondary, "D");
});

test("ties break by letter order C < D < I < S", () => {
  // Rotating picks so every type nets the same raw score.
  const picks: TetradPick[] = [
    { mostType: "D", leastType: "I" },
    { mostType: "I", leastType: "S" },
    { mostType: "S", leastType: "C" },
    { mostType: "C", leastType: "D" }
  ];
  const profile = scoreDisc(picks);
  assert.equal(profile.raw.D, 1);
  assert.equal(profile.raw.I, 1);
  assert.equal(profile.raw.S, 1);
  assert.equal(profile.raw.C, 1);
  assert.equal(profile.primary, "C"); // tie -> earliest letter
  assert.equal(profile.secondary, "D");
});

test("all normalized scores stay within 0..100", () => {
  const profile = scoreDisc(constantPicks("S", "C", 22));
  for (const value of Object.values(profile.scores)) {
    assert.ok(value >= 0 && value <= 100, `out of range: ${value}`);
  }
});

test("normalization is independent of tetrad count (not hardcoded to 22)", () => {
  // Same pattern, different N, must still produce 100 / 0.
  const small = scoreDisc(constantPicks("C", "S", 10));
  assert.equal(small.scores.C, 100);
  assert.equal(small.scores.S, 0);
});

test("validity: strong social-desirability endorsement flags unreliable", () => {
  const profile = scoreDisc(constantPicks("D", "I", 22), [
    { role: "social_desirability", score: 5 }
  ]);
  assert.equal(profile.reliable, false);
});

test("validity: strong denial of an honesty item flags unreliable", () => {
  const profile = scoreDisc(constantPicks("D", "I", 22), [
    { role: "honesty", score: 1 }
  ]);
  assert.equal(profile.reliable, false);
});

test("validity: honest, moderate answers remain reliable", () => {
  const profile = scoreDisc(constantPicks("D", "I", 22), [
    { role: "social_desirability", score: 2 },
    { role: "honesty", score: 4 },
    { role: "honesty", score: 3 }
  ]);
  assert.equal(profile.reliable, true);
});

test("empty submission does not throw or divide by zero", () => {
  const profile = scoreDisc([]);
  assert.ok(Number.isFinite(profile.scores.D));
  assert.equal(profile.scores.D, 0);
});
