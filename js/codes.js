/* The code tables. Plain data, no logic: to add a state or a company type,
   add a line here and nothing else needs to change. Sources are in README.md. */
(function (root) {
  'use strict';

  // The two letters after the industry code. Usually a state, sometimes one of
  // several Registrar of Companies (ROC) offices inside a state.
  // `from` = the first year that office could have issued a CIN.
  const STATES = {
    AN: { name: 'Andaman and Nicobar Islands' },
    AP: { name: 'Andhra Pradesh' },
    AR: { name: 'Arunachal Pradesh' },
    AS: { name: 'Assam' },
    BR: { name: 'Bihar' },
    CH: { name: 'Chandigarh' },
    CT: { name: 'Chhattisgarh' },
    DD: { name: 'Daman and Diu' },
    DL: { name: 'Delhi' },
    DC: { name: 'Delhi', office: 'ROC Delhi-II', from: 2026 },
    DN: { name: 'Dadra and Nagar Haveli' },
    GA: { name: 'Goa' },
    GJ: { name: 'Gujarat' },
    HP: { name: 'Himachal Pradesh' },
    HR: { name: 'Haryana' },
    JH: { name: 'Jharkhand' },
    JK: { name: 'Jammu and Kashmir' },
    KA: { name: 'Karnataka' },
    KL: { name: 'Kerala' },
    LD: { name: 'Lakshadweep' },
    LH: { name: 'Ladakh' },
    MH: { name: 'Maharashtra' },
    PN: { name: 'Maharashtra', office: 'ROC Pune' },
    MR: { name: 'Maharashtra', office: 'ROC Mumbai-II', from: 2026 },
    ME: { name: 'Maharashtra', office: 'ROC Nagpur', from: 2026 },
    ML: { name: 'Meghalaya' },
    MN: { name: 'Manipur' },
    MP: { name: 'Madhya Pradesh' },
    MZ: { name: 'Mizoram' },
    NL: { name: 'Nagaland' },
    OD: { name: 'Odisha' },
    OR: { name: 'Odisha', office: 'older code' },
    PB: { name: 'Punjab' },
    PY: { name: 'Puducherry' },
    RJ: { name: 'Rajasthan' },
    SK: { name: 'Sikkim' },
    TG: { name: 'Telangana' },
    TS: { name: 'Telangana' },
    TN: { name: 'Tamil Nadu' },
    TZ: { name: 'Tamil Nadu', office: 'ROC Coimbatore' },
    TR: { name: 'Tripura' },
    UP: { name: 'Uttar Pradesh' },
    UW: { name: 'Uttar Pradesh', office: 'ROC Uttar Pradesh-II, Noida', from: 2026 },
    UT: { name: 'Uttarakhand' },
    UR: { name: 'Uttarakhand', office: 'older code' },
    WB: { name: 'West Bengal' },
    WR: { name: 'West Bengal', office: 'ROC Kolkata-II', from: 2026 },
  };

  // Codes people know from number plates, GST or maps that CINs do not use.
  const STATE_MIXUPS = { CG: 'CT', UK: 'UT', UA: 'UT', LA: 'LH', ND: 'DL' };

  // `closed` = a private-type company, which cannot offer shares to the public.
  const TYPES = {
    PTC: { name: 'Private limited company', closed: true },
    PLC: { name: 'Public limited company' },
    OPC: { name: 'One person company', closed: true },
    GOI: { name: 'Central government company' },
    SGC: { name: 'State government company' },
    NPL: { name: 'Not-for-profit company (Section 8)', closed: true },
    FTC: { name: 'Private company, foreign subsidiary', closed: true },
    FLC: {
      name: 'Public company (FLC)',
      note: 'Guides disagree on FLC. Most say “financial lease company”; some say public subsidiary of a foreign company. Check the company’s record if it matters.',
    },
    GAP: { name: 'Public company limited by guarantee' },
    GAT: { name: 'Private company limited by guarantee', closed: true },
    ULL: { name: 'Public company, unlimited liability' },
    ULT: { name: 'Private company, unlimited liability', closed: true },
  };

  // Common abbreviations, and codes with two letters swapped.
  const TYPE_MIXUPS = {
    PVT: 'PTC', PTE: 'PTC', PCT: 'PTC', TPC: 'PTC',
    LTD: 'PLC', PUB: 'PLC', PCL: 'PLC', LPC: 'PLC',
    OCP: 'OPC', POC: 'OPC', GOV: 'GOI', NLP: 'NPL',
  };

  const api = { STATES, STATE_MIXUPS, TYPES, TYPE_MIXUPS };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Codes = api;
})(typeof window !== 'undefined' ? window : globalThis);
