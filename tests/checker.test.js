'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { check, readList, MAX_LINES } = require('../js/checker.js');
const { STATES, TYPES, STATE_MIXUPS, TYPE_MIXUPS } = require('../js/codes.js');

const at = { year: 2026 };
const c = (s) => check(s, at);
const list = (s) => readList(s, at).items;
const invalid = (input, pattern, fix = null) => {
  const r = c(input);
  assert.equal(r.status, 'invalid', `${input} should be invalid`);
  assert.match(r.problems.join(' '), pattern);
  assert.equal(r.fix, fix);
  return r;
};

test('reads the example from the brief', () => {
  const r = c('L17110MH1973PLC019786');
  assert.equal(r.status, 'valid');
  assert.deepEqual(r.fields, { entity: 'Company', listing: 'Listed', state: 'Maharashtra', year: '1973', type: 'Public limited company' });
});

test('reads an LLPIN, and does not invent a state or year', () => {
  const r = c('AAA-1234');
  assert.equal(r.status, 'valid');
  assert.deepEqual(r.fields, { entity: 'LLP', listing: 'Unlisted', state: null, year: null, type: 'Limited liability partnership' });
});

test('accepts real numbers with less common codes', () => {
  for (const id of ['U72900KA2010PTC086596', 'U15490LH2022PTC011306', 'U80902LH2017NPL009999', 'U23942CT2024PTC016061',
    'U35105TS2023PTC177989', 'U32103TG1995PLC036134', 'U35105TZ2023PTC029650', 'U35201PN2023PTC224743', 'U35201UT2023PTC016334', 'ACV-6391']) {
    assert.equal(c(id).status, 'valid', id);
  }
});

test('forgives case, spaces, dashes, labels, quotes and invisible characters', () => {
  for (const s of ['l17110mh1973plc019786', ' L17110 MH 1973 PLC 019786 ', 'L17110-MH-1973-PLC-019786', 'CIN: L17110MH1973PLC019786',
    'CIN No. L17110MH1973PLC019786', '"L17110MH1973PLC019786",', '\u200bL17110MH1973PLC019786\u00a0', 'Ｌ17110MH1973PLC019786', '1. L17110MH1973PLC019786']) {
    assert.equal(c(s).status, 'valid', JSON.stringify(s));
    assert.equal(c(s).id, 'L17110MH1973PLC019786');
  }
  for (const s of ['aaa1234', 'AAA 1234', 'AAA–1234', 'LLPIN: AAA-1234']) assert.equal(c(s).id, 'AAA-1234', s);
});

test('one missing or extra character gives one precise problem', () => {
  assert.equal(invalid('L17110MH1973PLC01978', /registration number has 5 digits/).problems.length, 1);
  assert.equal(invalid('L17110MH1973PLC0197860', /registration number has 7 digits/).problems.length, 1);
  assert.equal(invalid('L1711MH1973PLC019786', /industry code has 4 digits/).problems.length, 1);
  assert.equal(invalid('17110MH1973PLC019786', /first letter is missing/).problems.length, 1);
  assert.equal(invalid('L17110M1973PLC019786', /state code has 1 letter /).problems.length, 1);
  invalid('L17110MH1973', /company type is missing.*registration number is missing/);
});

test('finds two faults that cancel out in length', () => {
  const r = invalid('L1711MH1973PLC0197860', /industry code has 4 digits.*registration number has 7 digits/);
  assert.equal(r.problems.length, 2);
});

test('spots look-alike characters and offers the fix', () => {
  invalid('U72900KA2O10PTC086596', /character 10 is the letter O/, 'U72900KA2010PTC086596');
  invalid('L17110MH1973PLCO19786', /character 16 is the letter O/, 'L17110MH1973PLC019786');
  invalid('117110MH1973PLC019786', /digit 1/, 'L17110MH1973PLC019786');
  invalid('AAA-12O4', /letter O/, 'AAA-1204');
  invalid('L17110MH1973PLС019786', /another script/, 'L17110MH1973PLC019786');
  invalid('L१7110MH1973PLC019786', /another script/, 'L17110MH1973PLC019786');
});

