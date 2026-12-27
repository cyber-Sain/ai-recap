'use strict';
const W = 1080,
  H = 1920,
  cv = document.querySelector('#art');
const PI = Math.PI,
  TAU = 2 * PI,
  { sin, cos, abs, max, min, floor, round } = Math;
let g = cv.getContext('2d', { alpha: false });
const { data: d, images: im } = PACK,
  imgs = {},
  N = '#121217',
  B = '#1B1A20',
  V = '#AE9BFF',
  Z = '#5737EB',
  L = '#D5FF5D',
  Y = '#FFD568',
  R = '#FF562B',
  M = '#FF9EC9',
  WHT = '#F7F5EC',
  A = '#89E5FA',
  dark = '#241648';
let u, t, T, I, pct, dur, energy;
const sat = (x) => min(1, max(0, x)),
  sm = (x) => ((x = sat(x)), x * x * (3 - 2 * x)),
  out = (x) => 1 - (1 - sat(x)) ** 3,
  pop = (x) => sm(x),
  fmt = (n) => Math.round(n).toLocaleString('en-US'),
  md = (x) => (x ? x.slice(5).replace('-', ' / ') : '—'),
  p2 = (n) => ('0' + n).slice(-2),
  day = (x) => (x ? Number(x.slice(5, 7)) + ' 月 ' + Number(x.slice(8, 10)) + ' 日' : ''),
  human = (n) => (n >= 1e8 ? (n / 1e8).toFixed(2) + ' 亿' : n >= 1e4 ? fmt(n / 1e4) + ' 万' : fmt(n)),
  esc = (x) => String(x ?? '');
const save = () => g.save(),
  end = () => g.restore();
