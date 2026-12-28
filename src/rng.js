// Borland C++ 3.1 rand() reproduction.
//
// Borland's rand() / srand() use a 32-bit linear-congruential generator:
//   seed = seed * 0x015A4E35 + 1
//   rand() returns (seed >> 16) & 0x7FFF
// This helper implements that recurrence and is retained as a reference.
// Current gameplay rolls in states/play.js use Math.random(), not this class.
// Matching DOS outcomes would also require a verified starting RNG state,
// matching draw order and range mapping, and matching gameplay rules.
//
// This helper defaults to seed 1. The original game's seeding has not been
// verified: DOS get-time calls alone do not establish how srand was used.

const A = 0x015A4E35;

export class Rand {
  constructor(seed = 1) {
    this.seed = seed >>> 0;
  }

  next() {
    // 32-bit unsigned multiply-add. JS bit-ops are 32-bit signed; use
    // Math.imul for the low 32 bits of a 32x32 multiply.
    const lo = Math.imul(this.seed, A) >>> 0;
    this.seed = (lo + 1) >>> 0;
    return (this.seed >>> 16) & 0x7FFF;
  }

  // Borland's rand() % n is uniform-ish but biased; reproduce verbatim.
  range(n) { return this.next() % n; }
}
