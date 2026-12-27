(() => {
  if (location.search === '?render') return;
  const $ = (x) => document.getElementById(x),
    bar = $('bar'),
    panel = $('dlg'),
    body = $('content'),
    slider = $('slider'),
    music = PACK.sound ? new Audio(PACK.sound) : null;
  if (!music) $('music').hidden = true;
  document.querySelector('#controls strong').textContent = bookTitle;
  const names = ['项目与作品', 'Skills', '插件', 'MCP', '软件与命令行', '本地组件'];
  let idx = 2,
    pos = pages[2].time + 2.6,
    playing = false,
    first = true,
    muted = false,
    loaded = false,
    ref = 0,
    last = 0,
    frame = null,
    wheelAt = 0,
    pointer = null,
    infoTimer;
  const message = (s) => {
    let el = $('notice');
    el.textContent = s;
    el.style.display = 'block';
    clearTimeout(infoTimer);
    infoTimer = setTimeout(() => (el.style.display = 'none'), 3100);
  };
  function el(tag, txt, parent = body, cl = '') {
    const e = document.createElement(tag);
    e.textContent = txt;
    if (cl) e.className = cl;
    parent.append(e);
    return e;
  }
  function btn(txt, fn, par = body, cl = '') {
    let e = el('button', txt, par, cl);
    e.onclick = fn;
    return e;
  }
  function sync() {
    $('hint').className = first && !playing ? 'guide' : '';
    $('now').textContent = pages[idx].name;
    slider.value = idx;
    const pp = pages[idx];
    $('hint').textContent = pp.kind === 'radar' ? '点击月份或色环，查看当月分布' : '上滑翻页　·　点击播放从头看';
    if (pp.kind === 'radar' && !playing) $('hint').className = 'guide';
    $('more').textContent =
      {
        cover: '工具与数据',
        radar: '各月分布',
        type: '查看维度',
        award: '查看画像',
        season: '本月详情',
        intents: '查看意图',
        topics: '工作主题',
        summary: '查看画像',
        list: '工具清单',
        grid: '工具清单',
        names: '插件清单',
        notes: '对话金句',
      }[pp.kind] || '年度档案';
    $('pageNo').textContent = p2(idx + 1) + ' / ' + p2(pages.length);
    $('go').textContent = playing ? '暂停' : pos >= total - 0.08 ? '重播' : '播放';
    $('music').textContent = muted ? '静音' : '音乐开';
    cv.setAttribute('aria-label', pages[idx].name + '。上下滑动或按方向键切换');
    [...bar.children].forEach((e, i) => (e.className = i < idx ? 'past' : i === idx ? 'now' : ''));
  }
  let transition = null,
    selected = false;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function stop() {
    playing = false;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    if (transition !== null) {
      cancelAnimationFrame(transition);
      transition = null;
      render(pos);
    }
    if (music) music.pause();
    sync();
  }
  function step(delta) {
    if (first) {
      go(delta > 0 ? 0 : pages.length - 1, delta);
      return;
    }
    go(idx + delta, delta);
  }
  function go(i, direction = 0, immediate = false) {
    if (!loaded) return;
    stop();
    window.fixedMonth = null;
    first = false;
    selected = true;
    let old = idx;
    idx = (pages.length + i) % pages.length;
    let p = pages[idx];
    pos = p.time + (p.kind === 'radar' ? p.seconds - 1.05 : min(p.seconds * 0.79, p.seconds - 1.22));
    const sign = direction || Math.sign(idx - old);
    if (immediate || reduce.matches || old === idx) {
      render(pos);
      sync();
      return;
    }
    freezeNavigation(pos);
    sync();
    let start = performance.now();
    const draw = (now) => {
      let k = sat((now - start) / 440);
      animateNavigation(0, sign, k);
      if (k < 1) {
        transition = requestAnimationFrame(draw);
      } else {
        transition = null;
        render(pos);
      }
    };
    draw(start);
  }
  function tick(now) {
    if (!playing) return;
    // Keep a high-resolution monotonic clock. Let the audio hardware gently
    // correct drift; never seek the track back and forth on every paint.
    let elapsed = max(0, (now - ref) / 1000);
    if (
      music &&
      !music.paused &&
      !music.ended &&
      music.readyState >= 2 &&
      music.currentTime > 0 &&
      !music.seeking
    ) {
      let drift = music.currentTime - elapsed;
      if (abs(drift) > 0.012) {
        let adjust = abs(drift) > 0.27 ? drift : drift * 0.1;
        ref -= adjust * 1000;
        elapsed = max(pos, elapsed + adjust);
      }
    }
    if (elapsed >= total - 0.01) {
      stop();
      idx = pages.length - 1;
      pos = total;
      render(total - 1.5);
      sync();
      return;
    }
    if (now - last > 10) {
      last = now;
      pos = elapsed;
      render(pos);
      if (idx !== I) {
        idx = I;
        sync();
      }
    }
    frame = requestAnimationFrame(tick);
  }
  function play() {
    if (!loaded) return;
    if (playing) {
      stop();
      return;
    }
    if (transition != null) stop();
    window.fixedMonth = null;
    if (first || pos >= total - 0.08) {
      pos = 0;
      idx = 0;
    } else if (selected) pos = pages[idx].time + 0.56;
    first = false;
    selected = false;
    playing = true;
    ref = performance.now() - pos * 1000;
    if (music) {
      music.muted = muted;
      if (abs(music.currentTime - pos) > 0.08) music.currentTime = min(pos, music.duration || pos);
      music.play().catch(() => {
        if (playing) message('当前浏览器未开启声音，可以继续观看。');
      });
    }
    sync();
    frame = requestAnimationFrame(tick);
  }

  function modal(title, tabs = []) {
    stop();
    body.replaceChildren();
    $('heading').textContent = title;
    $('tabs').replaceChildren();
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    for (let t of tabs) btn(t[0], t[1], $('tabs'));
  }
  const tabs = () => [
    ['目录', chapters],
    ['月份', () => months()],
    ['主题', concepts],
    ['工具', tools],
    ['金句', phrases],
    ['画像', () => axisPanel()],
    ['日期', dates],
    ['口径', method],
  ];
  function chapters() {
    modal('跳到一页', tabs());
    pages.forEach((p, i) => {
      let b = btn(
        '',
        () => {
          panel.close();
          go(i);
        },
        body,
        'entry',
      );
      el('em', p2(i + 1), b);
      el('span', p.name, b);
      if (idx === i) b.style.color = '#d5ff5d';
    });
  }
  function tools() {
    modal('年度工具与作品', tabs());
    let records = d.catalog || [
      ...(d.skillNames || []).map((n) => ({ n, c: 1 })),
      ...(d.pluginNames || []).map((n) => ({ n, c: 2 })),
    ];
    el('p', '快照中有 ' + fmt(d.skills || 0) + ' 个顶层技能入口、' + fmt(d.plugins || 0) + ' 条启用插件配置。');
    if (!records.length) {
      el('p', '此报告只包含数量。生成时使用 --include-names 可加入名称。');
      return;
    }
    let cat = el('nav', ''),
      key = -1;
    let f = el('input', '');
    f.placeholder = '查找名称、用途或时间';
    f.type = 'search';
    f.setAttribute('aria-label', '查找年度工具和作品');
    let l = el('p', ''),
      lst = el('div', '');
    function draw() {
      lst.replaceChildren();
      let hits = records.filter(
        (v) =>
          (key === -1 || v.c === key) &&
          [v.n, v.t, v.d, v.s, v.e, names[v.c], v.w].join(' ').toLowerCase().includes(f.value.trim().toLowerCase()),
      );
      l.textContent = hits.length + ' 条匹配记录 · 各项状态分列';
      for (let v of hits) {
        let e = el('div', '', lst, 'entry');
        el('em', names[v.c] || '记录', e);
        el('b', v.n, e);
        if (v.d) el('div', v.d, e);
        el('small', [v.s, v.e].filter(Boolean).join(' · '), e);
      }
    }
    for (let c of [-1, 0, 1, 2, 3, 4, 5]) {
      let n = records.filter((v) => c === -1 || v.c === c).length;
      if (n) {
        let but = btn(
          (c === -1 ? '全部' : names[c]) + ' ' + n,
          () => {
            key = c;
            [...cat.children].forEach((z) => z.classList.toggle('active', z === but));
            draw();
          },
          cat,
          c === -1 ? 'active' : '',
        );
        but.style.fontSize = '13px';
      }
    }
    f.oninput = draw;
    draw();
  }
  function phrases() {
    modal('语气档案', tabs());
    for (let [label, vals] of [
      ['完整短指令', d.exactCommands],
      ['包含这些词的消息', d.commandWords || d.words],
      ['对话摘录', d.quotes],
    ]) {
      if (!vals?.length) continue;
      el('h3', label);
      for (let [a, b] of vals) {
        let div = el('div', '', body, 'entry');
        el('em', typeof b === 'number' ? fmt(b) + ' 次' : a, div);
        el('span', typeof b === 'number' ? a : b, div);
      }
    }
  }
  function dates() {
    modal('那些特别的日子', tabs());
    el('p', '最密集的一天是 ' + d.peak + '，共有 ' + fmt(d.peakN) + ' 条消息。');
    let ls = Object.entries(d.daily || {}).sort((x, y) => y[1] - x[1]);
    let nav = el('nav', ''),
      lst = el('div', '');
    function load(kind) {
      lst.replaceChildren();
      let arr =
        kind === 't'
          ? Object.entries(d.tokenDaily || {}).sort((x, y) => y[1] - x[1])
          : kind === 'd'
            ? [...ls].sort().reverse()
            : ls;
      for (let [date, v] of arr) {
        let e = el('div', '', lst, 'entry');
        el('em', date, e);
        el('b', fmt(v) + (kind === 't' ? ' Token' : ' 条消息'), e);
        if (d.moments?.[date]) el('div', d.moments[date], e);
      }
    }
    btn('消息最多', () => load('n'), nav);
    if (d.tokens) btn('Token 最高', () => load('t'), nav);
    btn('按日期', () => load('d'), nav);
    load('n');
  }

  function months(chosen = hot, segment = -1) {
    modal('工作主题演变', tabs());
    let m = calendar[chosen];
    window.fixedMonth = chosen;
    if (pages[idx].kind === 'radar') {
      pos = pages[idx].time + pages[idx].seconds - 1.12;
      selected = true;
      render(pos);
    }
    const monthsBar = el('nav', '');
    active.forEach((z) => {
      let j = z.month - 1;
      let b = btn(p2(j + 1) + ' 月', () => months(j), monthsBar, j === chosen ? 'active' : '');
      b.setAttribute('aria-label', '选择 ' + (j + 1) + ' 月');
      b.style.padding = '6px 12px';
    });
    el('h3', m.month + ' 月 · ' + m.title);
    el('p', m.summary);
    el(
      'small',
      fmt(m.n) +
        ' 条消息　' +
        Object.keys(d.daily || {}).filter((v) => Number(v.slice(5, 7)) === chosen + 1).length +
        ' 个活跃日',
    );
    if (segment >= 0 && mixFor(m).length) {
      const mix = mixFor(m),
        n = mix.reduce((sum, z) => sum + z[1], 0);
      let cum = 0;
      const hit = mix.find((z) => {
        cum += z[1];
        return segment * n <= cum;
      });
      if (hit) {
        const tag = el('div', hit[0] + '　' + hit[1] + ' 条　' + ((100 * hit[1]) / n).toFixed(1) + '%');
        tag.style.cssText =
          'font-weight:800;margin:15px 0;padding:12px 15px;border-radius:14px;background:' +
          hue(hit[0]) +
          ';color:#090916';
      }
    }
    if (m.projects.length)
      for (let [i, v] of m.projects.entries()) {
        let li = el('div', '', body, 'entry');
        el('em', p2(i + 1), li);
        el('span', v, li);
      }
    if (m.keywords.length) el('p', m.keywords.join('   /   '));
    if (m.quote) {
      el('em', m.date + '   ·   对话摘录');
      el('h3', '“' + m.quote + '”');
    }
    if (m.op) el('p', '最常见的提示词意图　' + m.op);
    let stats = an.monthly?.find((x) => x.month === m.month);
    if (stats?.keywords?.length)
      el('small', '词表提及　' + stats.keywords.map(([a, b]) => a + ' ' + b + ' 次').join('　'));
    const mix = mixFor(m),
      den = mix.reduce((v, b) => v + b[1], 0);
    if (den) {
      el('h3', '这个月的工作构成');
      el('small', den + ' 条消息可归入工作主题，每条只算入一个主主题。');
      for (let [name, n] of mix) {
        const e = el('div', '', body, 'entry'),
          dot = el('span', '●  ', e);
        dot.style.color = hue(name);
        el('b', name, e);
        el('em', '　' + n + ' 条 · ' + ((n * 100) / den).toFixed(1) + '%', e);
      }
    }
    const nav = el('nav', '');
    if (m.n)
      btn(
        '高亮这个月',
        () => {
          panel.close();
          go(
            pages.findIndex((x) => x.kind === 'radar'),
            0,
            true,
          );
          window.fixedMonth = chosen;
          render(pos);
          sync();
        },
        nav,
      );
    btn(
      '看全年',
      () => {
        panel.close();
        go(
          pages.findIndex((x) => x.kind === 'radar'),
          0,
          true,
        );
      },
      nav,
    );
  }
  function concepts() {
    modal('工作和提问方式', tabs());
    el(
      'p',
      '共有 ' + fmt(an.n || 0) + ' 条可分析文字，' + fmt(an.workN || 0) + ' 条命中了工作主题。下列类别可重叠。',
    );
    for (let [head, list] of [
      ['工作主题', an.topics],
      ['提示词意图', an.intents],
    ]) {
      el('h3', head);
      for (let o of list || []) {
        if (!o.n) continue;
        let row = el('div', '', body, 'entry');
        el('b', o.name, row);
        el('em', '　' + o.n + ' 条', row);
        el('small', o.terms.map(([x, n]) => x + '  ' + n).join('　'), row);
        const q = d.examples?.[o.name];
        if (q) el('blockquote', q, row);
      }
    }
    el('h3', '常见关键词');
    el('p', (an.keywords || []).map(([x, n]) => x + ' × ' + n).join('  /  '));
  }
  function axisPanel(j = 0) {
    modal('协作画像', tabs());
    let a = mt.axes?.[j];
    if (!a) {
      el('p', '还没有足够的文字记录。');
      return;
    }
    el('h3', (mt.type === '????' ? '样本不足' : mt.type) + ' · ' + mt.tag);
    el('p', mt.summary);
    let nav = el('nav', '');
    axes.forEach((v, i) => btn(v.pair[0] + ' / ' + v.pair[1], () => axisPanel(i), nav, i === j ? 'active' : ''));
    for (let [u, l, n, ratio, ex] of [
      [a.pair[0], a.left, a.a, a.pctA, a.examplesA],
      [a.pair[1], a.right, a.b, a.pctB, a.examplesB],
    ]) {
      let row = el('div', '', body, 'entry');
      el('b', u + ' · ' + l, row);
      el('p', n + ' 条' + (ratio == null ? '' : '　' + ratio + '%'), row);
      el('small', '词表线索　' + (ex || []).join(' / '), row);
    }
    el(
      'p',
      a.letter === '?'
        ? '这一组还分不出偏好。'
        : (Math.abs(a.pctA - a.pctB) < 10 ? '这两边相当接近。' : '') +
            '用词较偏向 ' +
            a.letter +
            '，两侧差 ' +
            Math.abs(a.a - a.b) +
            ' 条。',
    );
    el('small', mt.note);
  }
  function inspect() {
    let p = pages[idx];
    if (p.kind === 'radar') months(window.fixedMonth ?? window.selectedMonth ?? hot);
    else if (p.kind === 'season') months(p.months[0].month - 1);
    else if (['award', 'type', 'summary'].includes(p.kind)) axisPanel();
    else if (['token', 'peak', 'days', 'month', 'hour', 'night'].includes(p.kind)) dates();
    else if (['intents', 'topics', 'keywords'].includes(p.kind)) concepts();
    else if (['opening', 'quote', 'exact', 'notes', 'phrases', 'repeat'].includes(p.kind)) phrases();
    else tools();
  }

  function method() {
    modal('数字从哪里来', tabs());
    el('h3', d.first + ' — ' + d.snapshot);
    if (!d.methods && an.mixNote) el('p', an.mixNote);
    for (let detail of d.methods || [
      '从本地可读取的记录汇总，按设备时间分组。',
      '短指令在候选清单内匹配，消息可同时含多个词。',
      'Token 为用量事件的估算，含缓存输入，不能作为账单依据。',
      '技能、插件取生成时的本地快照。',
    ])
      el('p', detail);
    for (let n of d.notes || []) el('small', n);
    for (let n of an.notes || []) el('small', n);
    el('p', '个人作品，与 OpenAI 无官方关联。');
    el('small', '字体使用 Archivo Black 和思源黑体（简体中文）。许可文本保存在文件中。');
  }
  function saveAs(b, n) {
    let a = document.createElement('a'),
      href = URL.createObjectURL(b);
    a.href = href;
    a.download = n;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 45000);
  }
  function share() {
    let cur = idx;
    modal('把这一年带走');
    let img = el('img', '');
    img.alt = '待分享的年报海报';
    let blob = null;
    const draw = (i) => {
      let pg = pages[i],
        remember = window.fixedMonth;
      if (pg.kind === 'radar') window.fixedMonth = null;
      render(pg.time + (pg.kind === 'radar' ? pg.seconds - 1.05 : pg.seconds * 0.755));
      img.src = cv.toDataURL('image/png');
      blob = new Blob([bin(img.src.split(',')[1])], { type: 'image/png' });
      window.fixedMonth = remember;
      render(pos >= total ? total - 1.5 : pos);
    };
    draw(pages.findIndex((x) => x.kind === 'summary'));
    let options = el('nav', '');
    btn('本页', () => draw(cur), options);
    btn('封面', () => draw(2), options);
    btn('年度海报', () => draw(pages.findIndex((p) => p.kind === 'summary')), options);
    btn('月份分布', () => draw(pages.findIndex((p) => p.kind === 'radar')), options);
    el('p', '选择海报保存，或直接转发这份单文件 HTML。');
    let nav = el('nav', '');
    btn('保存图片', () => saveAs(blob, bookTitle + '.png'), nav, 'accent');
    btn(
      '系统分享',
      async () => {
        let f = new File([blob], bookTitle + '.png', { type: 'image/png' });
        try {
          if (navigator.canShare?.({ files: [f] })) await navigator.share({ title: bookTitle, files: [f] });
          else {
            saveAs(blob, bookTitle + '.png');
            message('此设备不支持直接分享，已改为保存图片。');
          }
        } catch (e) {
          if (e.name !== 'AbortError') message('请点保存图片，或长按海报保存。');
        }
      },
      nav,
    );
  }
  function bin(str) {
    let a = atob(str),
      v = new Uint8Array(a.length);
    for (let i = 0; i < a.length; i++) v[i] = a.charCodeAt(i);
    return v;
  }
  pages.forEach(() => el('i', '', bar));
  slider.max = pages.length - 1;
  ready
    .then(() => {
      loaded = true;
      render(pos);
      sync();
      $('prev').onclick = () => step(-1);
      $('next').onclick = () => step(1);
      $('go').onclick = play;
      slider.oninput = (e) => go(Number(e.target.value), 0, true);
      $('music').onclick = () => {
        if (!music) return;
        muted = !muted;
        music.muted = muted;
        sync();
        if (!playing) message(muted ? '播放时静音' : '点击播放即可听到音乐');
      };
      $('index').onclick = chapters;
      $('more').onclick = inspect;
      $('share').onclick = share;
      $('close').onclick = () => panel.close();
      cv.onpointerdown = (e) => {
        pointer = [e.clientX, e.clientY];
        cv.setPointerCapture(e.pointerId);
      };
      cv.onpointercancel = () => (pointer = null);
      cv.onpointerup = (e) => {
        if (!pointer) return;
        let x = e.clientX - pointer[0],
          y = e.clientY - pointer[1],
          r = cv.getBoundingClientRect();
        pointer = null;
        if (max(abs(x), abs(y)) > 26) step((abs(y) > abs(x) ? y : x) > 0 ? -1 : 1);
        else {
          let x = ((e.clientX - r.x) * 1080) / r.width,
            y = ((e.clientY - r.y) * 1920) / r.height,
            kind = pages[idx].kind;
          if (kind === 'radar' && hitRing(x, y) >= 0)
            months(hitRing(x, y), x <= disc.x ? -1 : (Math.atan2(y - disc.y, x - disc.x) + PI / 2) / PI);
          else if (kind === 'radar' && Math.hypot(x - disc.x, y - disc.y) < disc.hole) {
            go(idx, 0, true);
            message('已回到全年分布。');
          } else if (kind === 'type' && y > 430 && y < 1610) axisPanel(min(3, max(0, floor((y - 430) / 279))));
          else if (kind === 'season' && y > 478 && y < 1603) {
            let v = pages[idx].months;
            months(v[min(v.length - 1, max(0, floor(((y - 485) * v.length) / 1117)))].month - 1);
          } else if (['topics', 'intents', 'keywords'].includes(kind) && x > 252 && x < 845 && y > 420 && y < 1530)
            concepts();
          else step(x < 344 ? -1 : 1);
        }
      };
      window.addEventListener(
        'wheel',
        (e) => {
          if (panel.open || abs(e.deltaY) < 8) return;
          e.preventDefault();
          let now = performance.now();
          if (now - wheelAt > 410) {
            wheelAt = now;
            step(Math.sign(e.deltaY));
          }
        },
        { passive: false },
      );
      window.addEventListener('keydown', (e) => {
        if (panel.open || e.target === slider) return;
        let key = e.key;
        if (['ArrowRight', 'ArrowDown', 'PageDown'].includes(key)) {
          e.preventDefault();
          step(1);
        }
        if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(key)) {
          e.preventDefault();
          step(-1);
        }
        if (key === 'Home') go(0);
        if (key === 'End') go(pages.length - 1);
        if (key === ' ' && e.target.tagName !== 'BUTTON') {
          e.preventDefault();
          play();
        }
      });
      document.addEventListener('visibilitychange', () => {
        if (document.hidden && playing) stop();
      });
    })
    .catch((e) => {
      $('now').textContent = '加载失败，请用新版浏览器打开';
      message('年报未能载入，请使用新版浏览器打开');
    });
})();
