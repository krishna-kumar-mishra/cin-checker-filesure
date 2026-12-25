# CIN checker

Paste a list of CINs and LLPINs, one per line. For each one the page shows whether it is valid (and if not, exactly what is wrong), company or LLP, listed or unlisted, state, year of incorporation and company type.

Plain HTML, CSS and JavaScript. No framework, no build step, no server: everything runs in the visitor's browser and nothing they paste is sent anywhere.

## Run it

Open `index.html` in a browser. To run the tests (Node 18 or newer):

    npm test

## Where things are

| File | What it does |
|---|---|
| `js/codes.js` | The state and company type codes. Data only. |
| `js/checker.js` | All the rules. Text in, plain objects out. Knows nothing about the page. |
| `js/app.js` | Draws the results and handles clicks, typing and pasting. |
| `styles.css` | The look, including the tablet and phone layouts. |
| `tests/checker.test.js` | The tricky inputs the rules must survive. |

A list goes through `readList` (split into lines), `findNumbers` (find the numbers in a line), `check` (clean one up and work out what it is), then `checkCin` or `checkLlpin`.

## The formats

**CIN**, 21 characters: `L 17110 MH 1973 PLC 019786`

1. `L` listed or `U` unlisted
2. Industry code, 5 digits
3. State, 2 letters
4. Year of incorporation
5. Company type, 3 letters
6. Registration number, 6 digits

**LLPIN**, 7 characters: 3 letters and 4 digits, `AAA-1234`. It holds no state or year, so the page says so instead of guessing.

## Decisions worth knowing

- **Valid means correctly formed.** Neither number has a check digit, so no page can tell from the number alone that a company exists. Valid rows link to the FileSure record for that.
- **Three results, not two.** `L…PTC…` has nothing wrong in any single part, but a private company can't list its shares. It shows as "Valid, but odd" with the reason.
- **One mistake, one message.** If a digit is missing, the checker first works out which part is short. Cutting at fixed positions would report every part after the gap as wrong.
- **A fix is offered only when it is certain enough to defend**: look-alikes such as O and 0, a known mix-up such as CG for CT, or CINs run together. Missing characters are never guessed.
- **The industry code is shown, not translated.** The same code means different things in different editions of the industry list, and the CIN doesn't say which edition was used.
- **State codes are really registrar codes.** Pune uses `PN` and Coimbatore uses `TZ`. Some states have an older and a newer code (`OR`/`OD`, `UR`/`UT`), and Telangana appears as both `TG` and `TS`.

## Sources and open questions

- Format, state and type codes: [FalconEbiz's CIN guide](https://www.falconebiz.com/blogs/cin-number-meaning-format-and-state-codes-explained.html), cross-checked against registered companies for `CT`, `LH`, `TS`, `TG`, `TZ`, `PN` and `UT`.
- LLPIN format: [MCA's list of LLPs registered in 2012](https://www.mca.gov.in/Ministry/pdf/List%20of%20LLPs-2012.pdf).
- The 2026 registrar codes `DC`, `MR`, `ME`, `UW` and `WR` come from the FalconEbiz guide alone. The new offices are confirmed elsewhere; the letters are not.
- `FLC` is read as "financial lease company" by most guides and as "public subsidiary of a foreign company" by others. The page says so.

Fonts: Geist and Geist Mono, under the SIL Open Font License (`fonts/OFL.txt`).
