# DEFRAG.404 — Design Spec

A retro "old computer" website. Its 404 page runs a fake disk defrag that reassembles the missing URL and sends the user to the right page. The look is inspired by early-90s disk utilities; it is an original design.

Reference prototypes (open in a browser): `Defrag.dc.html` (boot → error → defrag → recovered → home), `Archive.dc.html`, `About.dc.html`. The overview board is `DEFRAG.404 Screens.dc.html`.

---

## 1. Tokens

```css
:root {
  --bg:        #1a1a16; /* CRT charcoal – page background */
  --fg:        #ffcf7b; /* amber phosphor – main text, primary fills */
  --muted:     #666258; /* bezel grey – borders, inactive, free blocks */
  --ok:        #9dff7a; /* green – success, recovered */
  --bad:       #ec3013; /* red – fragmented / bad blocks, errors */
  --used:      color-mix(in oklch, #ffcf7b 40%, #1a1a16); /* used disk block */
  --label:     #c9bfa6; /* secondary labels (column heads, hints) */
  --line-num:  #8f8a7c; /* line numbers in text viewer */
  --rule-soft: #2c2b26; /* row separators inside lists */

  --font: 'VT323', ui-monospace, monospace;
  --text: clamp(21px, 1.75cqw, 26px);  /* body */
  --h1:   clamp(30px, 3.6cqw, 56px);   /* screen titles */
  --hero: clamp(40px, 5cqw, 80px);     /* /ARCHIVE on recovered */
  --glow: 0 0 6px rgba(255, 207, 123, .28);

  --rule: 2px solid var(--muted);  /* every section divider */
  --pad-x: clamp(14px, 3.3cqw, 48px);
}
```

- Font: VT323 from Google Fonts: `https://fonts.googleapis.com/css2?family=VT323&display=swap`.
- Corner radius is **0 everywhere**. No gradients, no shadows except the text glow.
- The page root sets `container-type: inline-size`, so `cqw` sizes follow the container width.
- Text on amber or green fills is `--bg` with `text-shadow: none`.

## 2. Layout shell (every page)

```
┌ header ─────────────────────────────────────────────┐
│ DEFRAG.404                         [H] Home   [S] SOUND ON │
├─────────────────────────────────────────────────────┤ 2px --muted
│ main: flex-wrap row, gap 36px 56px, padding --pad-x │
│  ┌ left column ─────┐  ┌ right column (grid/pane) ─┐ │
│  │ flex: 1 1 340px  │  │ flex: 999 1 600px          │ │
│  └──────────────────┘  └────────────────────────────┘ │
├─────────────────────────────────────────────────────┤ 2px --muted
│ footer: status line (0.9em)                          │
└─────────────────────────────────────────────────────┘
```

- The root has a 2px `--muted` border (the monitor bezel) and `min-height: 100vh`.
- Below about 700px the columns wrap and stack: left column first, then the grid or pane.
- **Home button is always in the header**: amber fill, min-height 52px, on every screen.
- Sound toggle: small, outlined `--muted`, top-right corner, `aria-pressed`.

## 3. Components

### Button
- Flex row, `gap: 12px`, `min-height: 56px` (52px in the header), `padding: 0 20px 0 10px`, 2px border.
- **Label is flush left**, never centred.
- A key chip always comes first: `[D]` drawn in inverse colours (padding `0 6px`).
- Variants:
  - **Primary**: amber fill, dark text, dark chip. Hover inverts to dark fill and amber text.
  - **Secondary**: transparent, amber border and text, amber chip. Hover fills amber.
  - **Success**: same as primary but green (`--ok`). Used only for "Open /archive".
- Focus: `outline: 2px solid var(--ok); outline-offset: 2px` (on green buttons the outline is amber).
- Action stacks are vertical with `gap: 12px`.

### Tag
- Solid fill, dark text, `padding: 2px 10px`, `align-self: flex-start`.
- Red = `ERROR 404`, green = `DEFRAG COMPLETE`, outlined amber = `DEFRAGMENTING DRIVE C:`.

### Block cursor
- `display:inline-block; width:.6em; height:1em; background:var(--fg); vertical-align:-.15em;`
- Blinks with `animation: blink 1s steps(1) infinite`, where `@keyframes blink { 50% { opacity: 0 } }`.

### Disk grid
- **240 blocks.** Desktop: 24 columns × 10 rows. Mobile (<700px): 12 columns × 20 rows.
- `display:grid; grid-template-columns: repeat(N, minmax(0,1fr)); gap: 3px`.
- Each cell is `aspect-ratio: 1`, with the letter centred (26px desktop, 18px mobile).

| State | Fill | Border |
|---|---|---|
| free | transparent | 1px `--muted` |
| used | `--used` | 1px `--used` |
| fragmented/bad | `--bad` | 1px `--bad` |
| page fragment (letter) | `--fg` | 2px `--fg` |
| recovered letter | `--ok` | 2px `--ok` |
| scan head | `--bg` | 2px `--fg` |

- The legend sits under the grid: an 18px swatch plus a label, flex-wrap, gap `8px 24px`.

### Progress bar
- The outer box has a 2px amber border, 34px height and 3px padding. The inner fill is amber and its width is the percentage.
- Below it: `NN% COMPLETE` on the left and `CLUSTER k/240` on the right.

