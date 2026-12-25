/* Connects the page to the rules. Everything on screen is redrawn from `state`. */
(function () {
  'use strict';

  const { readList, check, MAX_LINES } = window.Checker;
  const { STATES, TYPES } = window.Codes;
  const PAGE = 100; // rows drawn at a time, so a huge list never freezes the page
  const EXAMPLE = [
    'L17110MH1973PLC019786',
    'U72900KA2010PTC086596',
    'AAA-1234',
    'U80902LH2017NPL009999',
    'L85110KA1981PLC01311',
    'U72900KA2O10PTC086596',
  ].join('\n');

  const $ = (id) => document.getElementById(id);
  const box = $('numbers');
  const state = { items: [], skipped: 0, filter: 'all', shown: PAGE, open: new Set() };

  /* ---------- small helpers ---------- */

  // Builds an element. Text always goes in as text, never as HTML, so nothing a
  // person pastes can run as code.
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
    return node;
  }

  const ICONS = {
    valid: 'M4 9.5l3.5 3.5L14.5 5.5',
    invalid: 'M5 5l8 8M13 5l-8 8',
    unusual: 'M9 4v6.5M9 13.8v.2',
    chevron: 'M4.5 7l4.5 4.5L13.5 7',
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 18 18');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(ns, 'path');
    for (const [k, v] of Object.entries({
      d: ICONS[name], fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round',
    })) path.setAttribute(k, v);
    svg.append(path);
    return svg;
  }

  const count = (n, one, many) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;
  const clip = (s, n) => (s.length > n ? `${s.slice(0, n)}…` : s);
  const stacked = () => window.matchMedia('(max-width: 1240px)').matches;
  const recordLink = (id) => `https://www.filesure.in/company/${id.length > 8 ? 'company' : 'llp'}/${encodeURIComponent(id)}`;
  const VERDICT = { valid: 'Valid', invalid: 'Not valid', unusual: 'Valid, but odd' };
  const isOk = (item) => item.status !== 'invalid';

  /* ---------- drawing ---------- */

  function partsList(parts) {
    return el('dl', { class: 'parts' }, parts.map((p) => el('div', {},
      el('dt', {}, p.text), el('dd', {}, p.label), el('dd', {}, p.meaning))));
  }

  // The number itself, with the broken parts marked where they are.
  function numberText(item) {
    if (isOk(item)) return [item.id];
    if (!item.parts) return [clip(item.raw, 60)];
    const dash = item.kind === 'llpin';
    return item.parts.flatMap((p, i) => [
      dash && i > 0 ? '-' : null,
      p.bad ? el('mark', {}, p.text ? clip(p.text, 40) : '?') : p.text,
    ]);
  }

  function cell(name, label, value, whenEmpty) {
    return el('td', { class: `f ${name}${value ? '' : ' none'}`, 'data-label': label }, value || whenEmpty);
  }

  function drawItem(item, index) {
    const { fields } = item;
    const opened = state.open.has(index);
    // Only a valid LLPIN or a broken CIN can have gaps worth explaining.
    const unread = isOk(item) ? 'Not in LLPIN' : item.kind === 'cin' ? 'Can’t tell' : '–';

    const body = el('tbody', { class: item.status },
      el('tr', { class: `main${item.kind === 'unknown' || (item.kind === 'llpin' && !isOk(item)) ? ' blank' : ''}` },
        el('td', { class: 'c-result' }, el('span', { class: 'verdict' }, icon(item.status), VERDICT[item.status])),
        el('td', { class: 'c-number number' }, numberText(item),
          item.repeats && el('span', { class: 'repeat' }, `Repeats line ${item.repeats}`)),
        cell('c-kind', 'Kind', fields.entity, '–'),
        cell('c-listing', 'Listed?', fields.listing, unread),
        cell('c-state', 'State', fields.state, unread),
        cell('c-year', 'Year', fields.year, unread),
        cell('c-type', 'Company type', fields.type, unread),
        el('td', { class: 'end' }, isOk(item) && el('button', {
          class: 'toggle', type: 'button', 'aria-expanded': String(opened), 'aria-label': `Details for ${item.id}`,
          onclick: () => {
            if (opened) state.open.delete(index); else state.open.add(index);
            const fresh = drawItem(item, index);
            body.replaceWith(fresh);
            fresh.querySelector('.toggle').focus();
          },
        }, icon('chevron')))));

    if (item.status === 'invalid') body.append(drawProblems(item));
    if (item.status === 'unusual') {
      body.append(el('tr', { class: 'say' }, el('td', { colspan: 8 }, el('div', { class: 'box' }, el('p', {}, item.notes[0])))));
    }
    if (opened) {
      const notes = item.status === 'unusual' ? item.notes.slice(1) : item.notes;
      body.append(el('tr', { class: 'open' }, el('td', { colspan: 8 },
        partsList(item.parts),
        notes.map((n) => el('p', { class: 'notes' }, n)),
        el('a', { href: recordLink(item.id), target: '_blank', rel: 'noopener' }, 'Open this record on FileSure'))));
    }
    return body;
  }

  function drawProblems(item) {
    const list = item.problems;
    return el('tr', { class: 'say' }, el('td', { colspan: 8 }, el('div', { class: 'box' },
      el('div', {},
        list.length === 1 ? el('p', {}, list[0]) : el('ul', {}, list.map((p) => el('li', {}, p))),
        item.fix && el('p', { class: 'fix' },
          el('span', {}, item.fix.includes('\n') ? 'Split into ' : 'Did you mean ', el('span', { class: 'mono' }, item.fix.replace(/\n/g, ' and ')), '?'),
          el('button', { class: 'link', type: 'button', onclick: () => replaceItem(item) }, 'Use this'))),
      el('button', { class: 'link', type: 'button', onclick: () => goTo(item) }, `Edit line ${item.line}`))));
  }

  function draw() {
    const { items, skipped, filter } = state;
    const has = items.length > 0;
    $('guide').hidden = has;
    $('results').hidden = !has;
    if (!has) return;

    const ok = items.filter(isOk);
    const bad = items.filter((i) => !isOk(i));
    const line = !bad.length ? (items.length === 1 ? 'This number is valid' : `All ${items.length.toLocaleString('en-IN')} are valid`)
      : !ok.length ? (items.length === 1 ? 'This number isn’t valid' : `None of the ${items.length.toLocaleString('en-IN')} are valid`)
        : `${ok.length.toLocaleString('en-IN')} valid, ${bad.length.toLocaleString('en-IN')} not valid`;
    if ($('summary').textContent !== line) $('summary').textContent = line;

    const choices = [['all', 'All', items], ['invalid', 'Not valid', bad], ['valid', 'Valid', ok]];
    $('filters').hidden = !(ok.length && bad.length);
    $('filters').replaceChildren(...choices.map(([key, name, set]) => el('button', {
      type: 'button', 'aria-pressed': String(filter === key),
      onclick: () => {
        state.filter = key; state.shown = PAGE; draw();
        $('filters').querySelector('[aria-pressed="true"]').focus();
      },
    }, `${name} ${set.length.toLocaleString('en-IN')}`)));

    $('banner').hidden = !skipped;
    $('banner').textContent = `Checked the first ${count(MAX_LINES, 'line', 'lines')}. ${count(skipped, 'line was', 'lines were')} left out, so check those separately.`;

    const table = $('results').querySelector('table');
    table.querySelectorAll('tbody').forEach((t) => t.remove());
    const visible = items.map((item, i) => [item, i]).filter(([item]) => filter === 'all' || isOk(item) === (filter === 'valid'));
    table.append(...visible.slice(0, state.shown).map(([item, i]) => drawItem(item, i)));

    const left = visible.length - state.shown;
    $('more').hidden = left <= 0;
    $('more').textContent = `Show ${Math.min(PAGE, left)} more of ${left.toLocaleString('en-IN')} left`;
  }

  /* ---------- checking ---------- */

  // `unfinished` = the person is still typing, so don't call the line under the
  // cursor wrong until they pause.
  function run({ unfinished = false } = {}) {
    const { items, skipped } = readList(box.value);
    let kept = items;
    if (unfinished) {
      const lineNow = box.value.slice(0, box.selectionStart).split('\n').length;
      kept = items.filter((i) => i.line !== lineNow || isOk(i));
    }
    state.items = kept;
    state.skipped = skipped;
    state.shown = PAGE;
    state.open.clear();
    if (!kept.some(isOk) || kept.every(isOk)) state.filter = 'all';
    draw();
  }

  function drawInput() {
    const lines = box.value.split('\n').length;
    const pre = $('gutter').firstElementChild;
    if (Number(pre.dataset.lines) !== lines) {
      pre.dataset.lines = lines;
      pre.textContent = Array.from({ length: lines }, (_, i) => i + 1).join('\n');
    }
    $('clear').hidden = !box.value;
    $('example').hidden = Boolean(box.value);
    setHint();
  }

  function setHint(warning) {
    $('hint').textContent = warning || 'Checked on your device. Your list isn’t sent anywhere.';
    $('hint').classList.toggle('warn', Boolean(warning));
  }

  function showResults() {
    if (!stacked() || !state.items.length) return;
    box.blur(); // put the phone keyboard away
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    $('output').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  }

  let timer;
  function setText(text) {
    clearTimeout(timer);
    box.value = text;
    drawInput();
    run();
  }

  function goTo(item) {
    box.focus();
    box.setSelectionRange(item.start, item.end);
    box.scrollTop = Math.max(0, (item.line - 3) * 26);
  }

  function replaceItem(item) {
    const text = box.value;
    setText(text.slice(0, item.start) + item.fix + text.slice(item.end));
    $('output').focus({ preventScroll: true });
  }

  /* ---------- taking results away ---------- */

  const COLUMNS = [
    ['Line', (i) => i.line],
    ['Number', (i) => (isOk(i) ? i.id : i.raw)],
    ['Result', (i) => VERDICT[i.status]],
    ['Kind', (i) => i.fields.entity || ''],
    ['Listed?', (i) => i.fields.listing || ''],
    ['State', (i) => i.fields.state || ''],
    ['Year', (i) => i.fields.year || ''],
    ['Company type', (i) => i.fields.type || ''],
    ['What is wrong', (i) => (isOk(i) ? (i.status === 'unusual' ? i.notes[0] : '') : i.problems.join(' '))],
    ['Suggested fix', (i) => i.fix || ''],
  ];
  // A cell starting with = + - @ would run as a formula in Excel.
  const safe = (v) => { const s = String(v).replace(/[\t\r\n]+/g, ' '); return /^[=+\-@]/.test(s) ? `'${s}` : s; };
  const rows = () => [COLUMNS.map(([name]) => name), ...state.items.map((i) => COLUMNS.map(([, get]) => safe(get(i))))];

  function say(button, text) {
    const before = button.dataset.label || (button.dataset.label = button.textContent);
    button.textContent = text;
    clearTimeout(button.timer);
    button.timer = setTimeout(() => { button.textContent = before; }, 1800);
  }

  $('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(rows().map((r) => r.join('\t')).join('\n'));
      say($('copy'), 'Copied');
    } catch {
      say($('copy'), 'Couldn’t copy');
    }
  });

  $('download').addEventListener('click', () => {
    const csv = rows().map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' }));
    const a = el('a', { href: url, download: 'cin-check.csv' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    say($('download'), 'Downloaded');
  });

  /* ---------- events ---------- */

  box.addEventListener('input', (e) => {
    drawInput();
    clearTimeout(timer);
    if (e.inputType === 'insertFromPaste' || e.inputType === 'insertFromDrop') {
      setTimeout(() => { box.scrollLeft = 0; });
      state.filter = 'all'; // a new list should never arrive half hidden
      run();
      showResults();
      return;
    }
    if (!box.value.trim()) { run(); return; }
    timer = setTimeout(() => { run({ unfinished: true }); timer = setTimeout(run, 1500); }, 250);
  });
  box.addEventListener('scroll', () => { $('gutter').scrollTop = box.scrollTop; });

  $('form').addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(timer);
    run();
    if (state.items.length) { showResults(); return; }
    setHint('Paste or type at least one number first.');
    box.focus();
  });
  $('example').addEventListener('click', () => { state.filter = 'all'; setText(EXAMPLE); showResults(); });
  $('clear').addEventListener('click', () => { setText(''); box.focus(); });
  $('more').addEventListener('click', () => { state.shown += PAGE; draw(); });

  /* ---------- first draw ---------- */

  $('guide-parts').append(partsList(check('L17110MH1973PLC019786').parts));
  const codeRow = ([code, c]) => el('div', {}, el('dt', {}, code), el('dd', {}, c.name, c.office && el('span', {}, ` (${c.office})`)));
  $('state-codes').append(...Object.entries(STATES).sort((a, b) => a[1].name.localeCompare(b[1].name)).map(codeRow));
  $('type-codes').append(...Object.entries(TYPES).map(codeRow));
  drawInput();
  if (box.value) run(); // the browser may restore text after a refresh
})();
