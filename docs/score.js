/* Big 2 scoring. A round is {winner: seat, cards: [cards left per seat], sf: [straight flushes per seat], quads: [four of a kinds per seat]} */
const Big2 = {
  SF: 10,
  QUADS: 5,
  // Points a hand is worth when `n` cards are left in it.
  value(n) { return n >= 13 ? n * 3 : n >= 10 ? n * 2 : n; },
  // Every pair of players settles the difference between their hands, so each round adds up to zero.
  round(r) {
    const v = r.cards.map((n, i) => i === r.winner ? 0 : this.value(n));
    const bonus = v.map((_, i) => this.SF * r.sf[i] + this.QUADS * r.quads[i]);
    const sum = a => a.reduce((x, y) => x + y, 0), N = v.length, V = sum(v), B = sum(bonus);
    return v.map((x, i) => (V - N * x) + (N * bonus[i] - B));
  },
  totals(rounds, n) {
    const t = Array(n).fill(0);
    for (const r of rounds) this.round(r).forEach((p, i) => t[i] += p);
    return t;
  }
};
if (typeof module !== 'undefined') module.exports = Big2;
