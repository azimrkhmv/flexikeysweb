# D1 — Three directions for the new look (B173, STOP 1)

**Bekzod:** open `/dev/directions`, pick A, B or C, or mix them ("B's buttons in A's colours"). My pick is in part 6.
**fk-coder:** part 1 is shared by all three, parts 2–4 are one direction each. Every number here is meant to be used as written.

Contrast numbers were measured with the WebAIM contrast checker on 15–16 Dec 2026. The limits are 4.5:1 for text and 3:1 for
large text and control edges.

| | In one line |
|---|---|
| **A. Quroq** | A warm patchwork quilt that the family sews, one patch per day. |
| **B. Soft Keys** | Everything you can press is a big soft key; pressing is the fun. |
| **C. Big Cloud** | Cloudy is the page: one huge cloud in a flat, strong sky. |

## 1. Shared by all three

### 1.1 What goes away

Today's page is a pale blue gradient with see-through white cards, the same round corners everywhere, and a white Cloudy on an
almost white page (1.08:1), drawn in two different ways. Nothing has a clear edge, and the only answer to a touch is a main button
that moves 3 px, so it feels bland. All three directions drop the gradient page, the see-through cards, the drifting clouds, the
twinkling stars, the moving shine on buttons and the second Cloudy drawing.

### 1.2 Rules

1. **One sign means "you can press this":** a running stitch on a filled cloth in A, a wall in B, an ink line or ink fill on a
   bubble or tile in C. Cards, week days and labels you cannot press never have it. Menu items and text links are the only
   things that can be pressed without it (icon + text).
2. One main button per screen.
3. A state never depends on colour alone: shape, depth or a picture changes too.
4. Child screens: no number, no red, no X, at most 6 words at a time, one moving thing at a time.
5. Nothing moves by itself. Animate only `transform` and `opacity`. Hover and pressed colours are an overlay layer that changes
   its `opacity`, never a transition on `background`, `border` or `box-shadow`.
6. With `prefers-reduced-motion` or the calm screen every duration is 0, and the "still version" named below is shown. The
   pressed state stays.
7. Faces of Cloudy change at once, without a transition.
8. Distance from Duolingo: no green main colour, no capital-letter labels, no winding path of round steps, no pill button with
   a darker bottom edge.

### 1.3 Sizes and timing

- Phone: 390 × 844, side padding 20. Desktop: 1440 × 900, landing content 1200 wide. For D1 the desktop layout starts at 1200 px;
  below that, use the phone layout in a centred column of at most 560 px. The x numbers are for 1440; on other wide screens keep the
  sizes and gaps and let the right column follow the right edge.
- Spacing steps: 4, 8, 12, 16, 20, 24, 32, 48, 64, 96.
- Smallest tap target: 48 px for grown-ups, 76 px for the child.
- Focus ring, only on `:focus-visible`: solid `focus` colour, 3 px wide, 3 px away. On child screens 5 px wide, 4 px away.
- Scan highlight on child tiles: solid `focus` colour, 6 px wide, 4 px away. It jumps, it does not slide.
- Press down: 90 ms `ease-out`. Hover overlay: 120 ms, only with `@media (hover: hover)`.

### 1.4 Fonts

| | Headings | Text |
|---|---|---|
| A | Podkova 700, 800 | Commissioner 400, 600, 700 |
| B | Unbounded 600, 700 | Onest 400, 600, 800 |
| C | Commissioner 800 with `font-variation-settings: "FLAR" 100, "VOLM" 100` ("flared") | Commissioner 400, 600, 700, both axes 0 |

- All four are variable fonts in the installed `next/font/google` list. Subsets `latin`, `latin-ext`, `cyrillic`;
  Commissioner needs `axes: ["FLAR", "VOLM"]` for C.
- Checked in Google's own coverage data: each has ʻ (U+02BB), ʼ (U+02BC) and the Russian letters. Today's heading font Fredoka
  has none of them, so parts of Uzbek headings and all Russian headings fall back to another font.
