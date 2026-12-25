import { table, colors } from './table.js';
const axes = {
  first: [5, 4],
  last: [5, 4],
  places: [4, 2],
  roles: [4, 2],
  events: [4, 3],
  pacts: [3, 3],
  relics: [4, 2],
};
const symName = { 智: '智慧', 犧: '犧牲', 契: '契約' };
const res = { b: '肉身', s: '靈魂', m: '記憶', z: '罪業' };
const category = { A: '資源', B: '詛咒', C: '干涉', D: '防護', E: '禁忌', F: '攻擊' };
function art(type, id, cls = '') {
  const [w, h] = axes[type];
  return (
    '<span class="mo-art ' +
    cls +
    '" style="background-image:url(/games/moira/art/' +
    type +
    '.webp);background-size:' +
    w * 100 +
    '% ' +
    h * 100 +
    '%;background-position:' +
    ((id % w) * 100) / (w - 1) +
    '% ' +
    (Math.floor(id / w) * 100) / (h - 1) +
    '%"></span>'
  );
}
const portrait = (c) => art(c % 40 < 20 ? 'first' : 'last', c % 20);
const lines = (a) => a.filter(Boolean).join('　');
const medal = (s) => '<span class="mo-seal s' + s + '">' + s + '</span>';
const symbols = (s) => [...s].map(medal).join('');
const sigil =
  '<svg width="46" height="46" viewBox="0 0 48 48" fill="none" stroke="currentColor"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="15"/><path d="M24 0l4 19 16 5-16 5-4 19-4-19-16-5 16-5z" fill="#a36a38"/><path d="M24 13l5 11-5 11-5-11z" fill="#ffdb8f"/></svg>';
