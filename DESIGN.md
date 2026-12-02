# Injured & Destroyed — Visual Design Specification

Derived from the 2× Figma exports in `assests/` (Desktop `1440×900`, Mobile `390×844`, and `Unit Icons.png`).

---

## 1. Color Palette & Atmospheric Surfaces

| Token | Hex | Usage |
|---|---|---|
| `bg` | `#0A1520` | Primary viewport background, deep naval command canvas |
| `panel` | `#112230` | Primary cards, grid container, call log drawer, modal/sheet surfaces |
| `panel2` | `#17303F` | Secondary buttons, nested cards, inactive chips, call log items |
| `line` | `#25475A` | `1px` borders, grid cell outlines, dividers |
| `ink` | `#E8F1F5` | Primary text, headings, coordinates, active button text (on dark) |
| `muted` | `#7F9BAA` | Secondary labels, subtitles, disabled text, `nothing` cell `×` |
| `green` | `#3DF2A6` | Primary CTAs (`PLAY ONLINE`, `CREATE ROOM`, `JOIN BATTLE`, `CALL`, `READY`), `YOUR TURN` banner, active board border, selected cell dashed outline, active toggles, setup progress bar |
| `amber` | `#FFB547` | Secondary/clue accent (`& DESTROYED`, section headers, `ARMY INJURED` stamp, last-called cell outline, call count badge, active filter/tab highlight) |
| `red` | `#FF4D5E` | Danger/destruction (`TANK DESTROYED!` stamp, `DEFEAT` title, destroyed unit ring/cross, injured cell red dot, Mine icon, `UNITS LOST` stat) |
| `cyan` | `#4CC9F0` | Submarine unit color, `YOUR FLEET` header/tab, `HINT` prefix, Decoy icon |
| `lime` | `#B8E04A` | Tank unit color |
| `orange` | `#FF7A45` | Firefighter (jet plane) unit color |
| `gold` | `#F5C84C` | Army (soldier) unit color, `VICTORY` title, Victory `REMATCH` CTA |

### Background & Glow Effects
- **Ambient Radar Background**: `#0A1520` base with subtle radial gradients (faint `#3DF2A6`/`#4CC9F0` glow on Title/Lobby/Gameplay, `#F5C84C` glow on Victory, `#FF4D5E` glow on Defeat). Title, Victory, and Defeat also feature thin concentric radar rings (`rgba(255,255,255,0.05)` or tinted at ~8% opacity).
- **Primary Button Glow**: `0 0 24px rgba(61, 242, 166, 0.35)` (green), `0 0 24px rgba(245, 200, 76, 0.35)` (gold), `0 0 24px rgba(255, 77, 94, 0.35)` (red).
- **Active Board Glow**: `1.5px solid #3DF2A6` with `0 0 20px rgba(61, 242, 166, 0.18)`.
- **Selected Cell Glow**: `2px dashed #3DF2A6` with `0 0 10px rgba(61, 242, 166, 0.35)` and subtle `#3DF2A6/15` fill.
- **Last-Called Cell Glow**: `1.5px solid #FFB547` with `0 0 12px rgba(255, 181, 71, 0.35)` and `#FFB547/15` fill.

---

## 2. Typography (Google Fonts)

- **`Bebas Neue`** (`--font-display`, uppercase, `letter-spacing: 0.04em`):
  - Hero titles (`INJURED`, `& DESTROYED`, `CHOOSE YOUR BATTLE`, `DEPLOY YOUR FORCES`, `VICTORY`, `DEFEAT`)
  - Turn banner status (`YOUR TURN`, `OPPONENT'S TURN`)
  - Tilted stamps (`ARMY INJURED`, `TANK DESTROYED!`)
  - Victory/Defeat stat numbers (`31`, `42%`, `3`, `5`)
- **`Rajdhani`** (`--font-ui`, weights 500/600/700):
  - All UI labels, section headings (`CREATE ROOM`, `JOIN ROOM`, `UNIT TRAY`, `ENEMY WATERS`, `YOUR FLEET`, `CALL LOG`), button text, descriptions, hints, call log items, roster labels.
- **`Share Tech Mono`** (`--font-mono`, `tabular-nums`):
  - Grid column headers (`1`–`12`) and row headers (`A`–`J`)
  - Selected coordinate readout (`J3`), room code inputs (`K 7 Q X`), room pill (`ROOM K7QX2`), call numbers (`#13`), footer metadata (`v0.1 · 2-player online · Private rooms`).

---

## 3. Spacing & Border Radius

- **Panels / Cards**: `12px`–`16px` radius, `1px solid #25475A`, `16px`–`24px` internal padding.
- **Buttons**: `8px`–`10px` radius, `12px 20px` padding (primary CTAs ~`48px`–`52px` tall).
- **Grid Cells**: `4px`–`6px` radius, `1px solid #25475A`, `2px`–`3px` gap between cells.
- **Pills / Chips / Badges**: `999px` (filters, room badge, turn dot) or `6px`–`8px` (unit chips, selected coord box).