- Rejected because ʻ is missing: Rubik, Golos Text, Geologica, Sofia Sans, Balsamiq Sans, Manrope, Jost, Wix Madefor Display,
  Yanone Kaffeesatz, Shantell Sans, Parkinsans. Rejected for Bulgarian letter forms in Russian text: Montserrat Alternates
  ([review](https://type.today/en/journal/geo)).
- Commissioner's Cyrillic was [reviewed as good](https://type.today/en/journal/humanist) (June 2024). I found no such review for
  Podkova, Unbounded or Onest, so a Russian reader should look at them on the page.
- I could not render anything here: the drawings of Cloudy and the line counts are calculated, not seen. Expect one small round of
  corrections after the first look at the page.

### 1.5 Texts for the mocks

★ = new text. Everything else is already on the site, with one change: L9 in Russian is «Не торопись» today, but a parent reads it, so it
is «Не торопитесь» here. **Bekzod checks every Uzbek text.**

| Key | Where | uz | ru | en | Longest |
|---|---|---|---|---|---|
| L1 | top menu | Narxlar | Цены | Pricing | 7 |
| L2 | top menu | Kirish | Войти | Log in | 6 |
| L3 | small line | Bolalar serebral falaji (BSF) boʻlgan bolalar uchun uyda terapiya | Домашняя терапия для детей с ДЦП | Home therapy for children with cerebral palsy | uz 65 |
| L4 | title | Javoblaringiz asosida farzandingiz uchun kundalik reja | Ежедневный план для вашего ребёнка по вашим ответам | A daily plan for your child, made from your answers | uz 54 |
| L5 ★ | lead | Har kuni uyda bitta qisqa vazifa: birga qiladigan mashqlar va farzandingiz oʻynaydigan oʻyinlar. | Каждый день дома одно короткое задание: упражнения вместе с вами и игры, в которые играет ребёнок. | One short task at home each day: exercises you do together and games your child plays. | ru 98 |
| L6 | main button | Bepul boshlash | Начать бесплатно | Start free | ru 16 |
| L7 | second button | Demoni sinab koʻring | Попробовать демо | Try a demo | uz 20 |
| L8 ★ | note | Videolarni fizioterapevt tekshirgan | Видео проверил физиотерапевт | Videos checked by a physiotherapist | uz, en 35 |
| L9 | Cloudy says | Shoshilmang. Men shu yerdaman. | Не торопитесь. Я рядом. | Take your time. I'm right here. | en 31 |
| P1 | greeting | Salom, Dilnoza | Здравствуйте, Дильноза | Hello, Dilnoza | ru 22 |
| P2 | Cloudy says | Bugun uyda nima qilamiz? | Чем займёмся сегодня дома? | What shall we do at home today? | en 31 |
| P3 | heading | Bugun | Сегодня | Today | 7 |
| P4 ★ | tag, exercise | Siz va Ali birga | Вы и Али вместе | You and Ali together | en 20 |
| P5 | exercise | Barmoqlar sayri | Пальчики гуляют | Finger walk | 15 |
| P6 ★ | tag, games | Ali oʻynaydi | Играет Али | Ali plays | uz 12 |
| P7 | games | 3 ta oʻyin | 3 игры | 3 games | uz 10 |
| P8 | minutes | 3 daq / 9 daq | 3 мин / 9 мин | 3 min / 9 min | 5 |
| P9 | sum | Hammasi boʻlib taxminan 12 daqiqa | Всего около 12 мин | About 12 min in all | uz 33 |
| P10 | main button | Kunni boshlash | Начать день | Start the day | uz 14 |
| P11 | heading | Shu hafta | Эта неделя | This week | ru 10 |
| P12 | week days, read aloud only | Bajarildi / Dam olish / Keyin | Сделано / Пауза / Впереди | Done / Paused / Coming | – |
| P13 | page menu | Umumiy, Oʻyinlar, Mashqlar, Reja, Yana | Обзор, Игры, Упражнения, План, Ещё | Overview, Games, Exercises, Plan, More | ru 10 |
| C1 | prompt | Tingla va top | Послушай и найди | Listen and find | ru 16 |
| C2 | speaker, read aloud only | Yana tinglash | Послушать ещё раз | Listen again | – |
| C3 | right answer | Barakalla! | Молодец! | Nice work! | 10 |
| C4 | button | Keyingi | Дальше | Next | 7 |
| C5 | pictures, read aloud only | olma, mushuk, koptok, baliq | яблоко, кошка, мяч, рыба | apple, cat, ball, fish | – |

- Week in the mock: Monday done, Tuesday paused, Wednesday today, Thursday to Sunday coming. Weekday names come from
  `toLocaleDateString(…, { weekday: "short" })`, as in `Today.tsx`. A past day that was not done looks exactly like "coming".
- Also try the long name Muhammadali / Мухаммадали: P4 becomes 28 characters in English.

### 1.6 How to build `/dev/directions`

1. Folder `src/app/dev/directions/`, with the same production guard as `dev/design/layout.tsx`. No link to it anywhere.
2. All colours in one file, `src/app/dev/directions/tokens.ts`, plus this line in `colourAllowList.txt`:
   `app/dev/directions/tokens.ts — B173 D1 draft directions for Bekzod, deleted after STOP 1`. Other files use CSS variables only.
3. A plain English bar on top: direction, screen (tile, landing, parent, child), light / dark, uz / ru / en, phone / desktop,
   motion on / off, "play the motion again". Keep the choice in the address (`?d=b&s=child&m=dark&l=ru&w=phone&motion=off`).
4. "Phone" shows the mock in a 390 × 844 `<iframe>` of the same page without the bar, so the real media queries work on
   Bekzod's computer. "Desktop" fills the window.
5. Style tile, in this order: name and feel; colour swatches with hex and ratio; type (L4 and C1 in three languages, and
   "oʻ gʻ maʼlumot"); buttons in every state; a card; the week row; the child tile in every state; Cloudy's three faces; the
   standout motion with a replay button.
6. `data-state="hover"`, `"pressed"`, `"focus"`, `"disabled"`, `"done"` (and the child tile states) force a state, so still
   screenshots can show it.
7. The mocks work a little: P10 plays the parent's moment; in the child game apple is right and the others become "tried".
   All titles and texts are visible from the first paint; only Cloudy, a patch or a key moves.
8. Icons from lucide: `Hand Video Volume2 Gamepad2 Heart Shapes House HeartPulse CalendarCheck Ellipsis Bell Globe Menu ArrowLeft
   Pause Play Check`. Page menu order: `House Gamepad2 HeartPulse CalendarCheck Ellipsis`. Pictures: `<ItemArt id="apple" />`, `cat`,
   `ball`, `fish`; they are system emoji today and become real pictures in batch 3.
9. Headings use `text-wrap: balance`. If a heading needs more lines than its limit, use the next smaller step from the type table.
   Never cut or hyphenate a text.
10. In the report: the woff2 size in KB of each direction's fonts. My speed notes in part 5 are estimates.

## 2. Direction A — "Quroq" (the patchwork quilt)

### A1. Feel

A warm quilt that the family sews together, one patch for each day. Bright Uzbek cloth colours on a sunny cotton ground, held by
visible stitches. Nothing is ever lost: a day that was not done is simply a patch that is still waiting.

### A2. Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `page` | `#FFF0CF` | `#241429` | page ground |
| `cotton` | `#FFFBF6` | `#38213F` | cards, child tiles, secondary button |
| `ink` | `#3B1F3A` | `#FFF1E2` | text and icons |
| `muted` | `#6E4A63` | `#D8BFD0` | second-line text, only on `page` and `cotton` |
| `firuza` | `#0B6B6B` | `#7AD1C6` | primary button, links |
| `onFiruza` | `#FFFBF6` | `#241429` | label on `firuza` |
| `stitch` | `#6E4465` | `#CDB0CB` | running stitch, the edge of everything you can press |
| `focus` | `#3B1F3A` | `#FFF1E2` | focus ring |
| `off` | `#EFE3C4` | `#33203A` | disabled fill |

Six cloths, one per skill area. Text on a cloth is always `ink`.

| Cloth | Skill | Light | `ink` on it | Dark | `ink` on it |
|---|---|---|---|---|---|
| saffron | Attention | `#F8BF3C` | 8.66 | `#7A5416` | 6.09 |
| lilac | Memory | `#C79FE0` | 6.55 | `#654A80` | 6.65 |
| clay | Flexibility | `#F08F5F` | 6.09 | `#8A4A2E` | 6.10 |
| pistachio | Reasoning | `#B4CF7A` | 8.41 | `#4F6130` | 6.13 |
| turquoise | Language | `#6CC5BB` | 7.16 | `#1F6663` | 6.03 |
| blue | Math | `#8FB4E8` | 6.83 | `#2F4A7E` | 7.88 |

| Pair | Light | Dark |
|---|---|---|
| `ink` on `page` / on `cotton` | 12.9 / 14.1 | 15.6 / 12.9 |
| `muted` on `page` / on `cotton` / on `off` | 6.59 / 7.22 / 5.82 | 10.1 / 8.42 / 8.72 |
| `onFiruza` on `firuza` / pressed (`#084F50`, dark `#5DB8AD`) | 6.12 / 9.08 | 9.74 / 7.39 |
| `firuza` on `page` / on `cotton` | 5.59 / 6.12 | 9.74 / 8.07 |
| `stitch` on `page` / on `cotton` | 6.95 / 7.61 | 8.83 / 7.31 |
| `stitch` on the worst cloth | 3.28 (clay) | 3.39 (turquoise) |

### A3. Type

| Style | Font | Phone (size/line) | Desktop |
|---|---|---|---|
| Landing title | Podkova 800, -0.01em | 34/38, at most 4 lines, then 32, 30 | 56/60, 4 lines |
| Page title | Podkova 800 | 28/34 | 40/46 |
| Section | Podkova 700 | 22/28 | 26/32 |
| Card title | Podkova 700 | 20/26 | 22/28 |
| Text | Commissioner 400 | 17/26 | 18/28 |
| Small | Commissioner 600 | 15/20 | 15/20 |
| Button | Commissioner 700 | 18/24 | 18/24 |
| Child prompt | Podkova 800 | 32/38, 2 lines | 44/50, 1 line |

### A4. Buttons: "cushions"

58 px high, radius 18, side padding 28. Inside, 5 px from the edge, a running stitch: 2 px dashed line, radius 13. Soft shadow
`0 8px 16px -10px` in `#3B1F3A` at 45 % (no shadow in dark mode). On child screens: 76 px high, radius 22, stitch 2.5 px.

| | Main | Second | Quiet |
|---|---|---|---|
| Fill | `firuza` | `cotton` | none |
| Running stitch | `onFiruza` | `stitch` | none; the text has a 2 px underline, 4 px below it |
| Label | `onFiruza` | `ink` | `firuza` |

| State | What changes |
|---|---|
| hover | overlay `ink` 10 % (second button 5 %) |
| pressed | the cushion is squeezed: `scale(.97, .92)`, overlay `firuzaDown` (main) or `ink` 12 % (second); back in 220 ms with `cubic-bezier(.3,1.5,.5,1)` |
| focus | ring from 1.3 |
| disabled | fill `off`, label `muted`, no stitch, no shadow |
| done | fill turquoise cloth, label `ink` with `Check`, no running stitch, one corner stitch on each corner |

`firuzaDown` = `#084F50`, dark `#5DB8AD`. **Corner stitch:** a line 12 px long, 3 px thick, round ends, at 45° across the corner, colour
`stitch`. So: running stitch on a filled cloth = "press me"; four corner stitches = "sewn on, finished"; an empty dashed outline = "a
place that is still waiting".

### A5. Card and week

- **Card:** `cotton`, radius 22, padding 16, no line, shadow `0 10px 24px -16px` in `#3B1F3A` at 35 % (none in dark). On the left
  a flat cloth square 64 × 64, radius 14, with a 28 px `ink` icon. A card you can press also gets a running stitch 6 px from
  the edge and `scale(.985, .97)` when pressed.
- **Week:** one strip of seven patches without gaps, outer radius 14, each 50 × 56 (desktop 56 × 60), weekday above in small `muted`.

| Day | Look |
|---|---|
| done | a cloth with four corner stitches and `Check`: Mon saffron, Tue lilac, Wed clay, Thu pistachio, Fri turquoise, Sat blue, Sun saffron |
| today | `cotton` with a full 3 px `firuza` line, weekday in `ink` |
| paused | `cotton` with `Pause` in `muted` |
| coming | no fill, 1.5 px dashed `stitch` at 45 % |

### A6. Child tile

`cotton`, radius 24, running stitch 2.5 px dashed, 7 px from the edge (radius 18). The picture is centred at 56 % of the tile.

| State | Look |
|---|---|
| pressed | `scale(.95)`, overlay `ink` 10 %, back in 220 ms |
| hold to choose | today's `Target` ring in `firuza` |
| hint (after 2 misses) | the right tile's stitch fades 1 → .3 → 1, twice, 700 ms each. Still version: the stitch is a full 4 px line |
| tried | fill `page`, picture at 55 %, no stitch, cannot be pressed |
| right | full 4 px `firuza` line instead of the stitch, then four corner stitches, 5 px thick, in `firuza` (A8) |
| faded (after 4 misses) | 25 % opacity, cannot be pressed |

### A7. Cloudy: a sewn felt cloud

A stuffed toy in milky turquoise felt, hand-sewn with plum thread, with one saffron patch on his side. His eyes are sewn ovals,
never buttons (button eyes look creepy). Same colours in light and dark; the felt line is 3.25:1 on `page`.

```text
viewBox="0 0 240 220"      draw in this order      felt line = stroke #3A938B, 4, round joins
feet    ellipse 92,190 rx17 ry11 · ellipse 148,190 rx17 ry11                              fill #8FD0C6 + felt line
arms    rect 4,118 44×26 rx13, rotate(-20 34 131) · rect 192,118 44×26 rx13, rotate(20 206 131)   same
body    M66 182 A42 42 0 0 1 36 108 A40 40 0 0 1 84 56 A44 44 0 0 1 166 50
        A40 40 0 0 1 206 110 A42 42 0 0 1 174 182 Z                                       fill #A6DDD4 + felt line
seam    the body path, translate(14.4 12.96) scale(.88)        no fill, stroke #6E4465, 3, dasharray 9 8, round caps
patch   rect 43,131 32×32 rx5                                  fill #F8BF3C
        M40 128 L48 136 M78 128 L70 136 M78 166 L70 158 M40 166 L48 158   stroke #6E4465, 3.5, round caps
        (both inside rotate(-8 59 147))
cheeks  ellipse 88,124 rx9 ry6 · ellipse 164,124 rx9 ry6       fill #F4B08A
eyes    ellipse 104,104 rx7.5 ry10 · ellipse 148,104 rx7.5 ry10   fill #3B1F3A
        light dots r2.6 at 101.5,100 and 145.5,100             fill #FFFBF6
mouth   M112 126 Q126 140 140 126                              stroke #3B1F3A, 4.5, round caps
```

| Face | Eyes | Mouth | Body |
|---|---|---|---|
| Calm | as drawn | as drawn | as drawn |
| Glad | arcs `M96 106 Q104 95 112 106` and `M140 106 Q148 95 156 106`, stroke 4.5, no dots | filled `M110 122 Q126 144 142 122 Z`, tongue ellipse 126,128 rx6 ry3 `#F08F5F` | arms up: rotate 28 (left) and -28 (right) |
| Listening | eyes and dots 3 px towards the speaker | `M118 130 Q126 134 134 130` | whole figure `rotate(-4 120 190)`, right arm rotate -40 |

**Behaviour:** a toy. He stands on the edge of the quilt or of a card, tilts his head and lifts an arm when you do something. He
never walks, floats or breathes.

### A8. The one standout motion: "the patch is sewn on"

| Time | What moves |
|---|---|
| 0–320 ms | the patch lands: from `translateY(-14px) rotate(-6deg) scale(1.12)` to its place, `cubic-bezier(.2,.9,.3,1.15)`; its opacity goes 0 → 1 in the first 120 ms |
| 320, 440, 560, 680 ms | the four corner stitches appear in turn, clockwise from top left: opacity 0 → 1 and `scale(.4)` → 1, 120 ms each |
| 800 ms | still again; Cloudy is glad |

- Landing: once, 600 ms after the page opens, in the empty place of the quilt. Parent: when P10 is pressed, on today's patch in the
  week. Child: on the right tile, only the stitches (480 ms); the tile itself does not move.
- Still version: the patch and its stitches are simply there.

### A9. Fun, calm, risk

- **Fun:** something grows. Every done day adds a patch, and after four weeks the family has its own quilt.
- **Calm:** cloth colours without shine, one patch moves at a time, and a skipped day is a waiting place, not a hole.
- **Risk:** it can look old-fashioned, or too young for a 15-year-old. Many patches make a page busy, so a quilt appears once per
  page and the rest is plain cotton. It needs the most drawing work.

### A10. Mock screens

Cloth codes: S saffron, L lilac, C clay, P pistachio, T turquoise, B blue. `T/S` is one patch split along the diagonal (hard-stop
`linear-gradient(135deg)`). `○` is the empty place (dashed line); it receives a clay patch with `Heart`.

**Landing** (numbers are y from the top)

| Part | Phone | Desktop |
|---|---|---|
| Bar | 0–64: wordmark "FlexiKeys" in Podkova 800, 24 px; `Globe` and `Menu` right | 80 high: wordmark 28 px; right L1, `Globe`, L2 as text |
| L3 | 76, small, `firuza`, 2 lines | x 120, y 150, text column 580 wide |
| L4 | 124, landing title | 180 |
| L5 | 286, text, 3 lines | below, gap 16 |
| L6, L7 | 382, full width, one under the other, gap 12 | below in a row, gap 16, width by text |
| L8 | 526, small, `muted` | below, gap 20 |
| Quilt | from 680, full width, patches 130 × 130 without gaps, runs off the bottom. Rows: `S ○ T` and `L/P B S/C` | from x 792, y 290, patches 144 × 144, runs off the right and the bottom. Rows: `S T/S B P C`, `L ○ S/B T L/P`, `P B C/L S T`, `C/S T P L/B S`, `B S L/T C P` |
| Icons on the quilt | 44 px, `ink`: `Hand` on the first S, `Gamepad2` on the first T, `Volume2` on the first B | same |
| Cloudy | 128 wide, right side, feet on the quilt's top edge; L9 to his left in a `cotton` bubble, radius 18 | 200 wide at x 850, feet on y 290; bubble to his right |

**Parent home**

| Part | Phone | Desktop |
|---|---|---|
| Bar | 0–64: P1 in section size, `Bell` right | left menu 240 wide in `cotton`: wordmark and five items, 52 high; P1 as page title at x 280, y 40 |
| Cloudy | 76: 96 wide, left; P2 in section size in a bubble to his right, 2 lines | right column (x 1000, 400 wide): 200 wide, bubble above him |
| P3 | 188, section | x 280, y 120 |
| Card | from 226: clay square with `Hand`, P4 small `muted`, P5, right P8 (3); a full 1.5 px line (`stitch` at 25 %); turquoise square with `Gamepad2`, P6 small `muted`, P7, right P8 (9); P9 small `muted`; P10 main button, full width | x 280, 680 wide, the two rows side by side |
| Week | 540: P11, weekdays, strip of 7 × 50 | under the card, strip of 7 × 56 |
| Menu | fixed, 68 high, `cotton`; icon 24, label 13/16 Commissioner 700; active item: a saffron square 52 × 34, radius 10, behind the icon | active item: the same saffron square |

**Child game**

| Part | Phone | Desktop |
|---|---|---|
| Ground | the whole screen is turquoise cloth (Language) | same |
| Header | 8–84: `ArrowLeft` and `Pause` on `cotton` cushions 76 × 76; between them five small patches 20 × 20, radius 5, gap 8: 2 finished (`cotton` with one stitch cross), 1 now (saffron), 2 to come (2 px dashed `ink`) | same, padding 32 |
| Prompt | 96–172: main cushion 76 × 76 with `Volume2` 34 px, then C1 | centred, y 150 |
| Tiles | 188–538: 2 × 2, each 168 × 168, gap 14, picture 96 px | one row, each 220 × 220, gap 24, y 290, picture 128 px |
| Bottom | Cloudy 132 wide, left, 12 from the bottom. The room for C3 and C4 is kept free. After the right answer: C3 in section size in a bubble next to him, C4 as a main cushion 76 high, at least 160 wide, right | Cloudy 220 wide; C4 right, 48 from the bottom |

## 3. Direction B — "Soft Keys"

### B1. Feel

The name FlexiKeys, made real: everything you can press is a big soft key, and pressing it feels good. The page itself is quiet
mint, so the keys are the only loud thing on it. Cloudy is the helper who stands on the keys and goes down with them.

### B2. Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `page` | `#D2EDE0` | `#1D1533` | page ground |
| `tray` | `#AFDCC9` | `#2A2048` | sunken area that holds a group of keys |
| `plate` | `#FFFFFF` | `#3A2E5E` | flat reading card, cannot be pressed |
| `key` | `#FFFFFF` | `#3A2E5E` | face of a plain key |
| `keyWall` | `#6F5E92` | `#9C8BD0` | wall of a plain key |
| `ink` | `#2B1D45` | `#F4EFFF` | text and icons |
| `muted` | `#5A4B78` | `#C5BADF` | second-line text, only on `page`, `tray`, `plate` |
| `mango` | `#FFB938` | `#FFB938` | the one key to press now, and a key that is lit |
| `onMango` | `#2B1D45` | `#2B1D45` | label on `mango` |
| `mangoWall` | `#99590A` | `#99590A` | wall of the mango key |
| `off` | `#E4EFEA` | `#2F2650` | face of a disabled key |
| `focus` | `#2B1D45` | `#F4EFFF` | focus ring |

Six key colours, one per skill area. The legend is always `ink`.

| Key | Skill | Light face / wall | `ink` on face | wall on face | wall on `tray` | Dark face / wall | `ink` on face | wall on face |
|---|---|---|---|---|---|---|---|---|
| cream | Attention | `#FFF1C2` / `#806617` | 13.6 | 4.85 | 3.62 | `#5A4A1E` / `#DCC27A` | 7.66 | 4.94 |
| lilac | Memory | `#CDBFFF` / `#6F5AB8` | 9.15 | 3.26 | 3.62 | `#4B3C86` / `#A997F0` | 8.13 | 3.65 |
| pink | Flexibility | `#FFC0D2` / `#9A4B78` | 10.0 | 3.75 | 3.80 | `#6B3058` / `#E58BB4` | 8.51 | 3.96 |
| lime | Reasoning | `#D6EA8F` / `#5F7320` | 11.7 | 4.04 | 3.51 | `#46551A` / `#B3CC5A` | 7.23 | 4.54 |
| sky | Language | `#A8D8F8` / `#2F6E9E` | 10.1 | 3.60 | 3.61 | `#1F4B70` / `#6DB6E6` | 8.10 | 4.12 |
| aqua | Math | `#8FDDD6` / `#1F7672` | 9.88 | 3.46 | 3.57 | `#1C5553` / `#62C7BE` | 7.53 | 4.21 |

| Pair | Light | Dark |
|---|---|---|
| `ink` on `page` / `tray` / `key` | 12.4 / 10.1 / 15.3 | 15.4 / 13.3 / 10.7 |
| `muted` on `page` / `tray` / `plate` / `off` | 6.24 / 5.12 / 7.74 / 6.57 | 9.49 / 8.19 / 6.61 / 7.57 |
| `onMango` on `mango` | 8.97 | 8.97 |
| `mangoWall` on `page` / `tray` / `mango` | 4.46 / 3.67 / 3.23 | 3.13 / the `mango` face is the edge / 3.23 |
| `keyWall` on `page` / `tray` / `key` | 4.58 / 3.76 / 5.68 | 5.81 / 5.01 / 4.05 |

In dark mode the walls are lighter than the faces, like a keyboard lit from below. There is no glow and no blur.

### B3. Type

| Style | Font | Phone (size/line) | Desktop |
|---|---|---|---|
| Landing title | Unbounded 700, -0.02em | 25/33, at most 4 lines, then 23 | 42/52, 4 lines |
| Page title | Unbounded 700 | 22/30 | 32/42 |
| Section | Unbounded 600 | 17/24 | 20/28 |
| Card title | Onest 800 | 18/24 | 20/26 |
| Text | Onest 400 | 17/26 | 18/28 |
| Small | Onest 600 | 15/20 | 15/20 |
| Button | Onest 800 | 18/24 | 18/24 |
| Child prompt | Unbounded 700 | 25/34, 2 lines | 36/46, 1 line |

Unbounded is wide: never inside a button, never for a text longer than the landing title.

### B4. Buttons: "keys"

A key has two layers. The **wall** is the whole button and never moves. The **face** lies on it, and the wall shows on **all four
sides**, like a keyboard key seen from above. Only the face moves, so nothing around it shifts.

| | Main (mango) | Second (plain) | Small (icon) | Quiet |
|---|---|---|---|---|
| Whole key | 62 high, side padding 28 | same | 48 × 48 | 48 high |
| Wall | `mangoWall`, radius 20 | `keyWall`, radius 20 | `keyWall`, radius 14 | none |
| Wall visible, top / sides / bottom | 3 / 5 / 10 | same | 2 / 3 / 7 | – |
| Face | `mango`, radius 15 | `key`, radius 15 | `key`, radius 11 | none, underlined text |
| Label | `onMango` | `ink` | `ink` | `ink` |

On child screens (and for the toy keys on the landing): 76 px or more, wall visible 4 / 6 / 12, wall radius 22, face radius 16.

| State | What changes |
|---|---|
| hover | white overlay 28 % on mango and skill keys, `ink` overlay 6 % on plain keys |
| pressed | the face goes down: `translateY(6px)` (small key 4 px), so the bottom wall almost closes; back in 160 ms with `cubic-bezier(.2,.8,.3,1)` |
| focus | ring from 1.3, around the wall |
| disabled | the face is already down, colour `off`, label `muted`, wall `#B5CABF` (dark `#463B70`) |
| done ("lit") | the face stays down, `mango`, with `Check` in front of the label |

### B5. Card and week

- **Card ("plate"):** `plate`, radius 24, padding 16, **no wall, no shadow**: flat means "only to read". On the left a flat square
  52 × 52, radius 14, in a key colour, with a 26 px `ink` icon.
- **Tray:** holds a group of keys and plates: `tray`, radius 28, padding 14, no line, no inner shadow. At most one tray per screen.
- **Week:** seven flat lights without walls (the days cannot be pressed), 44 × 56, radius 12, gap 7 (desktop 72 × 72, gap 12); weekday in
  Onest 600 13/16, an 18 px icon under it.

| Day | Look |
|---|---|
| done | `mango` with `Check`, text `onMango` |
| today | `plate` with a 3 px `ink` line |
| paused | `off` with `Pause` in `muted` |
| coming | `tray` colour, weekday in `muted`, no icon |

### B6. Child tile: a big key

Wall radius 28, visible 4 / 6 / 14, face radius 22, colours `keyWall` and `key`. The picture is centred at 56 % of the tile.

| State | Look |
|---|---|
| pressed | face `translateY(8px)` |
| hold to choose | the face sinks from 0 to 8 px, `linear`, over the child's own hold time; let go early and it comes back in 160 ms. This is only a style on today's `Target` states, the logic stays. Style tile: show it still at 0, 4 and 8 px. Still version: today's ring |
| hint (after 2 misses) | the right key dips 4 px and comes back, twice, 700 ms each. Still version: a 4 px `mangoWall` line inside the face |
| tried | face down, `off`, picture at 55 %, cannot be pressed |
| right | the face stays down and lights up: a `mango` layer fades in over 160 ms, the wall becomes `mangoWall` |
| faded (after 4 misses) | 25 % opacity, cannot be pressed |

### B7. Cloudy: the key presser

A flat lilac cloud with long bendy arms and legs, big eyes, eyebrows and caramel shoes. He has a dark lower edge, as if he were
a key himself. He stands on the keys and is curious about what you press. Same colours in light and dark.

```text
viewBox="0 0 240 260"      draw in this order
legs    M100 150 C98 178 84 186 88 214 · M146 150 C148 178 160 188 156 214       stroke #6F5AB8, 13, round caps
shoes   rect 66,210 34×18 rx9 · rect 146,210 34×18 rx9                           fill #99590A
arms    M46 114 C24 118 18 138 26 156 · M198 114 C220 118 226 138 218 156       stroke #6F5AB8, 12, round caps
hands   circle r10 at 26,158 · circle r10 at 218,158                             fill #6F5AB8
wall    the body path, translate(0 9)                                            fill #6F5AB8
body    M74 150 A35 35 0 0 1 48 88 A36 36 0 0 1 92 42 A34 34 0 0 1 154 42
        A36 36 0 0 1 194 90 A34 34 0 0 1 168 150 Z                               fill #A793F2
eyes    ellipse 104,88 rx15 ry18 · ellipse 140,88 rx15 ry18                      fill #FFFFFF
        pupils r7.5 at 107,91 and 137,91                                         fill #2B1D45
        light dots r2.4 at 104.5,88 and 134.5,88                                 fill #FFFFFF
brows   M92 62 Q102 56 113 61 · M131 61 Q142 56 152 62                           stroke #2B1D45, 5, round caps
mouth   M108 117 Q122 130 136 117                                                stroke #2B1D45, 5, round caps
```

| Face | Eyes and brows | Mouth | Body |
|---|---|---|---|
| Ready | as drawn; pupils and dots move up to 5 px towards the main key or the last thing you pressed, 140 ms | as drawn | as drawn |
| Glad | arcs `M92 92 Q104 77 116 92` and `M128 92 Q140 77 152 92`, stroke 5.5, instead of the eyes; brows 4 px higher | filled `M106 114 Q122 138 138 114 Z`, tongue ellipse 122,121 rx7 ry3.5 `#FFC0D2` | arms up: `M46 114 C22 106 14 84 22 66` and `M198 114 C222 106 230 84 222 66`, hands at 22,64 and 222,64 |
| Listening | left brow 6 px higher, pupils towards the speaker | `M113 119 Q122 124 131 119` | whole figure `rotate(5 122 228)` |

**Behaviour:** his shoes stand on the top edge of a tray (bottom of the shoes = y 228 in the drawing). When a key below him goes
down, he goes down 4 px with it. He looks at the key you touch. He never walks around and never blinks in a loop.

### B8. The one standout motion: "the key wave"

| Time after the press | What moves |
|---|---|
| 0–90 ms | the face of the pressed key goes down 6 px |
| 60 ms × distance | each neighbour in the same group dips 3 px (110 ms) and comes back (200 ms). Distance = keys away, at most 4 |
| when the wave is under him | Cloudy dips 4 px, comes back and is glad |
| 550 ms | everything is still again |

- Easing `cubic-bezier(.2,.8,.3,1)`.
- Landing: once, 500 ms after the page opens, starting at the mango key as if Cloudy had pressed it (the key comes up again after
  160 ms), and on every press in the tray. Parent: P10 sends the wave through the seven days (each light dips 3 px), and today's light
  turns `mango`.
- Child: **no wave.** Only the right key goes down and lights up, then Cloudy is glad. One moving thing at a time.
- Still version: the pressed key is down and lit at once; nothing else moves.

### B9. Fun, calm, risk

- **Fun:** pressing is the toy. Children here train reaching, pressing and holding, and each of these gets an answer they can see.
- **Calm:** one mango key and at most one tray per screen, flat plates for reading, and everything is still again after half a second.
- **Risk:** raised buttons can remind people of Duolingo. Our distance: walls on all four sides, squarer keys, mint and mango, no
  capitals, no path. Too many keys can make a grown-up page look like a toy, so on parent pages only real buttons are keys.

### B10. Mock screens

**Landing** (numbers are y from the top). The main button is the biggest key on Cloudy's keyboard.

| Part | Phone | Desktop |
|---|---|---|
| Bar | 0–64: wordmark "FlexiKeys" in Unbounded 700, 19 px; `Globe` and `Menu` as small keys | 80 high: wordmark 22 px; L1, L2 as text, `Globe` as a small key |
| L3 | 76, small, `muted`, 2 lines | x 120, y 170, text column 560 wide |
| L4 | 124, landing title | 200 |
| L5 | 266, text, 3 lines | below, gap 16 |
| L8 | 356, small, `muted` | below, gap 16 |
| Tray | from 500 to the bottom, full width, radius 28 28 0 0, padding 16 20, gap 10 | x 720, y 320, 640 × 372, radius 36, padding 32, gap 14 |
| In the tray | L6 mango key, full width; L7 plain key, full width; two rows of four toy keys 80 × 80 | row 1, 72 high: L6 mango 300 wide, L7 plain 262 wide; rows 2 and 3: five toy keys 104 × 104 each |
| Toy keys | cream `Hand`, sky `Volume2`, lilac `Gamepad2`, pink `Heart`; lime `Shapes`, plain `Video`, aqua, cream | cream `Hand`, sky `Volume2`, plain `Video`, pink `Heart`, lime `Shapes`; lilac `Gamepad2`, aqua, cream, sky, pink |
| Cloudy | 120 wide, right side (x 250), shoes on y 500; L9 on a plate with a pointer, left of him | 210 wide at x 1100, shoes on y 320; plate left of him |

Toy keys carry a 30 px icon or nothing. They only dip and wave: `aria-hidden`, not in the tab order.

**Parent home**

| Part | Phone | Desktop |
|---|---|---|
| Bar | 0–64: P1 in Onest 800 20/26, `Bell` as a small key | left menu 248 wide on `page`: wordmark and five items, 52 high; P1 as page title at x 290, y 40 |
| Cloudy | right side, 96 wide, shoes on y 190; P2 in section size on a plate left of him, y 84–170, 2 lines | 170 wide, on the right end of the tray; plate left of him |
| Tray | 190–506: P3; two plates 72 high, gap 8: cream square with `Hand`, P4 small `muted`, P5, right P8 (3); sky square with `Gamepad2`, P6 small `muted`, P7, right P8 (9); P9 small `muted`; P10 mango key, full width | x 290, y 250, 720 wide; the two plates side by side |
| Week | 530: P11, then seven lights | under the tray, lights 72 × 72 |
| Menu | fixed, 68 high, `plate`; icon 24, label 13/16 Onest 600; active item: the icon lies on a pressed plain key 56 × 34, label 800 | active item: a pressed plain key behind icon and text |

**Child game**

| Part | Phone | Desktop |
|---|---|---|
| Ground | `page`; the tray is the only large coloured area | same |
| Header | 8–84: `ArrowLeft` and `Pause` as keys 76 × 76; between them five round lights 16 px, gap 10: 2 finished (`mango`, 3 px `mangoWall` line), 1 now (`key`, 4 px `ink` line), 2 to come (`tray`, 3 px `keyWall` line) | same, padding 32 |
| Prompt | 96–172: a sky key 76 × 76 (Language) with `Volume2` 34 px, then C1 | x 220, y 180 |
| Tray | 188–538: 350 × 350, radius 32, padding 12, gap 12, four keys 157 × 157, picture 88 px | 1000 × 268, y 300, padding 24, gap 24, four keys 220 × 220, picture 124 px |
| Bottom | Cloudy 120 wide, left, shoes 16 from the bottom. The room for C3 and C4 is kept free. After the right answer: C3 in section size on a plate next to him, C4 as a mango key 76 high, at least 160 wide, right | Cloudy 190 wide stands on the right end of the tray; C4 bottom right |

## 4. Direction C — "Big Cloud"

### C1. Feel

Cloudy is the page: one huge white cloud that rises into a flat, strong sky and carries everything you need today. There are no
shadows, no frames and no small decorations, only big shapes, big words and two eyes that look at what you press. It is the
calmest of the three, and the one with the most character per shape.

### C2. Colours

| Token | Light | Dark | Use |
|---|---|---|---|
| `cloud` | `#FFFFFF` | `#263655` | Cloudy's body = the sheet that holds text and cards |
| `ink` | `#17302E` | `#F1F5FF` | text, icons, primary button, the line around controls |
| `onInk` | `#FFFFFF` | `#14203A` | label on an `ink` button |
| `muted` | `#4A625F` | `#B9C6DE` | second-line text, only on `cloud` and tints, never on a sky |
| `sun` | `#FFC44D` | `#FFC44D` | one small accent: today, a right answer. Its text is `#17302E` / `#14203A` |
| `off` | `#E6ECEA` | `#33456B` | disabled fill |
| `focus` | `#17302E` | `#F1F5FF` | focus ring |

Six skies, one per skill area. Text on a sky is always `ink`. `sunrise` is also the FlexiKeys colour for all grown-up pages.

| Sky | Skill | Light | `ink` on it | Dark | `ink` on it | Tint on the cloud, light / dark | `ink` on tint |
|---|---|---|---|---|---|---|---|
| sunrise | Flexibility, grown-ups | `#F7987A` | 6.49 | `#3A1626` | 14.5 | `#FFE1D6` / `#5A3340` | 11.3 / 9.70 |
| noon | Language | `#6DB4EA` | 6.25 | `#0C2340` | 14.4 | `#D9ECFB` / `#2F4B70` | 11.5 / 8.15 |
| dusk | Memory | `#A697EA` | 5.49 | `#1F1947` | 14.9 | `#E7E1FB` / `#443D73` | 11.0 / 8.90 |
| meadow | Reasoning | `#86C49A` | 6.92 | `#0E2A22` | 14.0 | `#DDF1E3` / `#2B5145` | 11.8 / 8.13 |
| sunny | Attention | `#FFC44D` | 8.84 | `#362807` | 13.1 | `#FFEFC7` / `#5B4A22` | 12.2 / 7.86 |
| lagoon | Math | `#62C3BF` | 6.72 | `#0A2C2F` | 13.6 | not needed in D1 | – |

| Pair | Light | Dark |
|---|---|---|
| `ink` on `cloud` | 14.0 | 11.0 |
| `onInk` on `ink` / pressed (`#2C4542`, dark `#D5DDF0`) | 14.0 / 10.3 | 14.8 / 11.8 |
| `muted` on `cloud` / worst tint / `off` | 6.55 / 5.30 / 5.47 | 7.00 / 4.98 / 5.53 |
| text on `sun` | 8.84 | 10.2 |
| the cloud against `sunrise` (today: white on `#EEF7FF`, 1.08) | 2.15 | 1.31, so he gets a moonlit edge (C7), at least 5.61 |

### C3. Type

| Style | Font | Phone (size/line) | Desktop |
|---|---|---|---|
| Landing title | Commissioner 800 flared, -0.02em | 36/38, at most 5 lines, then 34, 32 | 72/74, 4 lines |
| Page title | 800 flared | 28/32 | 44/48 |
| Section | 800 flared | 22/28 | 28/34 |
| Card title | 700 | 19/24 | 20/26 |
| Text | 400 | 17/26 | 18/28 |
| Small | 600 | 15/20 | 15/20 |
| Button | 700 | 18/24 | 18/24 |
| Child prompt | 800 flared | 34/38, 2 lines | 52/56, 1 line |

### C4. Buttons: "replies"

Cloudy asks and the buttons are your answers, so they are speech bubbles with one small corner, bottom left. 60 px high (child
screens 76), side padding 28, radius 26 26 26 6, no shadow.

| | Main | Second | Quiet |
|---|---|---|---|
| Fill | `ink` | `cloud` | none |
| Line | none | 3 px `ink`, inside | none, underlined text |
| Label | `onInk` | `ink` | `ink` |

| State | What changes |
|---|---|
| hover | overlay: main `onInk` 8 %, second `ink` 6 % |
| pressed | `scale(.96)`, overlay: main the pressed colour from C2, second `ink` 12 %; back in 180 ms with `cubic-bezier(.2,.8,.3,1)` |
| focus | ring from 1.3 |
| disabled | fill `off`, label `muted`, no line |
| done | fill `sun` with its own text colour, `Check` in front of the label |

### C5. Card and week

- **Card:** a flat tint lying on the cloud, radius 28 28 28 8, padding 18, no line, no shadow, a 28 px `ink` icon straight on the
  tint. A card you can press gets the 3 px `ink` line. Cards lie only on the cloud, never on the sky.
- **Week:** seven circles 42 px, gap 9 (desktop 52, gap 14), weekday below in small `muted`.

| Day | Look |
|---|---|
| done | `sunrise` with the small Cloudy inside, 28 px wide, without a face |
| today | `sun`, and its weekday below in 700 `ink` instead of `muted` |
| paused | `off` with `Pause` in `muted` |
| coming | the sunrise tint |

### C6. Child tile

`cloud`, 3.5 px `ink` line, radius 28 28 28 8. The picture is centred at 56 % of the tile.

| State | Look |
|---|---|
| pressed | `scale(.95)`, overlay `ink` 10 %, back in 180 ms |
| hold to choose | today's `Target` ring in `ink` |
| hint (after 2 misses) | a `sun` layer fades 0 → .6 → 0, twice, 700 ms each. Still version: the fill stays in the sunny tint |
| tried | no line, fill = tint of this sky, picture at 55 %, cannot be pressed |
| right | fill `sun`, 5 px `ink` line |
| faded (after 4 misses) | 25 % opacity, cannot be pressed |

### C7. Cloudy: he is the page

One flat white shape as wide as the screen. Its humps are the top edge of the sheet that carries the content, and his face sits in
the biggest hump. There is exactly one big Cloudy per page. In dark mode he is a night cloud (`cloud`) with a moonlit edge: the hump
line alone (the path without `V… H… Z`) as a 3 px stroke `#8FA3C6`.

```text
PHONE    viewBox="0 0 390 120", full width. Below it the sheet goes on in `cloud`; let them overlap by 2 px.
humps    M-20 86 A52 52 0 0 1 72 66 A92 92 0 0 1 236 58 A52 52 0 0 1 330 74 A50 50 0 0 1 420 96 V120 H-20 Z     fill cloud
eyes     ellipse 134,56 rx8 ry12 · ellipse 174,56 rx8 ry12                                 fill ink
mouth    M144 78 Q154 87 164 78                                                            stroke ink, 4.5, round caps

DESKTOP  viewBox="0 0 1440 260", full width
humps    M-40 196 A135 135 0 0 1 200 158 A130 130 0 0 1 430 126 A300 300 0 0 1 900 120
         A160 160 0 0 1 1180 150 A170 170 0 0 1 1480 204 V260 H-40 Z                       fill cloud
eyes     ellipse 628,92 rx15 ry23 · ellipse 700,92 rx15 ry23                               fill ink
mouth    M644 136 Q664 154 684 136                                                         stroke ink, 8, round caps

SMALL    viewBox="0 0 96 72", for badges and the week
body     M22 60 A15 15 0 0 1 14 34 A15 15 0 0 1 34 18 A16 16 0 0 1 62 16 A15 15 0 0 1 82 34 A15 15 0 0 1 74 60 Z   fill #FFFFFF
eyes     ellipse 40,38 rx3.2 ry4.8 · ellipse 56,38 rx3.2 ry4.8                             fill #17302E
mouth    M43 47 Q48 51 53 47                                                               stroke #17302E, 2.4, round caps
```

The small Cloudy is white, so he always stands on a sky colour (a round 56 px `sunrise` badge), never on white.

| Face | Eyes | Mouth | More |
|---|---|---|---|
| Calm | ovals | as drawn | – |
| Glad | phone `M124 60 Q134 45 144 60` and `M164 60 Q174 45 184 60`, stroke 6; desktop `M610 100 Q628 72 646 100` and `M682 100 Q700 72 718 100`, stroke 11 | phone `M140 76 Q154 94 168 76`; desktop `M638 132 Q664 166 690 132` | cheeks `#FFC9B8` (dark `#5A3340`): phone ellipses 112,76 and 196,76, rx9 ry6; desktop 584,128 and 744,128, rx17 ry11 |
| Resting (a paused day) | flat lines: phone `M125 58 H143` and `M165 58 H183`, stroke 5; desktop `M612 94 H644` and `M684 94 H716`, stroke 9 | as drawn | – |

**Behaviour:** his eyes look at what you press (phone up to 8 px, desktop up to 14 px, 140 ms, back after 600 ms). He comes up when a
page opens and when the child is right. On a paused day his eyes are closed.

### C8. The one standout motion: "Cloudy rises"

| Time | What moves |
|---|---|
| 0–560 ms | the whole cloud with everything on it: from `translateY(64px)` (desktop 110 px) to 0, `cubic-bezier(.16,1,.3,1)`. The sky and the title stand still |
| 420–580 ms | his eyes open: `scaleY(.12)` → 1 |

- Landing and parent home: once, when the page opens.
- Child: at rest only his eyes and smile look over the bottom edge. After the right answer he comes up 70 px (desktop 90 px) in 420 ms,
  glad, and brings C3 and C4 with him. He stays up until the next round.
- Still version: he is up with open eyes from the first paint; after a right answer the glad face, C3 and C4 are simply there.

### C9. Fun, calm, risk

- **Fun:** a character as big as the screen who peeks, looks at you and carries your day. Every skill area has its own sky.
- **Calm:** two flat colours and one shape per screen, no shadows, and the most empty space of the three.
- **Risk:** everything depends on a few big shapes; if the humps or the face are weak, the page looks empty. A strong full-screen
  colour can be too much for light-sensitive children, so the calm screen uses the light tint of the sky. Every page layout has to
  be rebuilt around the cloud.

### C10. Mock screens

**Landing** (numbers are y from the top)

| Part | Phone | Desktop |
|---|---|---|
| Ground | `sunrise`, flat, the whole screen | same |
| Bar | 0–64, on the sky: wordmark "FlexiKeys" in Commissioner 800 flared, 24 px; `Globe` and `Menu` in `ink` | 80 high: wordmark 28 px; L1, `Globe`, L2 as text |
| L3 | 72, small, `ink`, 2 lines | x 120, y 120 |
| L4 | 120, landing title, `ink` | 152, 800 wide |
| L5 | 320, text, `ink`, 3 lines | 464, 2 lines |
| Cloudy | humps from 410 (120 high), then `cloud` to the bottom | humps from 560 (260 high) |
| L9 | 534, card title size, centred on the screen | 722, centred on x 664 |
| L6, L7 | 572, full width, one under the other, gap 10 | 762, in a row, centred on x 664, gap 16 |
| L8 | 718, small, `muted`, centred | 842 |

**Parent home** (P3 is not needed here, P2 already says "today")

| Part | Phone | Desktop |
|---|---|---|
| Bar | 0–64, on the `sunrise` sky: P1 in section size, `Bell` | the menu stands on the sky, 240 wide: wordmark and five items, 52 high, in `ink`; P1 as page title at x 290, y 36 |
| Cloudy | humps from 64, then `cloud` to the bottom | the cloud fills x 260–1440, humps from y 84 (213 high) |
| P2 | 188, page title size, 2 lines | x 320, y 310, page title size |
| Cards | 262: sunrise tint, `Hand`, P4 small `muted`, P5, right P8 (3); 348: noon tint, `Gamepad2`, P6 small `muted`, P7, right P8 (9); each 76 high | y 380, side by side, each 340 wide and 120 high |
| P9, P10 | 436 small `muted`; 468 main reply, full width | under the cards |
| Week | 552: P11, circles, weekdays | x 1040, y 380 |
| Menu | fixed, 68 high, `cloud` with a 2 px `off` line on top; icon 24, label 13/16 Commissioner 700; active item: `onInk` icon on an `ink` slab 52 × 34, radius 14 14 14 4 | active item: an `ink` slab behind icon and text, both `onInk` |

**Child game**

| Part | Phone | Desktop |
|---|---|---|
| Ground | `noon` (Language), the whole screen | same |
| Header | 8–84: `ArrowLeft` and `Pause` on tiles 76 × 76 (3 px `ink` line); between them five upright ovals 12 × 18 like his eyes, gap 10: 2 finished (`ink`), 1 now (`sun`, 3 px `ink` line), 2 to come (3 px `ink` line only) | same, padding 32 |
| Prompt | 96–172: main reply 76 × 76 with `Volume2` 34 px, then C1 in `ink` | centred, y 150 |
| Tiles | 188–538: 2 × 2, each 168 × 168, gap 14, picture 96 px | one row, each 220 × 220, gap 24, y 290, picture 128 px |
| Cloudy | humps from 744. After the right answer from 674: C3 in page title size under his mouth (centred on x 120), C4 as a main reply 76 high, 144 wide, right | humps from 710, then from 620: C3 in the prompt size at y 790, C4 at x 1000, y 780, 240 wide |

## 4a. Option D — "Today, tidied"

**One idea: Cloudy in front of the morning sun.** Second version: Bekzod did not like the first one (Cloudy small, low and white on pale
blue). It is still FlexiKeys: blue sky, white Cloudy, round Fredoka titles, blue buttons. Now there is one clear hero.

- **Scene:** a real sky blue, one flat yellow sun with one or two paler rings, Cloudy in front of it, a few flat clouds partly off the
  edges. No hills, no blur, no glow. At night the sky is deep blue and the sun is a warm moon; Cloudy stays bright.
- **Cloudy:** the same character, drawn new as one shape: rounder and taller, no lines through the face, the face in the middle and
  bigger, open eyes with a light spot, closed eyes and an open smile when glad, small arms. The logo keeps the small old drawing.
- **Landing:** phone: Cloudy with his bubble first, he sits on a white sheet with the title, the lead and both buttons. Desktop: text on
  the left, a 490 px sun with Cloudy 420 px wide on the right.
- **Parent home:** a sky with the greeting and Cloudy on top; he sits on the white card of today; the week is under it.
- **Child game:** Cloudy asks, at the top between the two buttons, the prompt in his bubble next to the speaker. At the right answer he
  laughs and says C3 in the same place. Pictures right below, 2 × 2 or 4 in a row; "Next" has its own place, so nothing moves.
- **Colour:** strong blue is for pressing and for done days, sun yellow for today, the right answer and the open menu item. Flat buttons;
  pressed = smaller, darker and a thick line. **Moment:** one hop and one wave, then still.

| Pair | Light | Dark |
|---|---|---|
| `ink` on the sky (top / bottom) / on a card | 7.11 / 10.7 / 13.5 | 13.5 / 6.97 / 13.3 |
| `muted` on a card / on a row in a card | 6.51 / 5.72 | 8.89 / 6.98 |
| `blue` text on a card | 6.26 | 8.73 |
| white on the main button / pressed | 6.26 / 10.1 | 4.79 / 7.86 |
| line of what you press on the sky (top / bottom) / card | 3.31 / 4.97 / 6.26 | 6.70 / 3.47 / 6.63 |
| dark text on the sun yellow (today, done) | 9.43 | 10.5 |

Measured at 390 × 664, 390 × 844, 360 × 640, 1440 × 900 and 1366 × 768 in uz, ru and en: Cloudy's whole face is visible without
scrolling on all three screens, and so is the main button of the landing page and of the parent home.

**Two faults of the real site, found here.** (1) Nunito draws ʻ (U+02BB) 0.50 em wide, its normal ‘ 0.21 em, and Fredoka has no ʻ. D uses
two 1 KB font files with the fonts' own ‘ and ’; the texts are unchanged. (2) `--font-fredoka` also holds "Fredoka Fallback" (Arial),
which takes the Russian letters before Nunito; D names `"Fredoka"` directly. Both repairs fit the real site whatever Bekzod chooses.

- **Strengths:** families know it already; Cloudy is the first thing you see on every screen; warm and clear; on desktop the
  biggest game cards (322 px, in A, B and C 220 px).
- **Weaknesses:** blue, round and white is still a common look; white Cloudy stands out by colour, not by brightness (1.43), so he needs
  his sun; Russian titles are Nunito and look less round; pressing is less clear than in B; on a short phone (390 × 664) Cloudy's place
  on top makes the game cards 154 px, in A and C 168 px.
- **Build size: M.** New colours, a new Cloudy that must replace the old drawing everywhere, flat buttons, and new page layouts.

## 4b. Options E to H — after the team's reference pictures

The team found A to D not what they want and sent four pictures of apps they like. Each option follows one of them in style only: colours,
light, shape of the cards, kind of layout. No drawing, character, name or logo is taken over. Light mode only, no style tile.

**Shared.** One new soft Cloudy (`soft.tsx`, plain SVG: light from the top left, a shade, a warm light from below), in each option's
colours, with the faces calm, glad and listening. Small soft drawings (`Pics.tsx`) in place of the system emoji, which have black outlines
on Windows 10. The texts are part 1.5 plus eight that the site has already; nothing new to translate. No percentages and no scores.

| | Look | Phone home | Font (latin + latin-ext + cyrillic) |
|---|---|---|---|
| **E. Fresh** | lime and soft green, white sheet with a wave, pastel tiles with small graphics, yellow pill button | Cloudy in a white circle on the green card of today | Wix Madefor Display, 45 KB |
| **F. Buddy** | deep violet-blue melting into peach, white cards, orange round arrow | Cloudy sits on the card of today | SN Pro, 109 KB |
| **G. Dream** | pale sky, lavender and peach, frosted glass cards, violet button | today's card with a line of beads, 2 × 2 tiles with rings | Google Sans, 72 KB |
| **H. Blossom** | pink through white into periwinkle, titles in two greys, a ball of dots, coral button | tall tile with Cloudy beside the two tasks, a wide pink card | Manrope, 53 KB |

E, F and H also load a 1 KB file with the font's own ‘ for oʻ and gʻ. Google Sans draws ʻ well itself.

| Main colours | Page | Press | Text / small text |
|---|---|---|---|
| E | `#A5D884` to `#BFE79E`, sheet `#FFFFFF` | `#FFF08A` to `#FFE04A`, edge `#A78A0C` | `#1C2A1E` / `#4B5A4C` |
| F | `#433CA6`, `#605AC7`, `#875BD4` into `#F6F5FD` | `#5B52D6` to `#3A32AC`, round `#FF8B3D` | `#1B1842` / `#57547A` |
| G | `#B6DCFA`, `#DDD5FC`, `#FFE3CC` | `#5B39E6` to `#8458F2` | `#16132E` / `#565272` |
| H | `#F8C6DA`, `#FBF6FB`, `#C3CEFB` | `#DC2B55` to `#D43C18`, child `#5A48DC` to `#8A50E2` | `#17142A` / `#4F4B67` |

Contrast, computed from the colours above at the weakest end of each gradient (limits 4.5:1 text, 3:1 edges):

| | Text on the page | Small text, worst ground | Text on the main button | Edge of what a child presses, on white |
|---|---|---|---|---|
| E | 9.12 | 5.51 (pink tile) | 11.4 | 3.17 |
| F | 15.5; white on the sky 4.69 | 5.27 (rose) | 5.80 | 3.92 |
| G | 16.2 | 5.13 (sky) | 4.51 | 3.20 |
| H | 12.0 | 5.34 (periwinkle); grey title words 4.56 | 4.65 | 3.42 |

Measured at 390 × 664, 390 × 844, 360 × 640, 1440 × 900 and 1366 × 768 in uz and at 390 × 844 in ru: Cloudy's face and the main button
of the landing page and of the home are visible without scrolling, no text is cut, and what the child presses is at least 76 px.

| | Strengths | Weaknesses | Build size |
|---|---|---|---|
| **E** | freshest and clearest; every tile has its own colour; the yellow button cannot be missed; smallest font | most colours at once, so the busiest; the tile graphics are decoration until real data is behind them | M to L: a graphic per tile |
| **F** | warmest character, Cloudy strongest against the dark top; closest to today's round titles | the most childlike for a parent; Cloudy is twice on the home; heaviest font | M |
| **G** | calmest and most grown-up; today's minutes read at once | pale on a weak screen; the phone menu shows a word only for the open page; in the game the speaker is far from the question | M: glass needs care on slow phones |
| **H** | most its own style; the dots answer when Cloudy listens; large quiet titles | no bottom menu on the phone; white text forces a deeper red than in the picture; thin titles are less warm | M |

Not checked: real phones (the blur behind the glass cards in G may be slow on cheap ones), dark mode, and the other pages of the site.

## 5. Comparison

| | A. Quroq | B. Soft Keys | C. Big Cloud | D. Today, tidied |
|---|---|---|---|---|
| Feel | warm, sewn, Uzbek | fresh, quiet, made to be touched | bold, still, like a picture book | sunny, friendly, well known |
| Fun | something grows day by day | every press gets an answer | a huge character who looks at you | Cloudy greets, asks and laughs on every page; one hop and one wave |
| Calm | medium: many colours together | high: quiet page, one bright key | highest: two colours, one shape | medium to high: strong sky, one hero, still after a second |
| Risk | old-fashioned, or too young for teenagers | "looks like Duolingo" at first glance | depends on one drawing; strong colour | blue, round and white is a common look |
| For children with cerebral palsy | clear stitched edge | clearest edge and pressed state; holding can be seen | most empty space, strong ink line | clear line, Cloudy shows who is asking, biggest cards on desktop; pressed state weaker than in B |
| Speed cost (my estimate) | medium: two fonts, most drawings | low: two fonts, plain CSS | low: least to paint, one font, but a bigger file | low: today's fonts, flat shapes, no blur |
| Build size | L: most drawing work | M: new components, page layouts can stay | M: little drawing, but every layout changes | M: new Cloudy, flat buttons, new page layouts |

**Good mixes**

- B's keys on C's cloud page: the keys lie on Cloudy's white body, C's skies replace the mint page, B's tray goes.
- B's keys in A's colours: warmer and more Uzbek, still simple.
- A's weekly quilt (as a plain row of coloured squares) works in all three.
- Do not mix the "press me" signs (stitch, wall, ink line). C's Cloudy works only with C's page, because he is the page.
- A mix puts colours on new grounds, so I measure the contrast again in D2.

## 6. My recommendation: B, "Soft Keys"

1. It turns the name FlexiKeys into the look, so it has its own style and is not a default site.
2. The fun sits inside the therapy. The child reaches, presses and holds all day, and in B exactly that feels good. Nothing has to be
   added around it, which fits "not many stars and animations".
3. It helps the children who need it most: every key has a dark wall on all sides (at least 3:1 in light mode), the pressed state is a
   movement and not only a colour, and holding shows as a key that slowly sinks.
4. It stays calm: one bright key per screen, flat plates for reading, still again after half a second.
5. It should be cheap to load (plain CSS, one drawing of Cloudy), and the page layouts can stay.

If B's page feels too plain to Bekzod, I would take **B's keys on C's cloud page**. If he wants it warmer, **B's keys in A's colours**.

## 7. Q23: the Telegram button

| Measured | `#2AABEE` (today) | `#0088CC` |
|---|---|---|
| white label, 20 px extra bold (large text, needs 3:1) | **2.57, fails** | **3.89, passes** |
| button against A's page, light / A's card, dark | 2.28, fails / – | 3.45 / 3.70, passes |
| button against B's page, light / dark | 2.07, fails / – | 3.13 / 4.46, passes |
| button against C's cloud, light / dark | 2.57, fails / – | 3.89 / 3.09, passes |

| Direction | Recommendation | How it looks |
|---|---|---|
| A | **`#0088CC`** | a cushion with a white running stitch; pressed `#0077B3` (white label 4.89) |
| B | **`#0088CC`** | a key with wall `#005A87` (6.02 on the page); pressed: the face goes down 6 px, same colour |
| C | **`#0088CC`** | a reply without a line, only on the cloud, never on the sky (1.80, fails); pressed `#0077B3` |

The label stays white, at least 20 px and 800 weight: smaller white text on `#0088CC` would fail. `#2AABEE` passes only with a dark label
(5.97 with B's `ink`), and then it no longer looks like Telegram's button.

## 8. Questions for Bekzod

1. Which direction, or which mix?
2. Q23: is `#0088CC` fine?
3. Please check the new Uzbek texts (★ L5, L8, P4, P6) and the word "quroq" for patchwork.
4. Parents can pick one of 8 colour schemes today, and a child has "My colours". My proposal: the new look replaces the 8 schemes, dark mode
   and the calm screen stay, and "My colours" becomes a choice between the six skill colours. OK?