function move(x, y, a = 0, s = 1) {
  save();
  g.translate(x, y);
  g.rotate((a * PI) / 180);
  g.scale(s, s);
}
function fill(c) {
  g.fillStyle = c;
  g.fillRect(0, 0, W, H);
}
function rect(x, y, w, h, c, r = 0, op = 1) {
  save();
  g.globalAlpha *= sat(op);
  g.fillStyle = c;
  if (r) {
    g.beginPath();
    g.roundRect(x, y, w, h, r);
    g.fill();
  } else g.fillRect(x, y, w, h);
  end();
}
function circle(x, y, r, c, th = 0, op = 1) {
  if (r <= 0) return;
  save();
  g.globalAlpha *= sat(op);
  g.beginPath();
  g.arc(x, y, r, 0, TAU);
  if (th) {
    g.lineWidth = th;
    g.strokeStyle = c;
    g.stroke();
  } else {
    g.fillStyle = c;
    g.fill();
  }
  end();
}
function line(x, y, a, b, c, w = 2, alpha = 1) {
  save();
  g.globalAlpha *= sat(alpha);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(a, b);
  g.stroke();
  end();
}
function star(x, y, r, color, pt = 9, angle = T * 0.45, ratio = 0.46) {
  if (r < 0.1) return;
  g.beginPath();
  for (let j = 0; j < pt * 2; j++) {
    let a = angle + (j * PI) / pt,
      b = r * (j % 2 ? ratio : 1);
    g.lineTo(x + cos(a) * b, y + sin(a) * b);
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
}
function gradient(x, y, X, Y, cs) {
  let b = g.createLinearGradient(x, y, X, Y);
  cs.forEach((s, i) => b.addColorStop(i / (cs.length - 1), s));
  return b;
}
function halo(x, y, r, col, p = 0.9) {
  let a = g.createRadialGradient(x, y, 0, x, y, r);
  a.addColorStop(0, col);
  a.addColorStop(1, col + '00');
  rect(x - r, y - r, r * 2, r * 2, a, 0, p);
}
const sans = 'RecapSans,"PingFang SC","Microsoft YaHei",sans-serif';
const family = { h: '900', b: '760', m: '540', r: '400', n: '900', i: '900', l: '350', s: '620' };
function txt(str, x, y, size, color = WHT, f = 'h', align = 0, mw = 922, alpha = 1, stroke = 0, wide = 1) {
  if (str == null || str === '' || alpha <= 0) return;
  str = String(str);
  move(x, y);
  g.globalAlpha *= sat(alpha) * inkAlpha;
  // The display face is reserved for the large Latin lettering. All captions,
  // timestamps, month labels and Chinese glyphs use the bundled Source Han Sans.
  const display = f === 'n' || f === 'i';
  g.font = family[f] + ' ' + size + 'px ' + (display ? 'Block,' : '') + sans;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  let metrics = g.measureText(str),
    w = metrics.width || 1,
    asc = metrics.actualBoundingBoxAscent,
    des = metrics.actualBoundingBoxDescent;
  let sc = min(wide, mw / w);
  g.scale(sc, 1);
  if (f == 'i') g.transform(1, 0, -0.18, 1, 0, 0);
  g.translate(-w * align, (asc - des) * 0.5);
  if (stroke) {
    g.strokeStyle = color;
    g.lineWidth = stroke;
    g.strokeText(str, 0, 0);
  } else {
    g.fillStyle = color;
    g.fillText(str, 0, 0);
  }
  end();
}
function mid(a, y, z, s, f = 'h', mw = 930, op = 1, st = 0, wide = 1) {
  txt(a, 540, y, z, s, f, 0.5, mw, op, st, wide);
}
function slide(a, x, y, z, s, f = 'h', delay = 0.05, mx = 918, al = 0) {
  let k = sm((u - delay) / 0.86);
  txt(a, x, y + 39 * (1 - k), z, s, f, al, mx, k);
}
function count(n, x, y, z, s, mx = 923, duration = 1.22, al = 0) {
  let k = out(u / duration);
  txt(fmt(n * k), x, y + 54 * (1 - k), z, s, 'n', al, mx, sm(u / 0.6), 0, 1.08);
}
function title(a, y, s, z = 92) {
  slide(a, 75, y, z, s);
}
function header(a, s) {
  star(96, 147, 26, s, 9, T * 0.46, 0.4);
  txt(a, 144, 147, 34, s, 'b', 0, 575);
  txt(esc(d.name || 'YOU').toUpperCase() + '   /   ' + d.year, 994, 147, 29, s, 's', 1, 290);
}
function footer(a, s) {
  line(78, 1666, 1002, 1666, s, 2, 0.42);
  txt(a, 76, 1724, 31, s, 'm', 0, 772);
  txt(p2(I + 1) + ' / ' + p2(pages.length), 1002, 1724, 28, s, 's', 1, 158);
}
function pill(a, x, y, w, bg, fg, rot = 0, z = 39) {
  move(x, y, rot);
  rect(-w / 2, -z, w, 2 * z, bg, z);
  txt(a, 0, 0, z, fg, 'b', 0.5, w - 42);
  end();
}
function strip(a, x, y, w, h, bg, fg, ang = 0, z = 56) {
  move(x, y, ang);
  rect(-w / 2, -h / 2, w, h, bg);
  txt(a, 0, 0, z, fg, 'h', 0.5, min(950, w - 40));
  end();
}
function rows(items, y, h, s, acc, delay = 0.26, z = 52) {
  items.forEach((b, j) => {
    let k = out((u - delay - j * 0.12) / 0.56),
      yy = y + j * h + 52 * (1 - k);
    if (k <= 0) return;
    line(78, yy - h * 0.5, 78 + 924 * k, yy - h * 0.5, s, 2, 0.46 * k);
    txt(b[0], 78, yy, z, s, 'b', 0, 507, k);
    txt(b[1], 1000, yy, 37, acc, 'm', 1, 384, k);
  });
}
// Blend neighbouring texture samples; sampling a single frame judders on 60 Hz displays.
function atlas(key, x, y, w, h, q) {
  const img = imgs[key];
  if (!img) return;
  const X = img.width / 8,
    Y = img.height / 8,
    f = sat(q) * 63,
    n = floor(f),
    j = min(63, n + 1),
    mix = f - n;
  function draw(ctx, index, a, x, y, w, h) {
    ctx.globalAlpha = a;
    ctx.drawImage(img, (index % 8) * X + 0.7, floor(index / 8) * Y + 0.7, X - 1.4, Y - 1.4, x, y, w, h);
  }
  save();
  if (key.startsWith('orb')) {
    let sheet = surface('metal', X, Y),
      ctx = sheet.getContext('2d');
    ctx.clearRect(0, 0, X, Y);
    ctx.globalCompositeOperation = 'source-over';
    draw(ctx, n, 1 - mix, 0, 0, X, Y);
    ctx.globalCompositeOperation = 'lighter';
    draw(ctx, j, mix, 0, 0, X, Y);
    g.drawImage(sheet, x, y, w, h);
  } else {
    let aa = g.globalAlpha;
    draw(g, n, aa, x, y, w, h);
    draw(g, j, mix * aa, x, y, w, h);
  }
  end();
}
function pool(n, tm = T, phase = 0) {
  atlas('pool' + n, 0, 0, W, H, 0.5 + 0.492 * sin(tm * 0.36 + phase));
}
function orb(x, y, r, n = 0, ang = 0, spd = 0.8) {
  if (r < 1) return;
  move(x, y, 8 * sin(T * 0.44) + ang * 0.24);
  r *= 1 + 0.013 * energy;
  atlas('orb' + n, -r / 2, -r / 2, r, r, 0.5 + 0.487 * sin(T * spd * 0.59));
  end();
}
function contours(x, y, r, s, n = 20, fac = 0.64, warp = 0.11, rz = 2.5) {
  let path = new Path2D();
  for (let j = 0; j <= 156; j++) {
    let a = (j * TAU) / 156,
      w = r * (1 + warp * sin(4 * a + T) + warp * 0.57 * sin(7 * a - T * 0.4));
    path.lineTo(w * cos(a), w * fac * sin(a));
  }
  path.closePath();
  for (let j = 0; j < n; j++) {
    let z = 0.09 + (1.18 * j) / n;
    move(x + cos(T + j * 0.16) * 36, y + sin(T * 0.73 + j * 0.16) * 66, j * rz + T * 8, z);
    g.lineWidth = 3 / z;
    g.strokeStyle = s;
    g.stroke(path);
    end();
  }
}
function words(a, x, y, z, s, dy = 1.2, face = 'h', shift = 0.04, mx = 918) {
  a.forEach((v, i) => slide(v, x, y + z * dy * i, z, s, face, shift + 0.13 * i, mx));
}
const bookTitle = d.title || 'Codex' + d.year + '年度回顾';
document.title = bookTitle;
const pages = [];
function add(kind, name, seconds, data = {}) {
  pages.push({ kind, name, seconds, ...data });
}
add('opening', '第一条消息', 4);
add('quote', '故事从这里开始', 8);
add('cover', '年度回放', 5);
add('talk', '消息量', 5);
add('days', '一年里有几天', 6);
add('month', '最忙的月份', 6);
add('hour', '一天里的你', 6);
add('night', '深夜回声', 8);
add('phrases', '常说的话', 6);
add('repeat', '年度短句', 6);
add('shift', '时间的纹路', 4);

const an = d.analysis || {},
  mt = an.mbti || {},
  axes = mt.axes || [],
  route = d.timeline || {},
  colors = [V, A, '#67E4D9', L, Y, '#FFAF64', R, '#FF9AA8', M, '#E696FF', '#9080FF', '#789EFF'];
const calendar = Array.from({ length: 12 }, (_, j) => {
  let x = an.monthly?.find((v) => v.month === j + 1) || {},
    m = route[j + 1] || {},
    n = d.months[j];
  return {
    month: j + 1,
    n,
    title: m.title || (n ? x.topic || '留下了一些问题' : '暂无记录'),
    summary:
      m.summary ||
      (n
        ? x.intent
          ? '主要意图是「' + x.intent + '」。'
          : '当月有 ' + n + ' 条消息。'
        : '本地未发现这个月的消息。'),
    projects: m.projects || [],
    keywords: m.keywords || x.keywords?.map((w) => w[0]) || [],
    quote: m.quote || '',
    date: m.date || '',
    mode: x.topic || '',
    op: x.intent || '',
  };
});
const active = calendar.filter((v) => v.n > 0);
const front = d.toolPages || [];
const usable = active.length > 0 ? active : calendar;
const maxGroups = min(3, Math.ceil(usable.length / 3)),
  cLength = Math.ceil(usable.length / maxGroups);
add('radar', '工作主题演变', 14);
for (let j = 0; j < maxGroups; j++) {
  const months = usable.slice(j * cLength, (j + 1) * cLength);
  if (months.length) add('season', mdRange(months), 18 / maxGroups, { months, j });
}
function mdRange(arr) {
  return arr.length ? arr[0].month + ' 月' + (arr.length > 1 ? ' — ' + arr.at(-1).month + ' 月' : '') : '';
}
add('topics', '工作主题', 6);
add('intents', '你如何提需求', 6);
add('exact', '整句指令榜', 6);
if (d.quotes?.length) {
  let ls = (d.picks || [0, floor(d.quotes.length / 2), d.quotes.length - 1])
    .map((i) => d.quotes[i])
    .filter(Boolean);
  add('notes', '对话原声', 6, { title: '这几句，像不像你？', lines: ls, note: '摘自今年的对话', color: 0 });
} else add('keywords', '反复出现的词', 6);
const namesOf = (arr, n) => (Array.isArray(arr) ? arr.slice(0, n) : []);
const branches = front.length
  ? front
  : [
      {
        kind: 'list',
        tag: 'SKILLS',
        number: d.skills || 0,
        unit: '个技能入口',
        color: 0,
        orb: 0,
        note: '生成时的顶层技能目录快照',
        items: d.skillNames?.length
          ? namesOf(d.skillNames, 5).map((n, i) => [n, p2(i + 1)])
          : [
              ['统计范围', '顶层技能目录'],
              ['快照日期', d.inventoryDate || d.snapshot],
              ['技能名称', '未导出'],
            ],
      },
      {
        kind: 'names',
        tag: 'PLUGINS',
        title: '启用的插件',
        number: d.plugins || 0,
        items: namesOf(d.pluginNames, 12),
        source: 'plugins',
        color: 1,
        note: '当前配置快照',
      },
      {
        kind: 'list',
        tag: '工具箱',
        head: ['每一件工具', '都有它的用武之地。'],
        title: '工具箱',
        color: 5,
        orb: 1,
        items: [
          ['技能', fmt(d.skills || 0) + ' 个入口'],
          ['插件', fmt(d.plugins || 0) + ' 条启用记录'],
          ['工作主题', (an.topics || []).filter((z) => z.n).length + ' 类'],
          ['活跃月份', active.length + ' 个月'],
        ],
        note: '本机可读取的配置与记录',
      },
      {
        kind: 'grid',
        tag: '协作轨迹',
        title: '这一年的刻度',
        items: [
          [d.threads + ' 段', '对话'],
          [d.streak + ' 天', '连续活跃'],
          [day(d.peak), '消息最多的一天'],
          [fmt(d.peakN) + ' 条', '当天消息'],
        ],
        note: '根据本地记录汇总',
        color: 0,
      },
      {
        kind: 'list',
        tag: '项目手记',
        title: '工作中常见的词',
        color: 2,
        orb: 0,
        head: ['那些反复', '提起的小事。'],
        items: (an.keywords || d.words || []).slice(0, 5).map(([k, v]) => [k, fmt(v) + ' 条']),
        note: '同一条消息可命中多个词',
      },
    ];
branches.forEach((s, i) => add(s.kind || 'list', s.tag || s.title || '工具', i === 4 ? 8 : 6, s));
if (d.tokens > 0) {
  add('token', '年度用量', 6);
  add('peak', '消耗峰值', 6);
} else {
  add('peak', '消息峰值', 6);
  add('dayline', '我的工作曲线', 6);
}
add('type', '协作倾向', 8);
add('award', '我的协作画像', 6);
add('summary', '我的年度海报', 8);
add('end', '下次见', 6);

let tm = 0;
pages.forEach((p) => {
  p.time = tm;
  tm += p.seconds;
});
const total = tm,
  hot = d.months.indexOf(max(...d.months)),
  fh = d.hours.indexOf(max(...d.hours)),
  night = d.nightTimes || [],
  echo = night.length >= 2 && night[0].time == night[1].time;
const palette = [
  [N, V, L],
  [L, N, Z],
  [V, N, WHT],
  [R, N, WHT],
  ['#FBF1D9', N, Z],
  [Z, WHT, L],
];
function dots() {
  let a = new Date(d.first + 'T00:00:00Z'),
    b = new Date((d.snapshot || d.last) + 'T00:00:00Z'),
    len = min(366, max(1, round((b - a) / 86400000) + 1)),
    cols = Math.ceil(Math.sqrt(len * 1.31)),
    h = Math.ceil(len / cols),
    step = min(898 / (cols - 1 || 1), 620 / (h - 1 || 1), 100);
  for (let j = 0; j < len; j++) {
    let date = new Date(+a + j * 86400000).toISOString().slice(0, 10),
      v = d.daily?.[date] || 0,
      run = date >= d.begin && date <= d.end,
      f = pop((u - (j / len) * 1.65 - 0.1) / 0.39);
    let x = 540 + ((j % cols) - (cols - 1) / 2) * step,
      y = 1057 + (floor(j / cols) - (h - 1) / 2) * step;
    circle(
      x,
      y,
      (v ? 0.22 + min(v, 54) / 320 : 0.072) * step * f * (1 + 0.055 * sin(T * 5 + j * 0.25)),
      v ? (run ? R : N) : '#B0A889',
    );
  }
}
function envelope() {
  return energy || 0;
}
function graph(data, top, bottom, color, hi) {
  let high = max(1, ...data),
    p = data.indexOf(high),
    bw = 925 / data.length;
  data.forEach((n, i) => {
    let k = out((u - 0.12 - (i / data.length) * 0.85) / 0.93),
      x = 78 + i * bw,
      h = (((bottom - top) * n) / high) * k + 6;
    rect(x, bottom - h, bw - 8, h, i === p ? hi : color, (bw - 8) / 2);
    txt(p2(i + 1), x + (bw - 8) * 0.5, bottom + 48, 29, color, 's', 0.5, bw - 5);
    if (n > 0 && i === p) star(x + bw * 0.44, bottom - h - 107, 29 + envelope() * 5, Y, 8, T * 0.97);
    if (n > 0) txt(String(n), x + (bw - 8) * 0.5, bottom - h - 36, 28, color, 'b', 0.5, bw - 7, k);
  });
}
function ambient(x, y, size, cl) {
  for (let j = 0; j < 12; j++)
    circle(x, y, size * (0.35 + 0.65 * ((j / 12 + u * 0.09) % 1)), cl, 2, 0.39 * (1 - ((j / 12 + u * 0.09) % 1)));
}
function run(p) {
  const a = [],
    q = sm(u / 0.78),
    [bg, fg, ac] = palette[p.color || 0],
    k = out(u / 0.75),
    s = d.phrases || {},
    name = d.name || 'YOU',
    c = d.caption || '';
  switch (p.kind) {
    case 'opening':
      fill(N);
      pool(3, T * 0.42);
      rect(0, 0, W, H, N, 0, 0.8 - sm(u / 1.3) * 0.42);
      rect(0, 1190, W, 600, gradient(0, 1190, 0, 1790, [N + '00', N + '88', N + '00']));
      star(540, 524, 64 * pop(u / 0.9), L, 11, T * 1.26);
      mid(d.year + '   /   第一个时间戳', 714, 48, WHT, 'm', 900, out((u - 0.3) / 0.62));
      mid(md(d.first), 932, 204, V, 'n', 922, out((u - 0.6) / 0.56));
      mid(d.firstTime || d.first, 1141, 79, WHT, 's', 904, out((u - 1.22) / 0.7));
      if (u > 1.94) mid('这里，留下了最早的一条消息。', 1370, 44, WHT, 'm', 900, out((u - 1.94) / 0.64));
      break;
    case 'quote': {
      fill(B);
      pool(0, T * 0.65);
      header('第一条对话', WHT);
      let ls = d.opening || ['故事是从', '一个问题开始的。'],
        n = ls.join('').length;
      let chars = round(n * sat((u - 0.22) / 4.51));
      let ht = min(142, 770 / ls.length),
        y = 438,
        ft = min(86, ht * 0.75, 910 / max(...ls.map((z) => z.length * 0.94)));
      txt('“', 69, 284, 157, V, 'n');
      for (let j = 0; j < ls.length; j++) {
        let v = ls[j].slice(0, max(0, chars));
        txt(v, 76, y, ft, j == ls.length - 1 ? L : WHT, 'b', 0, 925);
        if (chars < ls[j].length && chars >= 0 && sin(u * 13) > -0.48) {
          g.font = '760 ' + ft + 'px ' + sans;
          rect(80 + min(895, g.measureText(v).width), y - ft / 2, 7, ft, L);
        }
        chars -= ls[j].length;
        y += ht;
      }
      if (u > 4.8) txt(d.openingNote || '本机对话记录', 77, y + 24, 32, V, 'm', 0, 890, sm((u - 4.8) / 0.47));
      break;
    }
    case 'cover':
      fill(N);
      pool(1, T * 0.7);
      rect(0, 0, W, H, N, 0, 0.46);
      txt('CODEX', 52, 323, 234, L, 'i', 0, 950, k);
      mid(String(d.year), 653, 404, WHT, 'n', 1024, 1, 0, 1.13);
      orb(535, 1139, 1030 * sm(u / 1.05), 0, 18 + T * 6);
      strip(bookTitle, 540, 1450 + 295 * (1 - sm((u - 0.2) / 0.92)), 1136, 157, L, N, -7, 94);
      mid(
        name.toUpperCase() + '    /    ' + d.first.replaceAll('-', '.') + ' — ' + d.snapshot.replaceAll('-', '.'),
        1719,
        36,
        WHT,
        's',
        920,
      );
      break;
    case 'talk':
      fill(L);
      contours(830, 390, 622, N, 24, 0.49, 0.05, 1.84);
      rect(0, 510, 1080, 1330, L);
      header('对话记录', N);
      rect(0, 87, 1080, 117, L);
      header('对话记录', N);
      title('这一年，你发来了', 698, N, 78);
      count(d.n, 48, 998, 386, N, 974, 1.44);
      txt('条消息', 990, 1274, 122, N, 'h', 1);
      line(75, 1392, 1005, 1392, N, 4);
      slide('散落在 ' + fmt(d.threads) + ' 段对话里。', 72, 1509, 64, N, 'b', 0.56);
      footer('按本机可读的用户消息统计', N);
      break;
    case 'days':
      fill('#FFF3D3');
      header('活跃日历', N);
      count(d.days, 61, 414, 327, N, 690);
      txt('天', 1002, 473, 104, N, 'h', 1);
      slide('每一个大圆点，都是你来过的一天。', 80, 628, 43, N, 'm', 0.48);
      dots();
      circle(98, 1500, 16, R);
      txt('最长连续 ' + d.streak + ' 天', 140, 1500, 58, N);
      footer(md(d.begin) + '   —   ' + md(d.end) + '    连续有消息的日子', N);
      break;
    case 'month':
      fill(Z);
      header('按月回看', WHT);
      title(hot + 1 + ' 月，你最忙。', 347, L, 113);
      count(max(...d.months), 64, 650, 314, WHT, 708);
      txt('条消息', 997, 716, 66, L, 'h', 1);
      graph(d.months, 957, 1440, WHT, L);
      footer(d.monthNote || '最高柱对应消息最多的月份', WHT);
      break;
    case 'hour': {
      fill(N);
      header('你的 24 小时', V);
      let len = 144,
        high = max(...d.hours);
      halo(520, 942, 798, '#4426AC', 0.87);
      for (let j = 0; j < len; j++) {
        let hr = floor(j / 6),
          theta = (j / len) * TAU - PI / 2,
          sc = d.hours[hr] / high,
          inner = 292 + 5 * sin(4 * theta + u),
          r = inner + (42 + 141 * sc) * (1 + 0.025 * sin(T * 2 + theta * 4)) * out((u - (j / len) * 0.84) / 0.87);
        line(
          540 + cos(theta) * inner,
          885 + sin(theta) * inner,
          540 + cos(theta) * r,
          885 + sin(theta) * r,
          hr < 5 ? L : hr == fh ? Y : V,
          10,
        );
      }
      for (let h = 0; h < 24; h += 6) {
        let a = (h / 24) * TAU - PI / 2;
        txt(p2(h), 540 + cos(a) * 241, 885 + sin(a) * 241, 28, WHT, 's', 0.5);
      }
      mid(p2(fh) + ':00', 866, 126, WHT, 'n', 419);
      mid('消息最多的时段', 979, 32, L, 'b');
      mid('你最常来找我的时间', 287, 65, WHT);
      mid('凌晨 0 到 5 点，也有 ' + fmt(d.nightN) + ' 条。', 1480, 55, WHT, 'b', 944, q);
      footer('有 ' + d.nights + ' 个凌晨，屏幕另一头是你。', V);
      break;
    }
    case 'night':
      fill(N);
      pool(3, 0.52 * T);
      rect(0, 780, W, 1140, gradient(0, 780, 0, 1920, [N + '00', N + 'AE', N + '00']));
      header('凌晨五点以前', WHT);
      if (night.length) {
        if (!echo) slide('最晚那条消息', 74, 362, 68, V, 'b');
        if (echo) {
          slide('两次，精确到同一秒。', 74, 356, 75, V);
        }
        mid(night[0].time, 652, 200, L, 'n', 950, sm((u - 0.3) / 0.56));
        let records = night.slice(0, echo ? 2 : 1).reverse();
        records.forEach((z, j) => {
          let f = out((u - 1.03 - j * 1.45) / 0.6);
          line(78, 858 + 255 * j, 75 + 925 * f, 858 + 255 * j, V, 2, f);
          txt(day(z.date), 78, 943 + j * 255, 54, WHT, 'h', 0, 565, f);
          txt(d.moments?.[z.date] || '这天你还在和 Codex 对话。', 78, 1035 + j * 255, 42, WHT, 'm', 0, 925, f);
        });
        if (echo && u > 3.35) {
          save();
          g.globalAlpha = sm((u - 3.35) / 0.65);
          pill(
            '两次相隔 ' + round(abs(Date.parse(night[0].date) - Date.parse(night[1].date)) / 86400000) + ' 天',
            540,
            1478,
            370,
            L,
            N,
            4,
            45,
          );
          end();
        }
      } else {
        mid('这一年，凌晨很安静。', 825, 78, WHT);
        mid('没有在凌晨五点前留下消息。', 1030, 48, V);
      }
      break;
    case 'phrases': {
      fill('#F7EED9');
      header('那些常说的话', N);
      title('你常用的词', 324, N);
      let cols = [R, V, L, M, A];
      let list = (d.commandWords || d.words || []).filter((x) => x[1] > 0).slice(0, 5);
      list.forEach(([w, n], j) => {
        let a = sm((u - j * 0.15) / 0.84);
        move(540 - (1 - a) * 129, 600 + j * 197, -2.5 + sin(T * 0.58) * 0.8);
        g.globalAlpha = a;
        rect(-616, -101, 1232, 202, cols[j]);
        txt(p2(j + 1), -454, 0, 39, N, 's');
        txt(w, -331, 0, 95, N, 'h', 0, 445);
        txt(fmt(n), 439, 0, 105, N, 'n', 1, 321);
        end();
      });
      if (!list.length) mid('每一句，都是新开场。', 940, 75, N);
      footer('候选词中，包含该词的消息数', N);
      break;
    }
    case 'repeat': {
      fill(N);
      pool(2, T);
      rect(0, 0, W, H, N, 0, 0.29);
      let item = d.highlight || d.words?.[0] || ['提问', d.n],
        phrase = item[0] || '出发';
      mid(d.prompt || '你常写下这样的字眼', 454, 50, WHT, 'b', 910, k);
      mid(phrase, 811, 328, L, 'h', 943, pop((u - 0.13) / 0.44));
      mid(
        d.highlight || d.words?.length
          ? '出现在 ' + fmt(item[1]) + ' 条消息里'
          : fmt(d.n) + ' 条消息，都是你的故事',
        1132,
        68,
        WHT,
        'h',
        920,
        out((u - 0.53) / 0.53),
      );
      mid(d.reply || '下一句，又会是什么？', 1320, 46, WHT, 'b', 942, out((u - 1.3) / 0.5));
      break;
    }
    case 'shift':
      fill(N);
      pool(3, T * 0.67);
      rect(0, 0, W, H, N, 0, 0.3);
      slide('SIDE B', 70, 395, 152, V, 'i', 0, 935);
      words(['换个角度，', '看时间的纹路。'], 75, 680, 103, WHT, 1.24, 'h', 0.17);
      orb(318 - 164 * sm(u / 4), 1420 - 490 * sm(u / 4), 770 - 573 * sm(u / 4), 1, 10 * u);
      break;
    default:
      detail(p, a, q, k, bg, fg, ac);
  }
}

const styles = [
  ['灵感收藏家', '把问题留下，等下一次灵感来找你。'],
  ['深夜造物者', '白天忙着解决问题，夜里还在打磨细节。'],
  ['长期建设者', '一次次回来，给同一件事多一点耐心。'],
  ['工具发明家', '反复遇见的问题，你想自己造个工具解决。'],
];
const identity = mt.type
  ? [mt.tag, mt.summary]
  : styles[d.nights >= d.days * 0.28 && d.nights > 4 ? 1 : d.streak >= 14 ? 2 : d.skills > 32 ? 3 : 0];
function detail(p, a, q, k, bg, fg, ac) {
  let lines = p.lines || [],
    items = p.items || [],
    x = p.title || p.name;
  fill(bg);
  if (['radar', 'season', 'topics', 'intents', 'keywords', 'type', 'exact'].includes(p.kind))
    return boards(p, fg, ac);
  switch (p.kind) {
    case 'list':
    case 'stat': {
      if (p.orb != null) orb(830, 443, 501, p.orb, T * 17);
      else {
        contours(883, 296, 479, ac, 17, 0.61, 0.15, 2.2);
        rect(0, 598, 1080, 1322, bg);
      }
      rect(0, 74, 1080, 129, bg);
      header(p.name, fg);
      if (p.number !== undefined && p.kind !== 'stat') {
        count(p.number, 60, 414, 260, fg, 484, 0.96);
        txt(p.unit || '', 76, 623, 69, fg, 'h', 0, 850);
      } else if (p.kind === 'stat') {
        count(p.number, 67, 406, 263, fg, 650);
      } else {
        words(p.head || [x], 72, 343, 77, fg, 1.27, 'h', 0, 535);
      }
      if (items.length) {
        rows(items, 804, min(157, 726 / max(items.length - 1, 1)), fg, p.rcolor || fg, 0.18, 56);
      } else {
        words([p.title, p.caption, p.sub].filter(Boolean), 76, 810, 57, fg, 1.64, 'b');
      }
      if (p.body && !items.length) {
        let arr = Array.from(p.body);
        for (let z = 0; z < arr.length; z += 18) mid(arr.slice(z, z + 18).join(''), 1150 + z * 4, 46, fg, 'b');
      }
      footer(p.note || p.sub || '', fg);
      break;
    }
    case 'names': {
      header(p.name, fg);
      count(p.number, 58, 469, 321, fg, 660);
      txt(p.unit || x, 983, 520, 79, fg, 'h', 1, 505);
      let list = items.length ? items : (p.source == 'plugins' ? d.pluginNames : d.skillNames) || [];
      if (!list.length) mid('快照中未包含具体名称。', 1125, 52, fg);
      list.slice(0, 12).forEach((v, j) => {
        let f = out((u - 0.23 - j * 0.07) / 0.52);
        let y = 764 + floor(j / 2) * 139;
        let col = j % 2;
        let left = 78 + col * 475;
        let cell = [fg, ac, fg, fg, ac][(j * 7) % 5];
        if (f < 0.001) return;
        move(left + 221, y + 46 * (1 - f));
        g.globalAlpha = f;
        rect(-221, -57, 442, 115, cell, 58);
        txt(v, 0, 0, 40, bg, 'b', 0.5, 395, f);
        end();
      });
      footer(p.note || p.sub || '', fg);
      break;
    }
    case 'orbit': {
      header(p.name, fg);
      title(x, 327, fg, 94);
      let n = items.length;
      for (let i = 0; i < 5; i++) circle(540, 960, 375 - i * 46, fg, 2, 0.22);
      for (let i = 0; i < n; i++) {
        let h = (TAU * i) / n - 0.5 * PI + 0.12 * sin(u),
          r = 359 * pop((u - i * 0.072) / 0.72),
          cx = 540 + cos(h) * r,
          cy = 970 + sin(h) * r;
        circle(cx, cy, 88, i % 2 ? ac : fg);
        txt(items[i], cx, cy, 44, i % 2 ? N : WHT, 'h', 0.5, 158);
      }
      orb(540, 972, 447, 2, T * 12);
      mid(p.sub, 1514, 55, fg, 'b', 927, k);
      footer(p.note || '', fg);
      break;
    }
    case 'grid': {
      fill(N);
      pool(2, T);
      rect(0, 0, W, 540, gradient(0, 0, 0, 540, [N + 'D0', N + 'A6', N + '00']));
      rect(0, 1530, W, 390, gradient(0, 1530, 0, 1910, [N + '00', N + 'ED', N]));
      header(p.name, L);
      mid(x, 410, 91, L, 'h', 927, k);
      const tiles = [
        [85, 602, 438, 430],
        [548, 602, 447, 430],
        [85, 1053, 438, 430],
        [548, 1053, 447, 430],
      ];
      tiles.forEach(([x, y, w, h], i) => {
        let f = sm((u - 0.12 - i * 0.13) / 0.81);
        move(x + w / 2, y + h / 2 + (1 - f) * 94, 0, 0.96 + 0.04 * f);
        g.globalAlpha = f;
        rect(-w / 2, -h / 2, w, h, [L, M, V, Y][i], 28);
        txt(p2(i + 1), -w / 2 + 40, -142, 42, N, 's');
        star(w / 2 - 72, -131, 43, N, i + 5, T + 0.68 * i, 0.26);
        txt(items[i]?.[0], -w / 2 + 33, 21, 61, N, 'h', 0, w - 65);
        txt(items[i]?.[1], -w / 2 + 33, 125, 35, N, 'm', 0, w - 65);
        end();
      });
      footer(p.note || '', WHT);
      break;
    }
    case 'notes': {
      fill(gradient(240, 0, 680, 1920, ['#0E0D24', '#40207B', '#914DD4', '#160E40']));
      halo(501 + 195 * sin(T), 1130, 731, '#FF63AD', 0.67);
      header(p.name, WHT);
      mid(x, 349, 73, WHT, 'h', 934, k);
      lines.forEach((l, j) => {
        let f = out((u - j * 0.51 - 0.22) / 0.63),
          y = 676 + 295 * j + 103 * (1 - f);
        txt(l[0], 79, y - 83, 35, L, 's', 0, 720, f);
        txt(l[1], 75, y, 60, WHT, 'b', 0, 924, f);
      });
      footer(p.note || '', WHT);
      break;
    }
    case 'token': {
      fill(N);
      pool(3, T);
      rect(0, 500, W, 1400, gradient(0, 500, 0, 1900, [N + '00', N + '86', N + '9B', N + '00']));
      header('用量回放', V);
      title('这一年，记录到了', 344, WHT, 71);
      mid(human(d.tokens * out(u / 1.45)), 627, 193, L, 'n', 927);
      txt('TOKENS', 978, 811, 72, WHT, 'i', 1);
      let v = d.cached / d.tokens;
      rect(78, 981, 924, 47, WHT, 24);
      rect(78, 981, max(0, 924 * v * out((u - 0.52) / 1.05)), 47, V, 24);
      slide('其中 ' + (100 * v).toFixed(2) + '% 是缓存输入', 76, 1140, 55, WHT, 'b', 0.7);
      slide('扣除缓存输入，还剩 ' + human(d.tokens - d.cached) + '。', 77, 1260, 45, WHT, 'm', 1.05);
      slide('按用量事件估算，与实际费用不同。', 78, 1470, 34, WHT, 'm', 1.4);
      break;
    }
    case 'peak': {
      let has = d.tokens > 0 && d.tokenPeak,
        net = has && d.tokenNetPeak;
      fill('#FAF0D7');
      header(has ? '用量最高的一天' : '消息最多的一天', N);
      if (has && net) {
        title(d.tokenPeak !== d.tokenNetPeak ? '冠军换了一天。' : '两项冠军，同一天。', 328, N, 91);
        const data = [
          [d.tokenPeak, d.tokenN, '计入缓存输入', L],
          [d.tokenNetPeak, d.tokenNetN, '扣掉缓存输入', V],
        ];
        data.forEach(([date, num, s, color], i) => {
          let f = sm((u - i * 0.61) / 0.92);
          move(540 + (i ? -1 : 1) * (1 - f) * 104, 743 + i * 535 + (1 - f) * 79, i ? 1.5 : -1.5);
          g.globalAlpha = f;
          rect(-477, -250, 954, 500, color, 42);
          txt(md(date), -410, -159, 62, N, 'n');
          txt(s, 411, -154, 36, N, 'm', 1);
          txt(human(num), -410, 0, 129, N, 'h', 0, 820);
          txt(d.moments?.[date] || '当天的 Token 记录', -410, 161, 42, N, 'm', 0, 820);
          end();
        });
        footer('同一份日志，两种 Token 统计口径', N);
      } else {
        contours(540, 1250, 623, KCOL, 26, 0.62);
        mid(day(has ? d.tokenPeak : d.peak), 488, 127, N);
        mid(has ? human(d.tokenN) + ' Token' : fmt(d.peakN) + ' 条消息', 794, 99, N);
        footer('本机历史记录', N);
      }
      break;
    }
    case 'dayline':
      fill(N);
      header('季度回放', V);
      title('哪一季最热闹？', 352, WHT);
      [V, L, R, M].forEach((cl, j) => {
        let n = d.months.slice(j * 3, j * 3 + 3).reduce((a, b) => a + b, 0);
        let y = 655 + j * 234;
        rect(77, y, 924, 136, cl, 26, 0.25);
        rect(77, y, ((924 * n) / max(1, d.n)) * out(u - j * 0.15), 136, cl, 26);
        txt('Q' + (j + 1), 109, y + 68, 44, N, 'n');
        txt(fmt(n), 932, y + 68, 63, WHT, 'n', 1);
      });
      footer('按季度统计消息', WHT);
      break;
    case 'award':
      fill(N);
      halo(540, 906, 870, Z, 0.69);
      halo(600, 1077, 672, '#F971AE', 0.47);
      header('你的年度称号', WHT);
      for (let j = 0; j < 36; j++) {
        let theta = (j / 36) * TAU + T * 0.12,
          rr = 422 + 29 * sin(T + theta * 6);
        star(540 + rr * cos(theta), 719 + rr * sin(theta), j % 3 ? 4 : 14, L, 4, theta, 0.21);
      }
      orb(537, 655, 735 * pop(u / 0.94), 1, T * 7);
      mid(mt.type === '????' ? '样本不足' : mt.type || 'CODEX', 1091, 206, WHT, 'n', 953, out((u - 0.26) / 0.66));
      mid(identity[0], 1327, 95, L, 'h', 945, out((u - 0.36) / 0.52));
      mid(identity[1], 1477, 47, WHT, 'm', 920, out((u - 0.72) / 0.63));
      footer('协作用词画像，仅供娱乐。', V);
      break;
    case 'summary': {
      fill(gradient(50, 0, 726, 1920, [Y, R, '#FF6863', M, V]));
      header(bookTitle, N);
      txt(String(d.year), 64, 356, 183, N, 'n', 0, 676);
      txt('CODEX', 994, 410, 66, N, 'i', 1, 341);
      rect(72, 538, 936, 1050, N, 67);
      txt(name, 129, 664, 84, L, 'n', 0, 695, k);
      star(902, 664, 53, L, 9, T, 0.48);
      let a = [];
      orb(545, 964, 551, 0, T * 15);
      pill((mt.type || 'CODEX') + '    ' + identity[0], 542, 1190, 721, L, N, -5, 55);
      [
        [d.days, '活跃天数'],
        [d.n, '消息'],
        [d.threads, '对话'],
      ].forEach(([v, n], j) => {
        txt(fmt(v), 246 + 294 * j, 1383, 82, WHT, 'n', 0.5, 256);
        txt(n, 246 + 294 * j, 1492, 36, V, 'm', 0.5);
      });
      mid(
        (d.skills || 0) +
          ' 个技能入口    ' +
          (d.plugins || 0) +
          ' 项启用插件    ' +
          md(d.first) +
          ' — ' +
          md(d.snapshot),
        1700,
        40,
        N,
        'b',
        934,
      );
      break;
    }
    case 'end':
      fill(N);
      pool(0, T * 0.45);
      rect(0, 0, W, 1250, N, 0, 0.32);
      mid(d.finalLine || '下一句，你想写什么？', 720, 87, L, 'h', 941, k);
      mid(d.signature || '新的一年，对话继续。', 937, 53, WHT, 'm', 926, out((u - 1.2) / 0.72));
      rect(513, 1108, 54, 9, L, 3, 0.5 + 0.5 * sin(T * 4));
      mid(bookTitle, 352, 44, V, 'b');
      if (u > dur - 1.14) rect(0, 0, W, H, N, 0, sm((u - dur + 1.14) / 1.14));
      break;
    default:
      fill(V);
      mid(x, 740, 85, N);
      mid(p.body || p.sub, 940, 48, N);
  }
}
const KCOL = Z;
function leadDeck(p, bg, fg, ac) {
  title(p.title, 352, fg, 97);
  if (p.eyebrow) slide(p.eyebrow, 80, 486, 42, fg, 'b', 0.24);
}

// Time runs from the centre outwards. Each band partitions the text
// messages that could be assigned a single primary work topic.
const disc = { x: 156, y: 945, hole: 146, edge: 701, span: Math.PI };
const hues = {
  视觉与设计: '#b689ff',
  工具与自动化: '#82b1ff',
  商品与供应链: '#36e0c0',
  品牌与营销: '#f28bc6',
  工程开发: '#8b79f2',
  部署与运维: '#79d5f1',
  项目与协作: '#f7b576',
  文档与知识: '#82d696',
  数据与分析: '#b1d468',
  学习与研究: '#f2c594',
  音视频创作: '#e66192',
};
const abbr = {
  视觉与设计: '设计',
  工具与自动化: '工具',
  商品与供应链: '供应链',
  品牌与营销: '品牌',
  工程开发: '开发',
  部署与运维: '运维',
  项目与协作: '协作',
  文档与知识: '文档',
  数据与分析: '数据',
  学习与研究: '学习',
  音视频创作: '音视频',
};
const mixFor = (m) => an.monthly?.find((z) => z.month === m.month)?.mix || [];
const hue = (n) => hues[n] || '#A79DBF';
const leadName = (m) => mixFor(m)[0]?.[0] || '';
const discCache = new Map();
function noiseSeed(n) {
  let s = n * 9817 + 38371;
  return () => (s = (Math.imul(1664525, s) + 1013904223) >>> 0) / 4294967296;
}
function sector(cx, cy, ri, ro, start, end) {
  g.beginPath();
  g.arc(cx, cy, ro, start, end);
  g.arc(cx, cy, ri, end, start, true);
  g.closePath();
}
function ringMap(group) {
  const key = group.map((m) => m.month).join('_');
  if (discCache.has(key)) return discCache.get(key);
  const sheet = document.createElement('canvas');
  sheet.width = W;
  sheet.height = H;
  const main = g,
    oldInk = inkAlpha;
  inkAlpha = 1;
  g = sheet.getContext('2d', { alpha: true });
  const { x, y, hole, edge, span } = disc,
    h = (edge - hole) / group.length,
    wide = group.length <= 3;
  let rand = noiseSeed(141),
    ink = '#07070d';
  g.lineCap = 'butt';
  group.forEach((m, j) => {
    const mix = mixFor(m),
      ri = hole + j * h,
      ro = ri + h - 1.7,
      rc = ri + h * 0.54;
    const n = mix.reduce((s, b) => s + b[1], 0),
      tags = [];
    let cursor = -PI / 2;
    if (!n) {
      sector(x, y, ri, ro, cursor, cursor + span);
      g.fillStyle = '#36384a';
      g.fill();
      tags.push({ a: cursor + 0.4, name: '未归类', f: 30 });
    }
    for (let [k, v] of mix) {
      const end = cursor + (v / n) * span,
        color = hue(k);
      sector(x, y, ri, ro, cursor, end);
      let grad = g.createRadialGradient(x, y, ri, x, y, ro);
      grad.addColorStop(0, color + '5f');
      grad.addColorStop(0.42, color + 'ad');
      grad.addColorStop(0.9, color + 'f5');
      grad.addColorStop(1, color);
      g.fillStyle = grad;
      g.fill();
      const a = end - cursor;
      let rays = max(2, Math.ceil((a * ro) / 1.62));
      for (let r = 0; r < rays; r++) {
        let phase = cursor + (a * r) / rays,
          rx = cos(phase),
          ry = sin(phase),
          weight = rand();
        g.beginPath();
        g.moveTo(x + ri * rx, y + ri * ry);
        g.lineTo(x + ro * rx, y + ro * ry);
        g.strokeStyle = weight > 0.84 ? '#fff' : '#02020e';
        g.globalAlpha = weight > 0.84 ? 0.12 * rand() : 0.14 * rand() + 0.53 * rand() ** 4;
        g.lineWidth = ((rand() * 0.85 + 0.85) * ro) / 790;
        g.stroke();
      }
      g.globalAlpha = 1;
      line(x + ri * cos(cursor), y + ri * sin(cursor), x + ro * cos(cursor), y + ro * sin(cursor), ink, 2, 0.63);
      let share = round((100 * v) / n) + '%',
        tag = (abbr[k] || k) + ' ' + share,
        available = a * rc;
      if (available > (wide ? 131 : 89) && tags.length < (wide ? 4 : 1)) {
        let f = min(wide ? 40 : 30, max(27, available / 5.6));
        let amount = min(available - 14, f * (tag.length * 0.78 + 0.6)),
          angle = cursor + min(a * 0.48, (amount * 0.57 + 18) / rc);
        tags.push({ a: angle, name: tag, f, mx: amount });
      }
      cursor = end;
    }
    tags.forEach(({ a: angle, name, f, mx }) => {
      move(x + cos(angle) * rc, y + sin(angle) * rc, (angle * 180) / PI + (angle <= 0 ? 90 : -90));
      g.shadowColor = '#07031d';
      g.shadowBlur = 11;
      g.shadowOffsetY = 2;
      txt(name, 0, 0, f, '#ffffff', 'b', 0.5, mx || 150);
      end();
    });
    txt(p2(m.month) + '月', x - 21, y - rc, wide ? 38 : 31, '#f7f6ff', 'b', 1, 113);
  });
  g = main;
  inkAlpha = oldInk;
  if (discCache.size >= 5) discCache.delete(discCache.keys().next().value);
  discCache.set(key, sheet);
  return sheet;
}
function hitRing(x, y) {
  let radius = Math.hypot(x - disc.x, y - disc.y),
    set = window.shownMonths || usable;
  if (x < disc.x && y > disc.y) return -1;
  if (x < disc.x) radius = disc.y - y;
  if (radius < disc.hole || radius > disc.edge) return -1;
  return set[floor(((radius - disc.hole) / (disc.edge - disc.hole)) * set.length)]?.month - 1;
}
function showTime(u) {
  if (window.fixedMonth != null) return { chosen: window.fixedMonth, glow: 1 };
  const step = 10.5 / usable.length;
  const cursor = (u - 1.05) / step,
    slot = floor(cursor),
    frac = cursor - slot;
  if (slot < 0 || slot >= usable.length) return { chosen: null, glow: 0 };
  return { chosen: usable[slot].month - 1, glow: sm(frac / 0.24) * sm((1 - frac) / 0.24) };
}
function showCaption(m, alpha) {
  if (alpha <= 0) return;
  let mix = m ? mixFor(m) : an.mix || [],
    n = mix.reduce((sum, row) => sum + row[1], 0);
  let detail = n
    ? (m ? m.month + ' 月' : '全年') + ' · ' + mix[0][0] + '  ' + round((mix[0][1] * 100) / n) + '%'
    : '暂无可分类的消息';
  let label = m ? m.title : mix[0]?.[0] || '工作分布';
  save();
  g.globalAlpha = alpha * inkAlpha;
  txt(
    m ? p2(m.month) + ' 月  /  ' + fmt(m.n) + ' 条' : '全年  /  ' + usable.length + ' 个月',
    1000,
    1477,
    34,
    '#c0bbda',
    'b',
    1,
    379,
  );
  txt(label, 1001, 1572 + 10 * (1 - alpha), 58, '#ffb3d2', 'h', 1, 451);
  txt(detail, 1001, 1651, 37, '#FDFBFF', 'm', 1, 574);
  end();
}
function paintDisc() {
  const { x, y, hole, edge } = disc;
  let { chosen, glow } = showTime(u),
    h = (edge - hole) / usable.length;
  window.shownMonths = usable;
  window.selectedMonth = chosen;
  const album = ringMap(usable);
  g.drawImage(album, 0, 0);
  usable.forEach((m, j) => {
    let ri = hole + j * h,
      ro = ri + h - 1.7;
    let w = m.month - 1 === chosen ? glow : 0;
    if (!w) return;
    let k = (ri + ro) * 0.5;
    save();
    g.globalAlpha = 0.85 * w;
    g.shadowColor = '#e9d8ff';
    g.shadowBlur = 8;
    g.lineWidth = 2.4;
    g.strokeStyle = '#fff6d9';
    g.lineCap = 'round';
    for (let r of [ri, ro]) {
      g.beginPath();
      g.arc(x, y, r, -PI / 2, PI / 2);
      g.stroke();
    }
    g.shadowBlur = 0;
    circle(29, y - k, 9, '#FFCF7B');
    line(45, y - k + 23, x - 21, y - k + 23, '#FFCF7B', 2, w);

    end();
  });
  if (chosen != null) {
    showCaption(calendar[chosen], glow);
  } else {
    let op = u > 11.4 ? sm((u - 11.55) / 0.4) : 1 - sm((u - 0.74) / 0.31);
    showCaption(null, op * sm((u - 0.12) / 0.28));
  }
}
function immersion() {
  const { x, y, edge, hole } = disc;
  fill('#06060D');
  halo(844, 296, 711, '#47378A', 0.18);
  halo(84, 1774, 663, '#77385A', 0.28);
  let show = sm(u / 1.12);
  window.shownMonths = usable;
  let rand = noiseSeed(303);
  save();
  g.globalCompositeOperation = 'lighter';
  for (let j = 0; j < 435; j++) {
    let a = -PI / 2 + PI * rand(),
      len = 160 + rand() * 630,
      flicker = 0.6 + 0.37 * cos(T * 0.69 + 13 * a + rand() * 3);
    if ((a + PI / 2) / PI > show) continue;
    let rx = cos(a),
      ry = sin(a),
      base = edge - 3,
      stretch = min(0.93, 0.32 + flicker * 0.54 + 0.065 * energy);
    const q = g.createLinearGradient(
      x + rx * base,
      y + ry * base,
      x + rx * (edge + len * stretch),
      y + ry * (edge + len * stretch),
    );
    const h = colors[j % 12];
    q.addColorStop(0, h);
    q.addColorStop(1, h + '00');
    line(
      x + rx * base,
      y + ry * base,
      x + rx * (edge + len * stretch),
      y + ry * (edge + len * stretch),
      q,
      rand() * 4 + 0.25,
      0.105 * rand() * flicker,
    );
  }
  end();
  paintDisc();
  // Intentionally align the small light source at the record spindle.
  halo(x, y, 148, '#9671e9', 0.43);
  halo(x, y, 68, '#fff9eb', 0.58);
  for (let j = 0; j < 14; j++) {
    let angle = (TAU * j) / 14 + 0.14 * sin(T * 0.42 + j),
      r = 42 + (j % 5) * 14;
    line(x, y, x + cos(angle) * r, y + sin(angle) * r, colors[j % 12], 1.8, 0.57);
  }
  star(x, y, 41 + 5 * sin(u * 2), '#fff9e6', 4, T * 0.3, 0.14);
  rect(0, 0, W, 245, gradient(0, 0, 0, 245, ['#090914', '#090914bb', '#09091400']));
  txt('工作主题演变', 62, 111, 64, WHT, 'h');
  txt('内圈到外圈，按有记录的月份排列', 66, 190, 32, '#b7b5c7', 'm');
  txt(d.year, 1000, 116, 46, V, 'n', 1);
  let yy = 1762;
  txt('每圈一个月   ·   扇区为当月可分类工作消息的主题占比', 66, yy, 29, '#bbb7cc', 'm', 0, 871);
  txt(p2(I + 1), 1000, yy, 29, '#bbb7cc', 's', 1);
}

function boards(p, fg, ac) {
  let cl = palette[p.color || 0];
  if (p.kind === 'radar') {
    immersion();
    return;
  }
  if (p.kind === 'season') {
    let n = p.months.length,
      y0 = 485,
      h = 1117 / n,
      tone = [
        ['#FBF5CE', '#BBFB9C', '#82D9FF'],
        ['#E0F6FF', '#BAAEFF', '#FFB0D1'],
        ['#FFE8AC', '#FF956B', '#F6899D'],
      ][p.j % 3];
    fill(gradient(180, 0, 725, H, tone));
    halo(800 + 162 * sin(T), 730, 696, '#ffffff', 0.42);
    header(p.name, N);
    title(['你在做什么？', '主线悄悄换了。', '后来，又多了这些。'][p.j % 3], 306, N, 84);
    p.months.forEach((m, j) => {
      let f = out((u - 0.065 - j * 0.27) / 0.62),
        y = y0 + h * j + 95 * (1 - f);
      if (!f) return;
      line(75, y, 1000, y, N, 1.8, 0.56);
      txt(p2(m.month), 66, y + h * 0.31, 102, N, 'n', 0, 177);
      txt(m.title, 275, y + h * 0.3, 59, N, 'h', 0, 710);
      txt(fmt(m.n) + ' 条', 80, y + h * 0.615, 34, N, 'b');
      txt(
        (m.projects.length ? m.projects : m.keywords).slice(0, 3).join('  /  ') || m.summary,
        277,
        y + h * 0.616,
        39,
        N,
        'm',
        0,
        716,
      );
      rect(278, y + h * 0.84, ((711 * m.n) / max(1, ...d.months)) * f, 9, N, 5);
    });
    footer('按月整理   /   数字为当月消息数', N);
    return;
  }
  if (p.kind === 'topics' || p.kind === 'intents' || p.kind === 'keywords') {
    let is = p.kind === 'topics',
      items =
        (is
          ? an.topics
          : p.kind === 'intents'
            ? an.intents
            : (an.keywords || []).map(([name, n]) => ({ name, n }))) || [];
    items = items.filter((o) => o.n > 0).slice(0, 6);
    let bg = is ? N : '#F6F1E4',
      color = is ? WHT : N;
    fill(bg);
    header(p.name, color);
    title(
      is ? '你的工作分布' : p.kind === 'keywords' ? '反复出现的关键词' : '你怎么给我派活？',
      325,
      is ? V : N,
      92,
    );
    if (!items.length) {
      mid('还没有足够的文字样本', 930, 61, color);
      return;
    }
    if (is) {
      let all = items.reduce((sum, x) => sum + x.n, 0),
        st = -PI / 2;
      items.forEach(({ n }, i) => {
        let phase = (TAU * n) / all,
          ext = st + phase * out((u - 0.07 * i) / 1.1);
        save();
        g.beginPath();
        g.arc(540, 791, 281, st, ext);
        g.strokeStyle = [L, V, R, M, A, Y][i];
        g.lineCap = 'butt';
        g.lineWidth = 138 + 3 * sin(T + i);
        g.stroke();
        end();
        st += phase;
      });
      mid(items[0].name, 768, 52, L, 'h', 409);
      mid(fmt(items[0].n) + ' 条', 862, 41, WHT, 'b');
      items.forEach(({ name, n }, j) => {
        let x = 83 + (j % 2) * 483,
          y = 1250 + floor(j / 2) * 120;
        circle(x + 14, y, 14, [L, V, R, M, A, Y][j]);
        txt(name, x + 48, y, 39, WHT, 'b', 0, 262);
        txt(fmt(n), x + 421, y, 44, WHT, 'n', 1, 136);
      });
    } else {
      items.forEach(({ name, n, terms }, j) => {
        let f = out((u - 0.116 * j) / 0.73),
          y = 535 + j * 177;
        txt(name, 76, y, 52, N, 'h', 0, 408, f);
        txt(
          (terms || [])
            .slice(0, 3)
            .map((t) => t[0])
            .join('  '),
          505,
          y,
          30,
          N,
          'm',
          0,
          314,
          f,
        );
        txt(fmt(n), 996, y, 49, N, 'n', 1, 175, f);
        rect(76, y + 62, 918, 21, '#DFDACE', 11);
        rect(76, y + 62, (918 * f * n) / items[0].n, 21, [Z, R, '#00836A', '#DE507F', '#D08800', N][j], 11);
      });
    }
    footer(is ? '前六类词表命中数，可重复归类。' : '数字为提到这类需求的消息数，可重复归类。', color);
    return;
  }
  if (p.kind === 'exact') {
    fill(Z);
    header('短指令排行榜', WHT);
    let ls = d.exactCommands || [];
    title('你就说了这么几个字', 325, L, 78);
    if (ls.length) {
      let w = ls[0];
      mid(w[0], 666, 226, WHT, 'h', 961, out(u / 0.54));
      pill('整句出现 ' + w[1] + ' 次', 540, 910, 512, L, N, -5, 52);
      rows(
        ls.slice(1, 5).map((v, j) => [v[0], v[1] + ' 次']),
        1104,
        135,
        WHT,
        WHT,
        0.55,
      );
    } else mid('没有命中预设的短指令。', 932, 63, WHT);
    footer('只统计整条消息完全相同的候选短句。', WHT);
    return;
  }
  if (p.kind === 'type') {
    fill(N);
    halo(540 + cos(T) * 147, 800, 971, '#3F2978', 0.73);
    header('年度协作画像   /   MBTI 风格', V);
    title('四个字母，怎么来的？', 307, WHT, 81);
    if (!axes.length) mid('文字样本还不够。', 891, 81, WHT);
    axes.forEach(({ left, right, a, b, pair, pctA, letter }, j) => {
      let color = [V, Y, A, L][j],
        y = 563 + j * 279,
        f = out((u - 0.17 - j * 0.53) / 0.7),
        sel = letter === pair[0];
      txt(pair[0] + '   ' + left, 76, y, 52, sel ? color : WHT, 'b', 0, 444, f);
      txt(right + '   ' + pair[1], 999, y, 52, !sel ? color : WHT, 'b', 1, 444, f);
      let n = (pctA ?? 50) / 100;
      rect(76, y + 84, 922, 34, '#454250', 18);
      let w = 922 * (sel ? n : 1 - n) * f;
      rect(sel ? 76 : 998 - w, y + 84, w, 34, color, 18);
      let cx = 76 + 922 * (0.5 + (n - 0.5) * f);
      circle(cx, y + 101, 47, color);
      txt(letter, cx, y + 101, 46, N, 'n', 0.5);
      txt(a + ' 条', 78, y + 156, 30, WHT, 'm');
      txt(b + ' 条', 998, y + 156, 30, WHT, 'm', 1);
    });
    footer('根据对话用词推测工作偏好，仅供娱乐。', V);
    return;
  }
}

// All motion is evaluated at absolute time, including the offline exporter.
const smoother = (x) => ((x = sat(x)), x * x * x * (10 + x * (-15 + 6 * x)));
let inkAlpha = 1;
const mainCanvas = g,
  layers = new Map();
function surface(key, w = W, h = H) {
  if (!layers.has(key)) {
    let a = document.createElement('canvas');
    a.width = w;
    a.height = h;
    layers.set(key, a);
  }
  return layers.get(key);
}
function phase(time) {
  let curve = d.pulse;
  if (!curve?.length) return 0.5 + 0.42 * cos(time * 4 * PI);
  let v = sat(time / total) * curve.length,
    n = min(curve.length - 1, floor(v));
  return curve[n] + (curve[min(n + 1, curve.length - 1)] - curve[n]) * (v - n);
}
function context(index, time, elapsed) {
  T = time;
  I = index;
  dur = pages[index].seconds;
  u = elapsed;
  pct = sat(u / dur);
  energy = phase(time);
}
function chapter(index, time, opacity = 1) {
  let p = pages[index];
  let elapsed = time - p.time;
  if (index > 0 && index !== pages.length - 1) elapsed += 0.31;
  context(index, time, max(0, elapsed));
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-over';
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.imageSmoothingQuality = 'low';
  inkAlpha = opacity;
  save();
  run(p);
  end();
  inkAlpha = 1;
}
function composite(prev, next, x, mode = 0, forward = 1) {
  const f = smoother(x);
  g = mainCanvas;
  save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'low';
  if (mode === 0) {
    // Same-luminance shots dissolve with a tiny optical push.
    let z = 1 + 0.026 * f,
      zz = 1 + 0.022 * (1 - f);
    g.drawImage(prev, (W * (1 - z)) / 2, (H * (1 - z)) / 2, W * z, H * z);
    g.globalAlpha = f;
    g.drawImage(next, (W * (1 - zz)) / 2, (H * (1 - zz)) / 2, W * zz, H * zz);
  } else {
    // A moving matte exposes the live incoming scene; no solid frames.
    const bottom = H + 195,
      v = (1 - f) * (bottom + 160) - 112;
    g.drawImage(prev, 0, -f * 65, W, H + f * 65);
    let bend = mode === 1 ? 1 : -1,
      lead = 38 + 42 * sin(PI * f);
    g.beginPath();
    g.moveTo(-2, v + lead * bend);
    g.bezierCurveTo(280, v - 174 * bend, 800, v + 143 * bend, W + 2, v - lead * bend);
    g.lineTo(W + 2, H + 2);
    g.lineTo(-2, H + 2);
    g.closePath();
    g.clip();
    let extra = 1 + 0.034 * (1 - f);
    g.drawImage(next, (W * (1 - extra)) / 2, (1 - f) * 128, W * extra, H * extra);
  }
  end();
}
function render(time) {
  let sec = min(total - 0.00001, max(0, time)),
    i = pages.findIndex((p) => sec < p.time + p.seconds),
    p = pages[i],
    local = sec - p.time;
  let boundary = local < 0.58 ? i : i + 1;
  let lead = pages[boundary - 1],
    post = pages[boundary];
  let cross = post?.time - sec,
    soft =
      post && ['quote', 'cover', 'night', 'shift', 'radar', 'award', 'end', 'notes', 'token'].includes(post.kind);
  let span = soft ? 1.04 : 0.84;
  if (lead && post && abs(cross) < span * 0.5) {
    let a = surface('current'),
      b = surface('following');
    g = a.getContext('2d', { alpha: false });
    chapter(boundary - 1, sec, soft ? sm((cross + 0.015) / 0.47) : 1);
    g = b.getContext('2d', { alpha: false });
    chapter(boundary, sec, soft ? sm((0.035 - cross) / 0.38) : 1);
    composite(a, b, 0.5 - cross / span, soft ? 0 : (boundary % 2) + 1);
  } else {
    g = mainCanvas;
    chapter(i, sec);
  }
  context(i, sec, local);
}
function animateNavigation(from, to, x) {
  const f = smoother(x),
    canvas = mainCanvas;
  canvas.save();
  canvas.resetTransform();
  canvas.globalAlpha = 1;
  let next = surface('following');
  if (from === to) {
    canvas.drawImage(next, 0, 0);
    canvas.restore();
    return;
  }
  let delta = round(H * f) * (from > to ? 1 : -1);
  canvas.drawImage(surface('current'), 0, delta);
  canvas.drawImage(next, 0, delta + (from > to ? -H : H));
  canvas.restore();
}
function freezeNavigation(next) {
  let current = surface('current');
  current.getContext('2d', { alpha: false }).drawImage(cv, 0, 0);
  render(next);
  surface('following').getContext('2d', { alpha: false }).drawImage(cv, 0, 0);
}

const ready = Promise.all([
  document.fonts.load('900 80px Block'),
  document.fonts.load('900 80px RecapSans', '年度回顾浏览'),
  document.fonts.load('540 80px RecapSans', '工作主题演变'),
  document.fonts.load('620 32px RecapSans', '12 月 — 12:34:56'),
  ...Object.entries(im).map(async ([k, v]) => {
    let a = new Image();
    a.src = v;
    await a.decode();
    if (innerWidth < 650 && window.createImageBitmap) {
      try {
        imgs[k] = await createImageBitmap(a, {
          resizeWidth: Math.round(a.width / 16) * 8,
          resizeHeight: Math.round(a.height / 16) * 8,
          resizeQuality: 'high',
        });
        a.src = '';
        return;
      } catch (e) {}
    }
    imgs[k] = a;
  }),
]).then(() => {
  render(0);
  return true;
});
window.recap = { ready, duration: total, render, pages };