---

## 4. Unit Icons (`Unit Icons.png`)

All four units are custom SVG React components matching the silhouettes and colors in `Unit Icons.png`:
1. **Submarine** (`#4CC9F0` cyan): Side-profile submarine hull with rounded nose, left tail fin, top conning tower + periscope, and two dark circular portholes.
2. **Tank** (`#B8E04A` lime): Side-profile tank with wide rounded tread base, sloped hull, turret, and horizontal barrel pointing right.
3. **Firefighter** (`#FF7A45` orange): Top-down swept-wing jet plane angled up-right (~45°), dark oval cockpit canopy, and twin tail stabilizers.
4. **Army** (`#F5C84C` gold): Front-facing soldier bust with rounded helmet + dark star emblem, olive-toned face with two square eyes, V-collar, and shoulders.

---

## 5. Shared Components

- **`Button`**:
  - `primary` (solid `#3DF2A6` with `#0A1520` bold text and green glow; supports `gold` and `red` variants for Victory/Defeat Rematch; disabled state dims to `#17303F` / `#7F9BAA` with reason text).
  - `secondary` (`#17303F` fill, `1px solid #25475A` border, `#E8F1F5` text).
- **`Panel`**: `#112230` container with `1px solid #25475A` border, `12px`–`16px` radius.
- **`Toggle`**: Pill switch (`44×24px`) with `#3DF2A6` track when ON, `#25475A` when OFF, and white circular thumb.
- **`UnitChip`**: Small rounded square (`24px`–`36px`) with subtle unit-colored border/tint holding the unit SVG icon; supports `alive`, `destroyed` (dimmed with red `×`), and `selected` states.
- **`Roster`**: Compact dual-row (`YOU` / `ENEMY`) 8-slot unit strip in the top bar (and centered on Victory/Defeat).
- **`TurnBanner`**: Centered top pill; glowing green border + green dot + `YOUR TURN` + subtitle when active; muted `#112230` + `#25475A` border + grey dot + `OPPONENT'S TURN` + `Choosing...` when waiting.
- **`Stamp`**: Tilted (`-3deg`) rectangular badge with `2px` border, dark translucent fill, outer glow, and `Bebas Neue` text (`amber` for injured, `red` for destroyed).
- **`GridCell`**: Supports all states:
  - `empty`: `#112230` / `#17303F` subtle cell with `#25475A` border.
  - `nothing`: faded `#7F9BAA` `×` mark.
  - `injured`: 1 or more small unit icons with a red dot (`#FF4D5E`) in the top-right corner of the cell.
  - `destroyed`: red-tinted cell (`#FF4D5E/15`) with a `#FF4D5E` ring around the unit icon.
  - `note`: dashed `#7F9BAA` border, `#7F9BAA` `?` or faded unit icon at `40%`–`60%` opacity.
  - `selected`: `#3DF2A6` dashed outline (`2px`) with green glow.
  - `last-called`: `#FFB547` solid outline with amber glow.
  - Hovering any cell displays a plain-English tooltip (e.g. `"J2: called. Army injured (an Army is touching this cell)"`).
- **`Grid`**: 12×10 coordinate grid (`1`–`12` top, `A`–`J` left in `Share Tech Mono`), optional green glowing border when active, and pinch-zoom support on mobile.

---

## 6. Screen Layouts

### Title (`1 · Title.png`, `M1 · Title.png`)
- **Desktop (1440×900, 100dvh)**: Two-column hero. Left: eyebrow `A GAME OF HIDDEN FORCES` in green, stacked `INJURED` (white) / `& DESTROYED` (amber), subtitle, `PLAY ONLINE` (primary green), `JOIN WITH CODE` (secondary), `HOW TO PLAY` + `SETTINGS` (side-by-side secondary), bottom version/meta line. Right: tilted/floating preview 12×10 tactical grid over concentric radar rings with `ARMY INJURED` (amber) and `TANK DESTROYED!` (red) stamps.
- **Mobile (390×844)**: Single-column vertical stack: preview grid with stamps on top, centered `INJURED & DESTROYED` title + subtitle below, full-width `PLAY ONLINE`, `JOIN WITH CODE`, and `HOW TO PLAY` / `SETTINGS` row at bottom.

### Lobby (`2 · Lobby.png`, `M2 · Lobby.png`)
- **Desktop**: Top header with `INJURED & DESTROYED` wordmark and player profile pill (`Seeya` / `Rank: Recruit`). `CHOOSE YOUR BATTLE` heading + subtitle. Two equal-height panels side-by-side:
  - Left (`CREATE ROOM`): 5 rule rows with icon badges, titles, descriptions, and `Toggle` switches (`Submarine Relocate`, `Tank Scan`, `Mine`, `Decoy`, `Turn timer`), plus full-width green `CREATE ROOM` button.
  - Right (`JOIN ROOM`): 5 individual monospace character boxes (`K 7 Q X _`) with green active border, full-width green `JOIN BATTLE` button, `OR` divider, and disabled/muted `PLAY VS BOT · COMING SOON` button.