test('rejects codes, years and numbers that cannot exist', () => {
  invalid('X17110MH1973PLC019786', /starts with X/);
  invalid('L17110XX1973PLC019786', /XX isn’t a state code/);
  invalid('U23942CG2024PTC016061', /Chhattisgarh is CT/, 'U23942CT2024PTC016061');
  invalid('U72900KA2010PVT086596', /Private limited company is PTC/, 'U72900KA2010PTC086596');
  invalid('U72900KA2010LLP086596', /An LLP has an LLPIN/);
  invalid('U72900KA2027PTC086596', /future/);
  invalid('U72900KA1849PTC086596', /1850/);
  invalid('U72900KA2010PTC000000', /000000/);
});

test('reports every problem, not only the first', () => {
  assert.equal(invalid('X17110ZZ2050ABC000000', /./).problems.length, 5);
});

test('flags combinations that are well formed but unlikely', () => {
  assert.match(c('L72900KA2010PTC086596').notes[0], /can’t list/);
  assert.equal(c('L72900KA2010PTC086596').status, 'unusual');
  assert.equal(c('U72900DC2010PTC086596').status, 'unusual');
  assert.equal(c('U72900DC2026PTC086596').status, 'valid');
  assert.equal(c('U72900KA2010OPC086596').status, 'valid'); // converted companies keep their year
  assert.equal(c('XYZ-1234').status, 'unusual');
});

test('describes broken LLPINs', () => {
  invalid('AAA-123', /number part has 3 digits/);
  invalid('AA-1234', /letter part has 2 letters/);
  invalid('AAAA-12345', /letter part has 4.*number part has 5/);
});

test('names other Indian identifiers', () => {
  invalid('27AAACR5055K1Z7', /GSTIN/);
  invalid('AAACR5055K', /PAN/);
  invalid('MUMR12345A', /TAN/);
  invalid('F01234', /FCRN/);
  invalid('00001695', /DIN/);
  invalid('019786', /registration number/);
  invalid('Reliance Industries Limited', /no digits/);
  invalid('---', /only punctuation/);
  invalid('hello 123 world 456 foo', /doesn’t look like/);
});

test('reads lists: blanks, spreadsheets, commas, repeats', () => {
  assert.equal(list('').length, 0);
  assert.equal(list(' \n\n\t\n').length, 0);
  const two = list('Reliance Industries Limited\tL17110MH1973PLC019786\n\nAAA-1234, ACV-6391');
  assert.deepEqual(two.map((r) => [r.line, r.id]), [[1, 'L17110MH1973PLC019786'], [3, 'AAA-1234'], [3, 'ACV-6391']]);
  assert.equal(list('AAA 1234, ACV 6391').length, 2);
  assert.equal(list('Reliance, L17110MH1973PLC01978')[0].problems.length, 1);
  assert.equal(list('AAA-1234\naaa1234')[1].repeats, 1);
  assert.deepEqual(list('L17110 MH 1973 PLC 01978').length, 1);
});

test('does not extract a number out of a longer run of characters', () => {
  assert.equal(list('L17110MH1973PLC019786X')[0].status, 'invalid');
});

test('separates CINs that were pasted together', () => {
  assert.equal(c('L17110MH1973PLC019786U72900KA2010PTC086596').fix, 'L17110MH1973PLC019786\nU72900KA2010PTC086596');
});

test('positions point back at the original text', () => {
  const text = 'x\r\nName  L17110MH1973PLC01978 ';
  const r = readList(text, at).items[1];
  assert.equal(text.slice(r.start, r.end), 'L17110MH1973PLC01978');
});

test('stays fast and bounded on very long input', () => {
  const started = Date.now();
  const r = readList('L17110MH1973PLC01978\n'.repeat(MAX_LINES + 5), at);
  assert.equal(r.items.length, MAX_LINES);
  assert.equal(r.skipped, 5);
  assert.equal(c('9'.repeat(500000)).status, 'invalid');
  assert.equal(c('A1'.repeat(250000)).status, 'invalid');
  assert.ok(Date.now() - started < 3000);
});

test('code tables are consistent', () => {
  for (const to of Object.values(STATE_MIXUPS)) assert.ok(STATES[to]);
  for (const to of Object.values(TYPE_MIXUPS)) assert.ok(TYPES[to]);
  for (const from of Object.keys(STATE_MIXUPS)) assert.ok(!STATES[from]);
  for (const from of Object.keys(TYPE_MIXUPS)) assert.ok(!TYPES[from]);
});
