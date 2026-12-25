/* All the rules, and nothing about the page. Text goes in, plain objects come out.
   Order of work: readList -> findNumbers (per line) -> check -> checkCin / checkLlpin. */
(function (root) {
  'use strict';

  const codes = typeof module !== 'undefined' ? require('./codes.js') : root.Codes;
  const { STATES, STATE_MIXUPS, TYPES, TYPE_MIXUPS } = codes;

  const MAX_LINES = 10000;

  // The six parts of a CIN, in order. 'A' = letters, '0' = digits.
  const CIN_PARTS = [
    { key: 'listing', label: 'Listed or not', size: 1, kind: 'A' },
    { key: 'industry', label: 'Industry code', size: 5, kind: '0' },
    { key: 'state', label: 'State', size: 2, kind: 'A' },
    { key: 'year', label: 'Year', size: 4, kind: '0' },
    { key: 'type', label: 'Company type', size: 3, kind: 'A' },
    { key: 'serial', label: 'Registration no.', size: 6, kind: '0' },
  ];
  const LLPIN_PARTS = [
    { key: 'series', label: 'Series letters', size: 3, kind: 'A' },
    { key: 'serial', label: 'Serial number', size: 4, kind: '0' },
  ];
  // How each part is named inside a sentence.
  const NAMES = {
    listing: 'first letter', industry: 'industry code', state: 'state code',
    year: 'year', type: 'company type', serial: 'registration number', series: 'series',
  };

  const CIN = /^[A-Z]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
  const LLPIN = /^[A-Z]{3}\d{4}$/;

  /* ---------- cleaning ---------- */

  // Letters from other alphabets that look identical to English ones.
  const LOOKALIKE_LETTERS = {
    'А': 'A', 'В': 'B', 'С': 'C', 'Е': 'E', 'Н': 'H', 'І': 'I', 'Ј': 'J', 'К': 'K',
    'М': 'M', 'О': 'O', 'Р': 'P', 'Ѕ': 'S', 'Т': 'T', 'У': 'Y', 'Х': 'X',
    'Α': 'A', 'Β': 'B', 'Ε': 'E', 'Ζ': 'Z', 'Η': 'H', 'Ι': 'I', 'Κ': 'K', 'Μ': 'M',
    'Ν': 'N', 'Ο': 'O', 'Ρ': 'P', 'Τ': 'T', 'Υ': 'Y', 'Χ': 'X',
  };
  const INDIC_ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66];

  function toEnglish(ch) {
    if (LOOKALIKE_LETTERS[ch]) return LOOKALIKE_LETTERS[ch];
    const code = ch.codePointAt(0);
    const zero = INDIC_ZEROS.find((z) => code >= z && code <= z + 9);
    return zero ? String(code - zero) : null;
  }

  const INVISIBLE = /[\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g;
  const SEPARATORS = /[\s\-\u2010-\u2015\u2212_.,;:'"`\u2018-\u201d()[\]{}<>/\\|]+/g;
  const LABEL = /^\s*(?:CIN|LLPIN)\b(?:\s*(?:no|number)\b)?[\s.:#=\-\u2010-\u2015]*(?=\S)/i;
  const BULLET = /^\s*(?:[•·*▪]\s*|\d{1,5}[.)]\s+)/;

  const tidy = (s) => s.normalize('NFKC').replace(INVISIBLE, '').toUpperCase();
  const compact = (s) => tidy(s).replace(BULLET, '').replace(LABEL, '').replace(SEPARATORS, '');

  /* ---------- helpers for describing mistakes ---------- */

  const plural = (n, word) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;
  const fits = (ch, kind) => (kind === 'A' ? /^[A-Z]$/ : /^\d$/).test(ch);
  const TO_DIGIT = { O: '0', Q: '0', D: '0', I: '1', L: '1', Z: '2', S: '5', G: '6', B: '8' };
  const TO_LETTER = { 0: 'O', 1: 'I', 2: 'Z', 5: 'S', 6: 'G', 8: 'B' };

  function slice(chars, layout, sizes) {
    let at = 0;
    return layout.map((part, i) => {
      const text = chars.slice(at, at + sizes[i]).join('');
      const out = { ...part, text, at, bad: false, meaning: '' };
      at += sizes[i];
      return out;
    });
  }

  function misfits(parts) {
    let n = 0;
    for (const p of parts) for (const ch of p.text) if (!fits(ch, p.kind)) n += 1;
    return n;
  }

  // Decide where each part of a broken CIN begins and ends, so that one missing
  // digit is reported as one missing digit and not as five unrelated errors.
  function splitCin(chars) {
    const normal = CIN_PARTS.map((p) => p.size);
    const straight = slice(chars, CIN_PARTS, normal);
    if (chars.length === 21 && misfits(straight) <= 2) return straight;

    const runs = chars.join('').match(/^([A-Z]?)(\d*)([A-Z]{0,3})(\d*)([A-Z]{0,4})(\d*)$/);
    if (runs) return slice(chars, CIN_PARTS, runs.slice(1).map((r) => r.length));

    // Otherwise suppose a single part is too long or too short, and keep the best guess.
    const diff = chars.length - 21;
    let best = null;
    normal.forEach((size, i) => {
      if (size + diff < 0) return;
      const sizes = normal.slice();
      sizes[i] += diff;
      const parts = slice(chars, CIN_PARTS, sizes);
      const score = misfits(parts);
      if (!best || score < best.score) best = { parts, score };
    });
    return best && best.score <= 3 ? best.parts : null;
  }

  // Wrong size, or a letter where a digit belongs. Returns a sentence or null.
  function shapeProblem(p) {
    const unit = p.kind === 'A' ? 'letter' : 'digit';
    const name = NAMES[p.key];
    if (!p.text) {
      if (p.key === 'listing') return 'The first letter is missing. A CIN starts with L (listed) or U (unlisted).';
      return `The ${name} is missing. It should be ${plural(p.size, unit)}.`;
    }
    const wrong = [...p.text].findIndex((ch) => !fits(ch, p.kind));
    if (wrong >= 0) {
      const ch = [...p.text][wrong];
      const place = `character ${p.at + wrong + 1}`;
      const twin = toEnglish(ch);
      if (twin) return `In the ${name}, ${place} is “${ch}” from another script. It looks like ${twin}, but computers read it as something else.`;
      const what = /[A-Z]/.test(ch) ? `the letter ${ch}` : /\d/.test(ch) ? `the digit ${ch}` : `“${ch}”`;
      return `In the ${name}, ${place} is ${what}. Only ${unit}s belong there.`;
    }
    const n = [...p.text].length;
    if (n !== p.size) return `The ${name} has ${plural(n, unit)} (${p.text}). It should have ${p.size}.`;
    return null;
  }

  /* ---------- CIN ---------- */

  function checkCin(id, thisYear) {
    const chars = [...id];
    const problems = [];
    const notes = [];
    const fields = { entity: 'Company', listing: null, state: null, year: null, type: null };
    const parts = splitCin(chars);

    if (!parts) {
      const text = chars.length === 21
        ? 'It has 21 characters, but letters and digits are in the wrong places. A CIN looks like L17110MH1973PLC019786.'
        : `It has ${chars.length} characters. A CIN has 21, like L17110MH1973PLC019786.`;
      return { kind: 'cin', id, parts: null, fields, problems: [text], notes };
    }

    const by = {};
    for (const p of parts) {
      by[p.key] = p;
      const text = shapeProblem(p);
      if (text) { p.bad = true; problems.push(text); }
    }
    const fail = (p, text) => { p.bad = true; problems.push(text); };

    const { listing, industry, state, year, type, serial } = by;

    if (!listing.bad) {
      if (listing.text === 'L') { fields.listing = 'Listed'; listing.meaning = 'Listed on a stock exchange'; }
      else if (listing.text === 'U') { fields.listing = 'Unlisted'; listing.meaning = 'Not listed'; }
      else fail(listing, `It starts with ${listing.text}. A CIN starts with L (listed) or U (unlisted).`);
    }

    if (!industry.bad) industry.meaning = 'Main business when the number was issued';

    if (!state.bad) {
      const hit = STATES[state.text];
      const meant = STATE_MIXUPS[state.text];
      if (hit) { fields.state = hit.name; state.meaning = hit.office ? `${hit.name} (${hit.office})` : hit.name; }
      else if (meant) fail(state, `${state.text} isn’t a state code in CINs. ${STATES[meant].name} is ${meant}.`);
      else fail(state, `${state.text} isn’t a state code in CINs.`);
    }

    if (!year.bad) {
      const y = Number(year.text);
      if (y > thisYear) fail(year, `The year is ${year.text}, which is in the future.`);
      else if (y < 1850) fail(year, `The year is ${year.text}. India began registering companies in 1850.`);
      else { fields.year = year.text; year.meaning = 'When it was incorporated'; }
    }

    if (!type.bad) {
      const hit = TYPES[type.text];
      const meant = TYPE_MIXUPS[type.text];
      if (hit) { fields.type = hit.name; type.meaning = hit.name; if (hit.note) notes.push(hit.note); }
      else if (type.text === 'LLP') fail(type, 'LLP isn’t a company type. An LLP has an LLPIN, like AAA-1234, not a CIN.');
      else if (meant) fail(type, `${type.text} isn’t a company type code. ${TYPES[meant].name} is ${meant}.`);
      else fail(type, `${type.text} isn’t a company type code. The common ones are PTC (private) and PLC (public).`);
    }

    if (!serial.bad) {
      if (serial.text === '000000') fail(serial, 'The registration number is 000000. No company has that number.');
      else serial.meaning = 'Given by the Registrar of Companies';
    }

    // Every part is fine alone, but some don't belong together.
    let unusual = false;
    const odd = (text) => { unusual = true; notes.unshift(text); };
    if (!problems.length) {
      const office = STATES[state.text];
      const kind = TYPES[type.text];
      if (listing.text === 'L' && kind.closed) {
        odd(`L means listed, but ${type.text} is a type that can’t list its shares. One of the two is probably a typing mistake.`);
      }
      if (office.from && Number(year.text) < office.from) {
        odd(`${state.text} (${office.office}) was only introduced in ${office.from}, but the year here is ${year.text}.`);
      }
      if (type.text === 'OPC' && Number(year.text) < 2014) {
        notes.push('One person companies began in 2014. An older year usually means the company converted later.');
      }
    }
    return { kind: 'cin', id, parts, fields, problems, notes, unusual };
  }

  /* ---------- LLPIN ---------- */

  function checkLlpin(id) {
    const chars = [...id];
    const problems = [];
    const notes = [];
    const fields = { entity: 'LLP', listing: null, state: null, year: null, type: null };
    const straight = slice(chars, LLPIN_PARTS, [3, 4]);
    const runs = id.match(/^([A-Z]*)(\d*)$/);
    const parts = chars.length === 7 && misfits(straight) <= 2
      ? straight
      : runs ? slice(chars, LLPIN_PARTS, runs.slice(1).map((r) => r.length)) : null;

    if (!parts) {
      problems.push(`An LLPIN is 3 letters then 4 digits, like AAA-1234. This has ${plural(chars.length, 'character')} in a different order.`);
      return { kind: 'llpin', id, parts: null, fields, problems, notes };
    }
    for (const p of parts) {
      const text = shapeProblem(p);
      if (text) { p.bad = true; problems.push(text.replace('registration number', 'number part').replace('The series', 'The letter part').replace('the series', 'the letter part')); }
    }
    let unusual = false;
    if (!problems.length) {
      parts[0].meaning = 'Given out in alphabetical order';
      parts[1].meaning = 'Running number in that series';
      fields.listing = 'Unlisted';
      fields.type = 'Limited liability partnership';
      notes.push('An LLPIN doesn’t contain a state or year. The LLP’s record has both.');
      if (id[0] !== 'A') {
        unusual = true;
        notes.unshift(`LLPINs are given out in order from AAA, and the ones seen so far still start with A. ${id.slice(0, 3)} may be a typing mistake.`);
      }
    }
    const pretty = parts.map((p) => p.text).filter(Boolean).join('-');
    return { kind: 'llpin', id: pretty, parts, fields, problems, notes, unusual };
  }

  /* ---------- anything else ---------- */

  const OTHER_NUMBERS = [
    [/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]$/, 'This looks like a GSTIN (GST number), not a CIN or LLPIN.'],
    [/^[A-Z]{5}\d{4}[A-Z]$/, 'This looks like a PAN, not a CIN or LLPIN.'],
    [/^[A-Z]{4}\d{5}[A-Z]$/, 'This looks like a TAN, not a CIN or LLPIN.'],
    [/^F\d{5}$/, 'This looks like an FCRN, the number for a foreign company’s Indian office. It isn’t a CIN or LLPIN.'],
    [/^\d{8}$/, 'This looks like a DIN, which identifies a director, not a company.'],
    [/^\d{5,6}$/, 'This may be only the registration number, the last 6 digits of a CIN. The full CIN has 21 characters.'],
  ];

  const digits = (s) => (s.match(/\d/g) || []).length;
  const looksLikeCin = (s) => /^[LU]\d{5}/.test(s)
    || (s.length >= 16 && s.length <= 26 && digits(s) >= 8 && s.length - digits(s) >= 3);
  const looksLikeLlpin = (s) => s.length >= 4 && s.length <= 10 && digits(s) > 0
    && (/^[A-Z]{2}/.test(s) || (s.length === 7 && digits(s) < 7));

  function unknown(id, text) {
    return { kind: 'unknown', id, parts: null, fields: { entity: null, listing: null, state: null, year: null, type: null }, problems: [text], notes: [] };
  }

  function diagnose(id, thisYear) {
    if (CIN.test(id)) return checkCin(id, thisYear);
    if (LLPIN.test(id)) return checkLlpin(id);
    const other = OTHER_NUMBERS.find(([re]) => re.test(id));
    if (other) return unknown(id, other[1]);
    if (id.length >= 42 && id.length <= 210 && id.length % 21 === 0) {
      const joined = id.match(/.{21}/g);
      if (joined.every((c) => CIN.test(c))) {
        const r = unknown(id, `This line has ${joined.length} CINs run together. Put each on its own line.`);
        r.fix = joined.join('\n');
        return r;
      }
    }
    if (looksLikeCin(id)) return checkCin(id, thisYear);
    if (looksLikeLlpin(id)) return checkLlpin(id);
    if (!id) return unknown(id, 'This line has only punctuation, no number.');
    if (!/\p{Nd}/u.test(id)) return unknown(id, 'This line has no digits, so it reads as a name or heading, not a CIN or LLPIN.');
    return unknown(id, `This has ${plural([...id].length, 'character')} and doesn’t look like either kind of number. A CIN has 21 characters and an LLPIN has 7.`);
  }

  // Offer a correction only when swapping look-alikes or a known mix-up gives a
  // number that passes every check. Never guess a missing character.
  function suggest(result, thisYear) {
    if (result.fix || !result.parts) return result.fix || null;
    const { parts, kind } = result;
    if (parts.some((p) => [...p.text].length !== p.size)) return null;
    const fixed = parts.map((p) => {
      let text = [...p.text].map((ch) => {
        if (fits(ch, p.kind)) return ch;
        const plain = toEnglish(ch) || ch;
        if (fits(plain, p.kind)) return plain;
        if (p.key === 'listing' && plain === '1') return 'L';
        return (p.kind === 'A' ? TO_LETTER : TO_DIGIT)[plain] || ch;
      }).join('');
      if (kind === 'cin' && p.key === 'listing' && text === 'I') text = 'L';
      if (kind === 'cin' && p.key === 'state') text = STATE_MIXUPS[text] || text;
      if (kind === 'cin' && p.key === 'type') text = TYPE_MIXUPS[text] || text;
      return text;
    }).join('');
    const again = diagnose(fixed, thisYear);
    return again.problems.length || again.unusual ? null : again.id;
  }

  function check(raw, options = {}) {
    const thisYear = options.year || new Date().getFullYear();
    const result = diagnose(compact(raw), thisYear);
    result.fix = result.problems.length ? suggest(result, thisYear) : null;
    result.status = result.problems.length ? 'invalid' : result.unusual ? 'unusual' : 'valid';
    result.raw = raw.trim();
    return result;
  }

  /* ---------- lists ---------- */

  function isNumberToken(token) {
    const s = compact(token);
    if (CIN.test(s) || LLPIN.test(s)) return true;
    if (OTHER_NUMBERS.some(([re]) => re.test(s))) return false;
    return looksLikeCin(s) || /^[A-Z]{2,4}-\d{3,5}$/i.test(token);
  }

  // One line may hold a number, a number with a company name (pasted from a
  // spreadsheet), or several numbers with commas. Returns [start, end] pairs.
  function findNumbers(line) {
    const whole = [[0, line.length]];
    const all = compact(line);
    if (CIN.test(all) || LLPIN.test(all)) return whole;
    const pick = (re, test) => [...line.matchAll(re)]
      .filter((m) => test(m[0]))
      .map((m) => [m.index, m.index + m[0].length]);
    const tokens = pick(/[^\s,;|]+/g, isNumberToken);
    if (tokens.length) return tokens;
    if (/[,;|\t]/.test(line)) {
      const cells = pick(/[^,;|\t]+/g, (c) => LLPIN.test(compact(c)) || CIN.test(compact(c)));
      if (cells.length) return cells;
    }
    return whole;
  }

  function readList(text, options = {}) {
    const items = [];
    const seen = new Map();
    const lines = text.split('\n');
    let offset = 0;
    let filled = 0;
    let skipped = 0;
    lines.forEach((line, i) => {
      if (line.replace(INVISIBLE, '').trim()) {
        filled += 1;
        if (filled > MAX_LINES) skipped += 1;
        else {
          for (const [from, to] of findNumbers(line)) {
            const item = check(line.slice(from, to), options);
            item.line = i + 1;
            item.start = offset + from;
            item.end = offset + to;
            if (item.status !== 'invalid') {
              if (seen.has(item.id)) item.repeats = seen.get(item.id);
              else seen.set(item.id, i + 1);
            }
            items.push(item);
          }
        }
      }
      offset += line.length + 1;
    });
    return { items, skipped };
  }

  const api = { check, readList, MAX_LINES };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Checker = api;
})(typeof window !== 'undefined' ? window : globalThis);
