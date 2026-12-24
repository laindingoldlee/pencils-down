'use strict';
// Pure calculations shared by the preview, practice opponents and server.
(function () {
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const zero = () => [0, 0, 0, 0, 0, 0];
  const owed = (p, card) => card.cost.map((n, i) => Math.max(0, n - p.bonus[i]));
  const payment = (p, card) => {
    const cost = owed(p, card);
    const gems = cost.map((n, i) => Math.min(n, p.chips[i]));
    return gems.concat(sum(cost) - sum(gems));
  };
  const canBuy = (p, card) => payment(p, card)[5] <= p.chips[5];
  const qualifies = (p, noble) => noble.cost.every((n, i) => p.bonus[i] >= n);
  function takes(bank) {
    const colors = [0, 1, 2, 3, 4].filter(i => bank[i]);
    const options = colors.filter(i => bank[i] >= 4).map(i => [i, i]);
    if (colors.length <= 3) {
      if (colors.length) options.push(colors);
    } else {
      for (const a of colors) for (const b of colors) for (const c of colors) {
        if (a < b && b < c) options.push([a, b, c]);
      }
    }
    return options;
  }
  const rules = { sum, zero, owed, payment, canBuy, qualifies, takes };
  if (typeof module !== 'undefined') module.exports = rules;
  else window.SplendorRules = rules;
})();