- **Mobile**: Top header with wordmark + avatar circle, `CHOOSE YOUR BATTLE`, stacked `JOIN ROOM` card on top and `CREATE ROOM` card below.

### Setup (`3 · Setup.png`, `M3 · Setup.png`)
- **Desktop**: Top bar with wordmark, `1 SETUP — 2 BATTLE` stepper, and `ROOM K7QX2` pill. `DEPLOY YOUR FORCES` heading + subtitle. Left (~62%): 12×10 placement grid + bottom `TIP` banner. Right (~38%): `UNIT TRAY` panel with 4 selectable unit rows (icon, name, ability subtitle, dot counter `2/2`, green active border), `5 of 8 placed` progress bar, `RANDOMIZE` + `RESET` buttons, and full-width `READY` CTA.
- **Mobile**: Compact header + `ROOM K7QX2` pill, heading, full-width 12×10 grid, 4-column horizontal unit selector cards below the grid, progress bar, `RANDOMIZE` / `RESET` row, and full-width `READY` button.

### Gameplay (`4a`, `4b`, `M4`, `M5`, `M6`)
- **Desktop (100dvh, no page scroll)**:
  - **Top Bar**: `INJURED & DESTROYED` wordmark, centered `TurnBanner`, `YOU` / `ENEMY` `Roster` strips, and `?` help button.
  - **Main Area (Call Log Open — 4a)**: 3 columns:
    1. `ENEMY WATERS` (large 12×10 grid, green glowing border on your turn, `LEGEND` strip below).
    2. Middle column: `YOUR FLEET` (smaller 12×10 grid) stacked above `WHAT JUST HAPPENED` panel (showing tilted `Stamp` + plain-English explanation).
    3. Right column: `CALL LOG` panel with count badge (`13`), collapse `>` button, `ALL` / `YOU` / `ENEMY` filter pills, and scrollable newest-first call list.
  - **Main Area (Call Log Collapsed — 4b)**: Call log collapses into a slim vertical rail (`<`, count badge, vertical `CALL LOG` label, indicator dot), allowing `ENEMY WATERS` and `YOUR FLEET` grids to grow larger. Collapse preference is persisted.
  - **Bottom Bar**: Full-width `HINT` bar above action row: `SELECTED` coordinate box (`J3`), primary `CALL J3!` button (or disabled with reason), 4 ability cards (`Relocate`, `Scan`, `Mine`, `Decoy` with status `AVAILABLE`/`USED`), and `TURN 14 · 13 calls · 6 hits` (plus `LEGEND` button when collapsed).
- **Mobile (M4, M5, M6)**:
  - Top `TurnBanner`, compact `YOU` / `ENEMY` `Roster`, segmented tab switcher (`ENEMY WATERS` / `YOUR FLEET`), pinch-zoomable 12×10 grid, `HINT` bar.
  - **Your Turn (M4)**: `SELECTED` box + `CALL J3!` button, 4-column ability buttons, and collapsed `CALL LOG` bottom bar (`CALL LOG · 13 · latest call ^`).
  - **Opponent Turn (M5)**: `YOUR FLEET` tab active, `WHAT JUST HAPPENED` card with `Stamp`, disabled `WAIT FOR YOUR TURN` button, and `CALL LOG` bar.
  - **Call Log Sheet (M6)**: Slide-up bottom sheet with drag handle, `CALL LOG` + count pill + `Collapse v` button, `ALL` / `YOU` / `ENEMY` filter pills, and scrollable newest-first call cards.

### Victory & Defeat (`5 · Victory.png`, `6 · Defeat.png`, `M7`, `M8`)
- **Desktop**: Centered over concentric radial radar rings. `MATCH COMPLETE` eyebrow, huge glowing `VICTORY` (gold) or `DEFEAT` (red) `Bebas Neue` title, result subtitle + match meta (`vs Alex · Room K7QX2 · Turn 34`), 4-column stat cards (`CALLS`, `ACCURACY`, `BEST STREAK`, `UNITS LOST`), `ENEMY FLEET` & `YOUR FLEET` 8-unit summaries, and 4 action buttons (`REMATCH` primary gold/red, `WATCH REPLAY`, `SHARE RESULT`, `HOME`).
- **Mobile**: Same hierarchy stacked vertically: 2×2 stat grid, `ENEMY FLEET` & `YOUR FLEET` rows, full-width `REMATCH` button, and 3-column `REPLAY` / `SHARE` / `HOME` row.
