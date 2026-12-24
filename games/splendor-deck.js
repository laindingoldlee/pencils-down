'use strict';

// Base set. Each six-digit group is prestige, then the five printed costs
// in white, blue, green, red, black order. Rows run in that same bonus order.
// Checked against the photographed inventory at github.com/anicolao/splendor
// and the independently ordered list at github.com/nerdvana-ro/splendor-tools.
const rows = [
  [
    '003000 100400 000021 002002 031001 002201 001111 001211',
    '000003 100040 010002 000202 001310 010220 010111 010121',
    '000030 100004 021000 002020 013100 001022 011011 011012',
    '030000 140000 002100 020020 010013 020102 011101 021101',
    '000300 104000 000210 020200 000131 022010 011110 012110'
  ],
  [
    '200050 360000 200053 200142 100322 123030',
    '205000 306000 253000 220014 102230 102303',
    '200500 300600 205300 242001 123002 130230',
    '200005 300060 230005 214200 120023 103023',
    '250000 300006 200530 201420 132200 130302'
  ],
  [
    '400007 430036 303353 530007',
    '470000 463003 330335 573000',
    '407000 436300 353033 507300',
    '400700 403630 335303 500730',
    '400070 400363 333530 500073'
  ]
];
const cards = rows.map((tier, level) => tier.flatMap((row, color) =>
  row.split(' ').map((group, index) => ({
    id: 100 * (level + 1) + 10 * color + index, level, color,
    points: Number(group[0]), cost: Array.from(group.slice(1), Number)
  }))
));

// Each adjacent pair and each consecutive triple on the five-colour wheel.
const nobles = Array.from({length: 10}, (_, id) => ({
  id, points: 3, cost: Array.from({length: 5}, (_, color) =>
    (color - id % 5 + 5) % 5 < (id < 5 ? 2 : 3) ? (id < 5 ? 4 : 3) : 0)
}));
module.exports = { cards, nobles };