function border() {
  const leaf =
    '<path d="M2 57Q-1 25 11 22Q25 16 22 30Q18 19 13 30Q7 40 15 11Q37 4 34 19Q48 1 18 7Q3 15 2 2Q17 3 7 8M14 9Q22 -2 62 2Q39 10 36 4Q22 16 14 9Z"/><path d="M4 45q5-17 9-1-6-3-9 1M27 4q13 1 13 9Q27 12 27 4"/><circle cx="10" cy="10" r="3"/>';
  return (
    '<svg class="mo-filigree" viewBox="0 0 200 320" preserveAspectRatio="none"><rect x="9" y="9" width="182" height="302" rx="6" fill="none"/>' +
    [0, 1, 2, 3]
      .map(
        (k) =>
          '<g transform="translate(' +
          (k % 2 ? 191 : 9) +
          ' ' +
          (k > 1 ? 311 : 9) +
          ') scale(' +
          (k % 2 ? -1 : 1) +
          ' ' +
          (k > 1 ? -1 : 1) +
          ')">' +
          leaf +
          '</g>'
      )
      .join('') +
    '</svg>'
  );
}
const trim = border();
const rules = [
  [
    '第一次下冥界',
    '每輪先看事件，再抽兩張牌。交涉時可以交易或締約。全員準備好後，暗置兩項行動和目標。例如先編織一張「契」，再探索極樂淨土。經過一次輪末後，下輪再用命運區的「契」和手牌的「契」挑戰試煉。',
  ],
  [
    '結算次序',
    '每次一起揭示一項行動。同級從起始玩家順時針結算。防護最先，其次是資源、編織、休整和冥想，再來是干涉、詛咒與攻擊，最後依序探索、地盤試煉、終極試煉。每項在結算時再次檢查資格。',
  ],
  [
    '手牌與命運區',
    '手牌可發動、編織或獻祭。命運區上限五張，只能獻祭。需要符號時，至少獻祭一張命運區牌，其餘可用手牌。尚未結算的暗置牌不可被棄置或獻祭。獻祭不觸發技能或罪業。輪末手牌上限七張。牌庫抽完會重洗所有個人棄牌。',
  ],
  [
    '死亡、迷失、空殼',
    '肉身歸零即為亡者，免疫肉身傷害，只有可復生的效果才能恢復肉身。記憶歸零即迷失，角色技能失效，休整無法解救。靈魂歸零即空殼，可以執行不用靈魂的行動。三種狀態可並存，沒有人出局。',
  ],
  [
    '探索與神器',
    '任何地盤都可以直接前往。門檻只在入境時檢查，試煉另耗一個行動。每人每處只能完成一次，先完成者可取得仍在場的神器。最多持有三件，封印中的神器不能使用，也不計入資格。',
  ],
  [
    '談判與違約',
    '交涉建議 90 秒，所有人按準備後才進入暗置。每輪最多締結一份，同時最多兩份有效契約，未締結最多三張。違約增加 3 罪業並失 2 靈魂，不足時改扣記憶，守約者抽兩張。神器只能透過契約交易。',
  ],
  [
    '審判與防護',
    '指控付 1 靈魂，辯護棄 1 手牌，也可棄權。指控較多時受審者失 2 靈魂，指控者各抽一張。否則受審者減 2 罪業，辯護者各恢復 1 靈魂。防護卡須預先暗置。被干涉而未能行動，每輪最多補抽一張。',
  ],
  [
    '冥界侵蝕',
    '輪末先恢復地盤資源、處理到期契約，再侵蝕。第 4 輪起每輪失 1 靈魂，第 7 輪起加失 1 記憶，第 10 輪起再失 1 肉身。罪業達 10 額外失 1 記憶。侵蝕無法防禦。',
  ],
  [
    '走過生死之門',
    '最晚第 11 輪符合路線資格並支付代價，取得兩層屏障。維持資格到下一輪侵蝕後才獲勝。屏障在一般防護後抵銷敵對效果，無法阻擋事件、侵蝕、自己的代價或違約。中斷即返回入口。同輪完成由當輪起始順序決定。第 12 輪無人成功則全員失敗。',
  ],
];
export default function create(H) {
  const { cards, roles, places, relics, events } = H.catalog.moira;
  const revisedPacts = H.catalog.moira.pacts.map((d, i) => ({
    ...d,
    name: (d.fate ? '命運・' : '普通・') + d.name,
    text:
      d.text +
      [
        '',
        '若當輪已達成，下輪交涉時履約。',
        '最快下輪交涉時可還款。',
        '',
        '若當輪已達成，下輪交涉時履約。',
        '到期時若未實際分擔肉身傷害，雙方無獎無罰，也不計履約。',
      ][i],
  }));
  const revisedPaths = H.catalog.moira.paths.map((d, i) =>
    i
      ? d
      : {
          ...d,
          text: '罪業 0、肉身 ≥ 5、記憶 ≥ 3、極樂淨土印記、與至少兩位不同旅人履行命運契約',
        }
  );
  const seek = '花 1 行動抽 2 張契約，私下選 1 張，其餘放回牌庫底。未締結上限 2 張，超出時自行選擇棄牌。';
  const revisedRules = [
    [
      '尋求契約・優先 2',
      '起手沒有契約。' +
        seek +
        '交涉時締約免費，最快下一輪履約。借貸不能當輪還款，渡河及共同試煉若當輪達成，於下輪交涉時履約。',
    ],
    [
      '命運契約與救贖',
      '只有不侵之誓、共同試煉、血之盟約計入救贖，須與至少兩位不同旅人履約。血之盟約若未實際分擔傷害，到期無獎無罰。普通契約照常給予獎勵與履約標記，可用於冥河。',
    ],
    ...rules.map(([n, t]) => [
      n,
      t.replace('未締結最多三張', '未締結最多兩張').replace('休整和冥想', '休整、冥想和尋求契約'),
    ]),
  ];
  let pacts, paths, modern;
  const progress = (p) =>
    '命運契約對象 ' +
    p.partners.length +
    ' 人（需 2 人）' +
    (p.partners.length ? '・' + p.partners.map((i) => role(v.P[i])).join('、') : '');
  const face = (c) => cards[c % 40],
    pact = (c) => pacts[c % 6],
    esc = H.esc;
  const loc = (x) => (x === -1 ? '冥界入口' : x === 8 ? '生死之門' : places[x].name);
  const role = (p) => roles[p.role].name;
  const player = (p) => esc(H.nameOf(p.pid));
  const btn = (op, txt, k = '', cls = '', disabled = false) =>
    '<button type="button" data-act="mo-' +
    op +
    '" data-k="' +
    esc(k) +
    '" class="' +
    cls +
    '" ' +
    (disabled ? 'disabled' : '') +
    '>' +
    txt +
    '</button>';
  const back = (txt, op) =>
    '<div class="mo-heading"><h2>' + txt + '</h2>' + btn(op || 'close', '關閉 ×', '', 'mo-text') + '</div>';
  const hint = (s) => '<p class="mo-hint">' + s + '</p>';
  const fact = (label, val) =>
    '<div class="mo-fact"><strong>' + label + '</strong><div>' + val + '</div></div>';
  const select = (key, opts) =>
    '<select aria-label="' +
    key +
    '" data-field="' +
    key +
    '">' +
    opts
      .map(
        ([v, t]) =>
          '<option value="' +
          v +
          '" ' +
          (String(form[key]) === String(v) ? 'selected' : '') +
          '>' +
          t +
          '</option>'
      )
      .join('') +
    '</select>';
  const link = (k, s) => btn('page', s, k, 'mo-tag');
  const cap = (title, body) => '<h3>' + title + '</h3>' + body;
  let root,
    scene,
    host,
    modal = '',
    form = {},
    v,
    me,
    slot = 0,
    chosen = [null, null],
    prev = '',
    filter = 'go',
    book = 'rules',
    forceFlat = false;
  const phase = () =>
    ({
      talk: '交涉',
      plan: '命運暗置',
      event: '命運揭示',
      act: v.slot ? '第二行動' : '第一行動',
      end: '冥界結算',
      over: '終局',
    })[v.phase];
  const stats = (p) =>
    '<div class="mo-stats">' +
    Object.keys(res)
      .map(
        (k) => '<span class="mo-' + k + '" title="' + res[k] + '">' + res[k] + ' <b>' + p[k] + '</b></span>'
      )
      .join('') +
    '</div>';
  const status = (p) =>
    lines([
      !p.b && '亡者',
      !p.s && '空殼',
      !p.m && '迷失者',
      p.silent && '沉默',
      p.final && paths[p.final.path].name + '・屏障 ' + p.final.hp,
    ]);
  function panel(type, i, name, label = '') {
    return (
      '<div class="mo-tarot mo-large">' +
      art(type, i) +
      trim +
      '<span class="mo-caption">' +
      name +
      '</span>' +
      (label ? '<span class="mo-top">' + label + '</span>' : '') +
      '</div>'
    );
  }
  function card(c, mini = false, mark = '') {
    const f = face(c),
      index = chosen.findIndex((a) => a?.c === c);
    return btn(
      'page',
      portrait(c) +
        trim +
        medal(mark || f.sym) +
        '<span class="mo-caption">' +
        f.name +
        '</span>' +
        (index < 0 ? '' : '<span class="mo-picked">' + (index ? 'Ⅱ' : 'Ⅰ') + '</span>'),
      'card:' + c,
      'mo-tarot' + (mini ? ' mo-mini' : '') + (index >= 0 ? ' chosen' : '')
    );
  }
  function roster() {
    return v.P.map((p) =>
      btn(
        'page',
        '<span class="mo-id">' +
          art('roles', p.role) +
          '<i></i></span><span class="mo-human"><b>' +
          player(p) +
          (p === me ? '・你' : '') +
          '</b><small>' +
          role(p) +
          '</small></span>' +
          '<span class="mo-dot">' +
          (v.first === p.i ? '先手' : '') +
          (p.ready && ['plan', 'talk'].includes(v.kind) ? ' ✓' : '') +
          '</span>' +
          stats(p) +
          '<small class="mo-loc">' +
          loc(p.loc) +
          '　印 ' +
          p.marks.length +
          '　約 ' +
          p.done +
          '</small>' +
          (status(p) ? '<small class="mo-state">' + status(p) + '</small>' : ''),
        'player:' + p.i,
        'mo-seat' + (p === me ? ' mine' : '')
      ).replace('class="mo-seat', 'style="--seat:' + colors[p.i] + '" class="mo-seat')
    ).join('');
  }
  function details(p) {
    const r = roles[p.role];
    return (
      back(player(p) + '　' + role(p)) +
      '<div class="mo-split">' +
      panel('roles', p.role, r.name) +
      '<div>' +
      stats(p) +
      fact('所在', loc(p.loc) + '　' + status(p)) +
      fact('被動', r.passive) +
      fact('主動', '優先 ' + r.priority + '・' + r.text) +
      fact(
        '經歷',
        lines([p.dead && '曾死亡', p.lost && '曾迷失', p.stayed && '極樂輪末', '履約 ' + p.done])
      ) +
      (modern ? fact('救贖', progress(p)) : '') +
      fact('手牌', p.handSize + ' 張普通卡、' + p.contracts + ' 張契約卡') +
      '</div></div>' +
      fact(
        '神器',
        p.art
          .map((i) => link('item:' + i, relics[i].name + (v.items[i].seal >= v.round ? '・封印' : '')))
          .join('') || '無'
      ) +
      fact('印記', p.marks.map((i) => link('place:' + i, loc(i))).join('') || '無') +
      fact(
        '狀態',
        lines([
          ...Object.keys(p.hex).map(
            (id) => cards.find((f) => f.id === id).name + ' 至第 ' + p.hex[id] + ' 輪'
          ),
          p.armor && '護甲 ' + p.armor,
          p.ban >= v.round && '至第 ' + p.ban + ' 輪禁止開始終極試煉',
          ...Object.keys(p.sh)
            .filter((id) => id[0] === 'D')
            .map((id) => cards.find((f) => f.id === id).name),
        ]) || '無'
      ) +
      cap(
        '命運區　' + p.fate.length + ' / 5',
        '<div class="mo-collection">' + p.fate.map((c) => card(c, true, p.sign[c])).join('') + '</div>'
      ) +
      cap('個人棄牌　' + p.bin.length, p.bin.map((c) => link('card:' + c, face(c).name)).join('') || '無') +
      contracts(p)
    );
  }
  function actionButtons(test) {
    if (!v.menus) return '';
    return (
      '<div class="mo-list">' +
      v.menus[slot]
        .map((a, i) => {
          if (!test(a)) return '';
          const other = chosen[1 - slot];
          const dup =
            other &&
            ((other.c != null && a.c === other.c) ||
              (a.k === 'role' && other.k === 'role') ||
              (a.item != null && a.item === other.item));
          const land = places[a.x];
          let detail = '';
          if (a.k === 'go') {
            const costs = lines([land.s && land.s + ' 靈魂', land.m && land.m + ' 記憶']) || '免費';
            detail =
              '<span class="mo-cost">' +
              (me.loc === a.x ? '目前所在' : v.gates[a.x] ? '符合門檻' : land.gate) +
              '・' +
              costs +
              '</span>';
          }
          if (a.k === 'trial') detail = '<span class="mo-cost">' + land.sym + '・' + land.trial + '</span>';
          return btn('set', '<small>' + a.pr + '</small> ' + a.label + detail, i, 'mo-action', !!dup);
        })
        .join('') +
      '</div>'
    );
  }
  function cardPage(c) {
    const f = face(c);
    return (
      back('普通卡・' + f.id) +
      '<div class="mo-split">' +
      panel(c % 40 < 20 ? 'first' : 'last', c % 20, f.name, medal(f.sym)) +
      '<div><h2>' +
      f.name +
      '</h2>' +
      hint(category[f.id[0]] + '　優先 ' + f.priority + '　' + symName[f.sym]) +
      '<p>' +
      f.text +
      '</p>' +
      (v.hand?.includes(c) && v.menus
        ? cap(
            '安排第' + (slot ? '二' : '一') + '行動',
            actionButtons((a) => a.c === c)
          )
        : '') +
      '</div></div>'
    );
  }
  function placePage(i) {
    const l = places[i],
      holder = v.P.find((p) => p.art.includes(i));
    const cost =
      lines([l.s && l.s + ' 靈魂', l.m && l.m + ' 記憶', !i && !v.event && '另付 1 靈魂']) || '免費';
    return (
      back('冥界地盤・' + l.name) +
      '<div class="mo-split">' +
      panel('places', i, l.name) +
      '<div>' +
      fact('入境', l.gate + '　' + cost) +
      fact('地盤', l.aura) +
      fact('試煉', symbols(l.sym) + ' ' + l.trial) +
      fact(
        '神器',
        link('item:' + i, relics[i].name) +
          (holder ? '由 ' + role(holder) + ' 持有' : v.items[i].back > v.round ? '下輪開放' : '可取得')
      ) +
      fact(
        '旅人',
        v.P.filter((p) => p.loc === i)
          .map(player)
          .join('、') || '無'
      ) +
      (me
        ? hint((v.gates[i] ? '目前符合門檻' : '目前未達門檻') + (me.marks.includes(i) ? '・已有印記' : ''))
        : '') +
      '</div></div>' +
      actionButtons(
        (a) => a.x === i && (['go', 'trial'].includes(a.k) || (a.k === 'role' && me.role === 6))
      )
    );
  }
  function pathPage(header = true) {
    return (
      (header ? back('生死之門') : '') +
      hint('三條路線都需要至少一件未封印神器。最晚第 11 輪出發，維持資格至下一輪侵蝕後。') +
      paths
        .map(
          (p, i) =>
            '<div class="mo-route">' +
            panel('pacts', 6 + i, p.name) +
            '<div><h3>' +
            p.name +
            '　' +
            (v.qualified?.[i] ? '已達門檻' : '') +
            '</h3><p>' +
            p.text +
            (modern && !i && me ? '<br>' + progress(me) : '') +
            '</p>' +
            symbols(p.sym) +
            '　' +
            p.s +
            ' 靈魂' +
            actionButtons((a) => a.k === 'final' && a.x === i) +
            '</div></div>'
        )
        .join('')
    );
  }
  function single(type, i) {
    const x = type === 'item' ? relics[i] : type === 'event' ? events[i] : pacts[i];
    const info = v.items[i];
    return (
      back(x.name) +
      '<div class="mo-split">' +
      panel(type === 'item' ? 'relics' : type === 'event' ? 'events' : 'pacts', i, x.name) +
      '<div><h2>' +
      x.name +
      '</h2>' +
      '<p>' +
      x.text +
      '</p>' +
      (x.reward ? fact('履約', x.reward) : '') +
      (type === 'item'
        ? fact('來源', link('place:' + i, loc(i))) +
          hint(
            lines([
              x.priority ? '優先 ' + x.priority : '免費',
              info.seal >= v.round && '封印至第 ' + info.seal + ' 輪末',
              info.spent && '本場已使用',
              info.used === v.round && '本輪已使用',
            ])
          ) +
          actionButtons((a) => a.item === i)
        : '') +
      '</div></div>'
    );
  }
  function contracts(p) {
    const arr = v.bonds.filter((b) => !p || [b.a, b.t].includes(p.i));
    if (!arr.length) return '';
    return cap(
      '有效契約',
      arr
        .map(
          (b) =>
            '<div class="mo-bond">' +
            link('pact:' + b.type, pact(b.id).name) +
            ' ' +
            role(v.P[b.a]) +
            ' → ' +
            role(v.P[b.t]) +
            '・第 ' +
            b.due +
            ' 輪到期' +
            (b.met ? '・條件達成，待履約' : '') +
            (b.shared ? '・已分擔傷害' : '') +
            (b.sym ? '・' + b.sym : '') +
            (b.type === 3 ? '・' + relics[b.item].name + ' ⇄ ' + b.n + res[b.res] : '') +
            (v.kind === 'talk' && [b.a, b.t].includes(v.me)
              ? (b.type === 2 && b.t === v.me
                  ? btn(
                      'repay',
                      modern && v.round < b.due ? '下輪可還款' : '還款',
                      b.id,
                      'mo-tag',
                      me.s < 2 || (modern && v.round < b.due)
                    )
                  : '') + btn('page', '違約', 'break:' + b.id, 'mo-text')
              : '') +
            '</div>'
        )
        .join('')
    );
  }
  function offerLine(o) {
    const c =
      o.card !== -1 && o.card != null ? '「' + face(o.card).name + '・' + face(o.card).sym + '」' : '';
    return (
      '<b>' +
      role(v.P[o.a]) +
      ' → ' +
      role(v.P[o.t]) +
      '</b><p>' +
      (o.id === -1
        ? '給予 ' +
          o.give +
          ' 靈魂 ' +
          c +
          '，索取 ' +
          o.take +
          ' 靈魂 ' +
          (o.want ? '及 1 張' + (o.want === '任' ? '任意' : o.want) + '牌' : '')
        : pact(o.id).name +
          '・' +
          pact(o.id).text +
          ' ' +
          c +
          (o.id % 6 === 3 ? relics[o.item].name + ' 交換 ' + o.n + ' ' + res[o.res] : '') +
          '　' +
          pact(o.id).reward) +
      '</p>'
    );
  }
  function offers() {
    return v.offers
      .map((o) => {
        const mine = o.a === v.me;
        const options = o.want ? v.hand.filter((c) => o.want === '任' || face(c).sym === o.want) : [-1];
        return (
          '<div class="mo-bond">' +
          offerLine(o) +
          (mine
            ? ''
            : options
                .map((c) =>
                  btn(
                    'accept',
                    '同意' + (c !== -1 ? '・交出 ' + face(c).name : ''),
                    o.num + ':' + c,
                    'mo-gold'
                  )
                )
                .join('')) +
          btn('decline', mine ? '撤回' : '拒絕', o.num) +
          '</div>'
        );
      })
      .join('');
  }
  function negotiate() {
    const hand = v.hand.map((c) => [c, face(c).name + '・' + face(c).sym]);
    const num = (n, from = 0) => Array.from({ length: n - from + 1 }, (_, i) => [from + i, from + i]);
    const id = me.signed || v.event === 6 || !v.pacts.includes(+form.id) ? -1 : Number(form.id),
      k = id % 6;
    const can = !me.signed && v.event !== 6;
    return (
      back('交涉・交易與契約') +
      offers() +
      contracts() +
      cap('向其他旅人提議', '') +
      fact(
        '對象',
        select(
          't',
          v.P.filter((p) => p !== me).map((p) => [p.i, player(p) + '・' + role(p)])
        )
      ) +
      fact(
        '方式',
        select('id', [[-1, '自願交易'], ...(can ? v.pacts.map((c) => [c, pact(c).name]) : [])])
      ) +
      (id === -1
        ? fact('交出', select('give', num(me.s)) + ' 靈魂 ' + select('card', [[-1, '不給手牌'], ...hand])) +
          fact(
            '索取',
            select('take', num(8)) +
              ' 靈魂 ' +
              select('want', [
                ['', '不要手牌'],
                ['任', '任意一張'],
                ...[...'智犧契'].map((s) => [s, symName[s] + '一張']),
              ])
          )
        : '<p>' +
          pact(id).text +
          '　' +
          pact(id).reward +
          '</p>' +
          (k === 4
            ? fact('提供', select('card', hand))
            : k === 3
              ? fact(
                  '神器',
                  select(
                    'item',
                    me.art.map((i) => [i, relics[i].name])
                  )
                ) +
                fact(
                  '交換',
                  select('n', num(10, 1)) +
                    select(
                      'res',
                      ['s', 'm', 'b'].map((s) => [s, res[s]])
                    )
                )
              : '')) +
      btn('offer', '送出提議', '', 'mo-gold', (k === 3 && !me.art.length) || (k === 4 && !hand.length)) +
      cap('手中契約', v.pacts.map((c) => link('pact:' + (c % 6), pact(c).name)).join('') || '無') +
      hint(
        '每輪最多締結一份。當雙方都確認時，契約才會生效。' +
          (modern ? '最快下輪履約，只有命運契約計入救贖。' : '')
      )
    );
  }

  function actions() {
    const types = {
      go: '探索',
      trial: '地盤試煉',
      rest: '休整／冥想',
      ...(modern && !me.final ? { pact: '尋求契約' } : {}),
      role: '角色',
      item: '神器',
      card: '發動',
      weave: '編織',
      final: '終極試煉',
    };
    let info = '';
    if (filter === 'pact')
      info =
        hint(seek + '下一輪交涉時即可提議締約。') +
        cap('手中契約', v.pacts.map((c) => link('pact:' + (c % 6), pact(c).name)).join('') || '無');
    if (filter === 'role')
      info = hint(role(me) + '・' + roles[me.role].text + (me.m && !me.silent ? '' : '（能力失效中）'));
    if (filter === 'item')
      info =
        me.art.map((i) => link('item:' + i, relics[i].name)).join('') || hint('完成地盤試煉可取得神器。');
    if (filter === 'go' || filter === 'trial')
      info = hint('點棋盤上的地盤可查看詳情。可預先安排移動後的試煉，結算時會重新檢查資格。');
    if (filter === 'final')
      info = link('paths', '檢視三條路線') + hint('須在第 11 輪以前或當輪已符合資格，才可暗置。');
    const list = actionButtons(
      (a) =>
        a.k === filter ||
        (filter === 'go' && a.k === 'home') ||
        (filter === 'rest' && ['draw', 'pass'].includes(a.k))
    );
    return (
      back('暗置第' + (slot ? '二' : '一') + '行動') +
      '<div class="mo-tabs">' +
      Object.entries(types)
        .map(([k, n]) => btn('filter', n, k, k === filter ? 'mo-gold' : ''))
        .join('') +
      '</div>' +
      info +
      (list.includes('<button') ? list : hint('目前沒有可選行動。'))
    );
  }
  function reference() {
    const sections = {
      rules: '規則',
      places: '地盤',
      cards: '普通卡',
      roles: '角色',
      relics: '神器',
      pacts: '契約',
      events: '事件',
      paths: '終極試煉',
    };
    const arr = book === 'pacts' ? pacts : H.catalog.moira[book];
    return (
      back('冥界手冊　V' + v.version) +
      '<div class="mo-tabs">' +
      Object.keys(sections)
        .map((k) => btn('book', sections[k], k, book === k ? 'mo-gold' : ''))
        .join('') +
      '</div>' +
      (book === 'rules'
        ? (modern ? revisedRules : rules).map(([n, t]) => cap(n, '<p>' + t + '</p>')).join('')
        : book === 'paths'
          ? pathPage(false)
          : book === 'places'
            ? arr
                .map((l, i) =>
                  fact(link('place:' + i, l.name), l.gate + '　' + symbols(l.sym) + ' ' + l.trial)
                )
                .join('')
            : arr
                .map(
                  (f, i) =>
                    '<div class="mo-entry">' +
                    (book === 'cards' ? portrait(i) : art(book, i)) +
                    '<div><b>' +
                    [f.id, f.name, f.sym, f.priority ? '優先 ' + f.priority : '']
                      .filter(Boolean)
                      .join('　') +
                    '</b><p>' +
                    (f.passive || '') +
                    f.text +
                    (f.reward || '') +
                    '</p></div></div>'
                )
                .join(''))
    );
  }
  function popup() {
    if (!modal) return '';
    const [type, n] = modal.split(':'),
      i = Number(n);
    switch (type) {
      case 'player':
        return details(v.P[i]);
      case 'card':
        return cardPage(i);
      case 'place':
        return placePage(i);
      case 'item':
      case 'pact':
      case 'event':
        return single(type, i);
      case 'paths':
        return pathPage();
      case 'talk':
        return negotiate();
      case 'menu':
        return actions();
      case 'guide':
        return reference();
      case 'break':
        return (
          back('主動違約') +
          '<p>增加 3 罪業，失去 2 靈魂，不足時改扣記憶。對方抽 2 牌。</p>' +
          btn('break', '確認違約', i, 'mo-gold')
        );
      case 'atlas':
        return (
          back('八處地盤') +
          '<div class="mo-collection">' +
          places.map((l, i) => btn('page', panel('places', i, l.name), 'place:' + i, 'mo-clear')).join('') +
          '</div>'
        );
      case 'room':
        return (
          back('房間　' + esc(H.st.code)) +
          '<p>返回大廳會結束本局。重新整理可用原身分接回座位。</p><div class="mo-tabs"><button data-act="copy">複製邀請連結</button>' +
          (H.isHost()
            ? '<button data-act="toRoomNow">結束並返回大廳</button>'
            : '<button data-act="leave">離開房間</button>') +
          btn('flat', forceFlat ? '使用立體棋盤' : '使用平面棋盤') +
          '</div>'
        );
      case 'log':
        return (
          back('冥界紀錄') +
          btn('export', '匯出試玩紀錄') +
          v.log
            .slice()
            .reverse()
            .map(([r, t]) => fact('第 ' + r + ' 輪', t))
            .join('')
        );
      case 'reply':
        return back('等待你的選擇') + prompt();
    }
    return '';
  }
  function prompt() {
    return (
      '<p>' +
      v.title +
      '</p><div class="mo-list">' +
      v.options.map((o, i) => btn('choice', o, i, 'mo-action')).join('') +
      '</div>'
    );
  }
  function decisions() {
    const waiting = v.P.filter((p) => !p.ready)
      .map(role)
      .join('、');
    const recent = v.log
      .slice(-3)
      .map((a) => '<div>' + a[1] + '</div>')
      .join('');
    const secret =
      (v.copy != null ? hint('面具・' + roles[v.copy].passive) : '') +
      (v.insight ? hint(v.insight) : '') +
      (v.next != null ? hint('預見下輪・' + events[v.next].name + '　' + events[v.next].text) : '');
    let content = '';
    if (v.phase === 'over') {
      const winner = v.P.find((p) => v.winners.includes(p.pid));
      content =
        '<div class="mo-victory">' +
        (winner ? panel('pacts', 6 + winner.final.path, paths[winner.final.path].name) : sigil) +
        '<h2>' +
        (winner ? player(winner) + ' 重返人間' : '全員留在冥界') +
        '</h2>' +
        (H.isHost()
          ? '<button class="mo-gold" data-act="again">再玩一局</button> <button data-act="toRoomNow">返回大廳</button>'
          : '') +
        btn('export', '匯出紀錄') +
        '</div>';
    } else if (!me) content = hint('你正在旁觀本局。');
    else if (v.kind === 'reveal') {
      content =
        hint('同時揭示・依下列順序結算') +
        v.reveal.map((a) => fact(a.pr + ' ' + role(v.P[a.i]), a.label)).join('') +
        (v.options ? btn('choice', '繼續結算', 0, 'mo-gold mo-full') : hint('等待其他旅人'));
    } else if (v.options) content = btn('page', '回應選擇', 'reply', 'mo-gold') + prompt();
    else if (v.kind === 'talk') {
      const incoming = v.offers.filter((o) => o.t === me.i).length;
      content =
        '<p>交換手牌與靈魂，或與一位旅人締結契約。</p>' +
        (v.pacts.length
          ? v.pacts
              .map((c) =>
                btn(
                  'page',
                  art('pacts', c % 6) + '<span>契約<em>' + pact(c).name + '</em></span>',
                  'pact:' + (c % 6),
                  'mo-agreement'
                )
              )
              .join('')
          : hint(
              modern && !me.final
                ? '暗置時選「尋求契約」，抽 2 留 1。下輪可提議締約。'
                : '沒有未締結的契約。'
            )) +
        btn(
          'page',
          incoming ? '查看提議（' + incoming + '）' : '交易與締約',
          'talk',
          'mo-full' + (incoming ? ' mo-gold' : '')
        ) +
        btn(
          'ready',
          me.ready ? '取消準備' : '完成交涉　→',
          '',
          'mo-full' + (incoming || me.ready ? '' : ' mo-gold')
        ) +
        hint(me.ready ? '等待 ' + waiting : '全員準備後進入暗置。');
    } else if (v.kind === 'plan') {
      const slots = v.menus ? chosen : v.plan;
      content =
        [0, 1]
          .map((i) =>
            btn(
              'slot',
              '<small>' +
                (i ? 'Ⅱ' : 'Ⅰ') +
                '</small> ' +
                (slots[i]?.label || '選擇第' + (i ? '二' : '一') + '行動'),
              i,
              'mo-full mo-slot ' + (i === slot ? 'active' : ''),
              !v.menus
            )
          )
          .join('') +
        (v.menus
          ? btn(
              'commit',
              '封存兩項行動',
              '',
              'mo-full mo-gold',
              chosen.some((x) => !x)
            ) + hint('可直接點手牌或地盤安排。')
          : hint('已封存。等待 ' + waiting));
    } else
      content =
        hint('等待 ' + waiting + ' 選擇。') + v.reveal.map((a) => fact(role(v.P[a.i]), a.label)).join('');
    return (
      '<div class="mo-heading"><h2>' +
      phase() +
      '</h2><span class="mo-clock"></span></div>' +
      secret +
      content +
      '<div class="mo-recent">' +
      recent +
      '</div>'
    );
  }
  function flatboard() {
    return places
      .map((l, i) =>
        btn(
          'page',
          art('places', i) +
            '<b>' +
            l.name +
            '</b><small>' +
            v.P.filter((p) => p.loc === i)
              .map(role)
              .join(' ') +
            '</small>',
          'place:' + i,
          'mo-place'
        )
      )
      .join('');
  }
  function render(main, st) {
    v = st.game;
    modern = v.version === '1.2';
    pacts = modern ? revisedPacts : H.catalog.moira.pacts;
    paths = modern ? revisedPaths : H.catalog.moira.paths;
    if ((!modern || v.P[v.me]?.final) && filter === 'pact') filter = 'go';
    me = v.P[v.me];
    const phaseKey = v.round + '/' + v.rev;

    if (prev !== phaseKey) {
      chosen = v.menus ? [null, null] : v.plan || [null, null];
      slot = 0;
      if (!['guide', 'log', 'room'].includes(modal)) modal = '';
      if (v.options && v.kind !== 'reveal') modal = 'reply';
      prev = phaseKey;
      form = {};
    }
    if (modal === 'reply' && !v.options) modal = '';
    if (!root || !main.contains(root)) {
      main.innerHTML =
        '<section class="moira" lang="zh-Hant"><div class="mo-bar"></div><div class="mo-body"><aside class="mo-party"></aside><div class="mo-stage"><div class="mo-world"><div class="mo-flat"></div></div><div class="mo-tools"></div></div><aside class="mo-play"></aside></div><div class="mo-tray"></div><div class="mo-shade" hidden></div></section>';
      root = main.firstElementChild;
      host = root.querySelector('.mo-world');
      table(host, H, places, (i) => page('place:' + i))
        .then((obj) => {
          scene = obj;
          scene?.update(v);
        })
        .catch((e) => {
          if (!H.signal.aborted) {
            forceFlat = true;
            host.classList.add('flat');
            console.warn('Moira 2D', e.message);
          }
        });
    }
    const html = (selector, code) => {
      const box = root.querySelector(selector),
        top = box.scrollTop,
        left = box.scrollLeft;
      box.innerHTML = code;
      box.scrollTop = top;
      box.scrollLeft = left;
    };
    const ev = events[v.event];
    html(
      '.mo-bar',
      '<div class="mo-title">' +
        sigil +
        '<div><strong>逆命者<span>・</span>冥界</strong><small>MOIRA　/　V' +
        v.version +
        '</small></div></div>' +
        '<div class="mo-round"><small>輪次</small><b>' +
        String(v.round).padStart(2, '0') +
        '</b> / 12</div>' +
        btn(
          'page',
          art('events', v.event) + '<div><b>' + ev.name + '</b><small>' + ev.text + '</small></div>',
          'event:' + v.event,
          'mo-event'
        ) +
        '<div class="mo-nav">' +
        btn('page', '勝利條件', 'paths') +
        btn('page', '手冊', 'guide') +
        btn('page', '紀錄', 'log') +
        btn('page', '房間', 'room') +
        '</div>'
    );
    html('.mo-party', '<div class="mo-sub">流亡者　' + v.P.length + '</div>' + roster());
    html('.mo-flat', flatboard());
    host.classList.toggle('flat', forceFlat);
    html(
      '.mo-tools',
      btn('page', '地盤一覽', 'atlas') +
        btn('tilt', '切換視角') +
        '<span>侵蝕　' +
        (v.round < 4
          ? '無'
          : v.round < 7
            ? '靈魂 −1'
            : v.round < 10
              ? '靈魂、記憶 −1'
              : '靈魂、記憶、肉身 −1') +
        '</span>'
    );
    html('.mo-play', decisions());
    if (root.querySelector('.mo-play').dataset.stage !== phaseKey) {
      root.querySelector('.mo-play').dataset.stage = phaseKey;
      root.querySelector('.mo-play').scrollTop = 0;
    }
    const row = root.querySelector('.mo-hand'),
      left = row?.scrollLeft || 0;
    html(
      '.mo-tray',
      me
        ? '<div class="mo-self">' +
            btn(
              'page',
              art('roles', me.role) + '<div><small>你的角色</small><em>' + role(me) + '</em></div>',
              'player:' + me.i,
              'mo-own'
            ) +
            stats(me) +
            btn(
              'page',
              '命運區 ' + me.fate.length + '　神器 ' + me.art.length,
              'player:' + me.i,
              'mo-text'
            ) +
            '</div><div class="mo-cards"><div class="mo-sub">你的手牌　' +
            v.hand.length +
            '<span>牌庫剩餘 ' +
            v.count +
            ' 張</span></div><div class="mo-hand">' +
            v.hand.map((c) => card(c)).join('') +
            '</div></div>'
        : hint('旁觀模式')
    );
    const hand = root.querySelector('.mo-hand');
    if (hand) hand.scrollLeft = left;
    const shade = root.querySelector('.mo-shade'),
      before = shade.firstElementChild?.scrollTop || 0;
    shade.hidden = !modal;
    if (modal) {
      shade.innerHTML = '<div role="dialog" aria-modal="true" class="mo-window">' + popup() + '</div>';
      if (shade.dataset.page === modal) shade.firstElementChild.scrollTop = before;
    } else shade.innerHTML = '';
    shade.dataset.page = modal;
    scene?.update(v);
    tick();
  }
  function tick() {
    const el = root?.querySelector('.mo-clock');
    if (el)
      el.textContent = ['talk', 'reveal'].includes(v.kind)
        ? Math.max(0, Math.ceil((v.until - H.now()) / 1000)) + ' 秒'
        : phaseCount();
  }
  const phaseCount = () =>
    v.kind === 'plan' ? v.P.filter((p) => p.ready).length + ' / ' + v.P.length : '';
  function page(key) {
    modal = key;
    H.render();
  }
  async function send(data) {
    const r = await H.emit('pick', { ...data, rev: v.rev });
    if (!r.ok) H.toast(r.error || '未能送出');
    else if (!H.signal.aborted && ['offer', 'decline', 'accept', 'repay', 'break'].includes(data.op))
      page(v.kind === 'talk' ? 'talk' : '');
  }
  const on = (key, fn) => H.on('mo-' + key, (_, k) => fn(k));
  on('version', (version) => H.emit('settings', { game: 'moira', patch: { version } }));
  on('page', page);
  on('close', () => page(''));
  on('tilt', () => {
    if (scene && !forceFlat) scene.tilt();
    else H.toast('目前為平面模式');
  });
  on('flat', () => {
    forceFlat = !forceFlat;
    page('');
  });
  on('ready', () => send({ op: 'ready' }));
  on('choice', (k) => send({ choice: +k }));
  on('slot', (k) => {
    slot = +k;
    page('menu');
  });
  on('filter', (k) => {
    filter = k;
    H.render();
  });
  on('book', (k) => {
    book = k;
    H.render();
  });
  on('set', (k) => {
    chosen[slot] = { ...v.menus[slot][+k], menuIndex: +k };
    if (!chosen[1 - slot]) slot = 1 - slot;
    page('');
  });
  on('commit', () => send({ a: chosen[0].menuIndex, b: chosen[1].menuIndex }));
  on('offer', () => {
    const data = { op: 'offer' };
    root.querySelectorAll('[data-field]').forEach((el) => {
      const k = el.dataset.field;
      data[k] = ['want', 'res'].includes(k) ? el.value : +el.value;
    });
    return send(data);
  });
  on('accept', (k) => {
    const [num, card] = k.split(':').map(Number);
    return send({ op: 'accept', num, card });
  });
  on('decline', (k) => send({ op: 'decline', num: +k }));
  for (const op of ['repay', 'break']) on(op, (k) => send({ op, id: +k }));
  on('export', () => {
    const history = v.history.map((row) => ({
      輪次: row.round,
      事件: events[row.event].name,
      累計秒數: Math.round(row.ms / 1000),
      玩家: row.seats.map(([b, s, m, z, n, d, k, count], i) => ({
        角色: role(v.P[i]),
        肉身: b,
        靈魂: s,
        記憶: m,
        罪業: z,
        印記: n,
        履約: d,
        ...(modern ? { 命運契約對象數: count } : {}),
        路線: paths[k]?.name || '',
      })),
    }));
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ 版本: v.version, 輪末: history, 紀錄: v.log }, null, 2)], {
        type: 'application/json',
      })
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Moira-' + H.st.code + '.json';
    a.click();
    URL.revokeObjectURL(url);
  });
  H.listen(document, 'change', (e) => {
    const k = e.target.dataset.field;
    if (k && root?.contains(e.target)) {
      form[k] = e.target.value;
      if (k === 'id') {
        delete form.card;
        H.render();
      }
    }
  });
  H.listen(document, 'keydown', (e) => {
    if (modal && e.key === 'Escape') page('');
  });
  H.listen(document, 'click', (e) => {
    if (e.target === root?.querySelector('.mo-shade')) page('');
  });
  return {
    render,
    tick,
    settings(st) {
      const version = st.settings.moira?.version || '1.2';
      const buttons = ['1.2', '1.1']
        .map((k) =>
          btn('version', 'V' + k, k, '', !H.isHost()).replace(
            '<button ',
            '<button aria-pressed="' + (k === version) + '" '
          )
        )
        .join('');
      return (
        '<div class="setting"><span class="label" id="moVersion">規則版本</span><div class="seg" role="group" aria-labelledby="moVersion">' +
        buttons +
        '</div></div>' +
        '<p>' +
        (version === '1.2'
          ? '起手沒有契約。花 1 行動抽 2 留 1。救贖須與兩位不同旅人履行命運契約。'
          : '起手每人 1 張契約。任意履約兩次可滿足救贖的契約條件。') +
        '</p>' +
        '<p>建議 4 人，約 60–120 分鐘。可加入練習對手。每輪暗置兩項行動，最晚第 11 輪開始終極試煉。</p>'
      );
    },
    stop() {
      scene?.dispose();
      root?.remove();
    },
    myMove: (st) => st.game.title || '',
  };
}