### File list (Archive)
- The header row uses `--label` for NAME / SIZE / DATE.
- Rows are buttons, `min-height: 56px`, with a 2px `--muted` bottom rule.
- The selected row is filled amber (green if it is the recovered file).

## 4. Screens

1. **BOOT**: POST lines appear one every 420ms: BIOS, CPU, memory, drives A: and C:, `MOUNTING DRIVE C: OK`, then `OPENING C:\DEEP\LOST\PAGE.HTM` with a red `NOT FOUND`. Statuses are right-aligned: `OK` in green, failures in red. Ends with the `C:\>` prompt and cursor. Button: `[Esc] Skip`. The page moves to ERROR on its own about 1.2s after the last line.
2. **ERROR**: Red tag `ERROR 404`, then the title `C:\DEEP\LOST\PAGE.HTM` with `— FILE NOT FOUND` in red on the next line. One sentence: *"This page has been moved or deleted, but its pieces are still on the disk."* Buttons: `[D] Defragment` (primary), `[H] Home`, `[B] Back`. The grid shows the letters `/ A R C H I V E` scattered in amber.
3. **DEFRAG**: Title "Reassembling PAGE.HTM", progress bar, and the status line `> READING CLUSTER k · n OF 8 FRAGMENTS PLACED` with cursor. Button: `[Esc] Cancel`. The scan head sweeps the cells in order. Cells behind it become the compacted final layout (used blocks first, then free space). Each letter jumps to its slot once the head passes its old or new position.
4. **RECOVERED**: Green tag, `/ARCHIVE` in green at hero size, one sentence, and the `[Enter] Open /archive` button in green. Under "OTHER PAGES": `/` Home and `/about` About, as ruled rows. In the grid the letters are lined up and green.
5. **HOME**: `C:\> DIR` listing with rows `[1] ARCHIVE <DIR> /archive` and `[2] ABOUT.TXT /about` (72px rows; hover fills amber), then the prompt and cursor.
6. **ARCHIVE**: `C:\ARCHIVE` title and a `[/] Filter` input that filters live. Below it, the file list with a PROPERTIES pane (type, size, date, path, `[Enter] Open`). The recovered `PAGE.HTM` is green and tagged `RECOVERED FROM C:\DEEP\LOST`. *The file entries are samples; replace them with real data.*
7. **ABOUT**: `C:\> TYPE ABOUT.TXT` viewer. Text lines are numbered and type in one every 160ms, followed by the cursor. Right pane: keyboard reference. Buttons: `[R] Replay` and `[A] Archive`.

## 5. Keyboard map

| Key | Where | Action |
|---|---|---|
| H | everywhere | Home |
| S | 404 flow | Toggle sound |
| Esc | boot / defrag / archive | Skip / cancel / clear filter |
| D | error | Start defrag |
| B | error | Back (`history.back()` in production) |
| Enter | recovered / archive | Open /archive / open selected |
| 1 / 2 | home | /archive / /about |
| ↑ ↓ | archive | Move selection |
| / | archive | Focus filter |
| R / A | about | Replay / go to archive |

- Ignore keys pressed with Meta, Ctrl or Alt.
- Don't trigger letter shortcuts while an input has focus.

## 6. Defrag algorithm (deterministic)

```js
const N = 240, WORD = '/ARCHIVE';
const tgt = mobile ? 122 : 128;            // first slot of the word
const rng = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
// base: each cell → 32% used, 10% bad, rest free (seeded, so the same every load)
// orig: 8 random letter positions, avoiding tgt-2 … tgt+9
// k = scan head index (0 … 240). The defrag adds 2 to k every 45ms (~5.4s total).
// letter i is "placed" when (tgt+i < k) || (orig[i] < k) → drawn at tgt+i in green
// cell j < k → final layout: j < usedCount ? used : free
// cell j === k → scan head; cell j > k → base state
```

## 7. Sound

- WebAudio square wave at gain 0.03, 50ms per beep.
- Boot line: 220 Hz. Screen change: 520 Hz. Every 24 defrag clusters: 330 Hz. Recovered: 880 Hz.
- Sound is **on** by default and the [S] toggle mutes it.
- The AudioContext is created on the first beep. Browsers may block audio until the user interacts with the page.
- Respect `prefers-reduced-motion`: show the finished state right away and turn off the cursor blink.

## 8. Accessibility

- Every interactive element is a real `<button>` or `<a>`. Hit targets are at least 44px (52–72px in practice).
- Contrast against `#1a1a16`: amber is about 13:1, green about 15:1, red about 4.2:1 (red is used only at headline size or as block fills).
- Wrap the grid in `role="img"` with an `aria-label` such as "Disk map: 8 fragments of PAGE.HTM". Announce the defrag progress with `aria-live="polite"` on the status line.

## 9. Implementation notes for Claude Code

- Build these as real routes: `/404` (or a catch-all), `/`, `/archive`, `/about`. Use any framework; plain HTML/CSS/JS is enough.
- The 404 page should read the requested path and print it in the title (`C:\` + path in uppercase, slashes changed to `\`, keeping the `.HTM` style).
- Keep the boot sequence short on repeat visits: skip it using a `sessionStorage` flag.
- Do not round corners, centre button labels, or soften the 2px rules.
