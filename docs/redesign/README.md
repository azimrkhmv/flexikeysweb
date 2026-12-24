# B173: the new look

Branch `redesign`, not `main`: nothing here is live. Plan: `docs/agents/task-file.md`, Part 1.

| File | What |
|---|---|
| `D1-directions.md` | the three directions A, B and C, today's look tidied (D), the four options after the team's pictures (E to H, part 4b), the comparison and the designer's pick (STOP 1) |
| `d1/` | pictures of every option; `…-all.jpg` (E to H) shows its three phone screens together |

## How to look at the new design

In Windows PowerShell, one line at a time:

```powershell
cd C:\Users\user\Desktop\FlexiKeys\flexikeysweb
git switch redesign
cd apps\web
npm install
npm run dev
```

Wait for "Ready", then open **http://localhost:3000/dev/directions** in the browser. No server, no Docker and no sign-in are
needed. The first opening takes up to a minute. To stop: press `Ctrl+C` in PowerShell.

The dark bar on top chooses the option, the screen ("all screens" = the three phone screens next to each other), light or dark (A to D),
the language, phone or desktop, turns the motion off, and plays it again. The page opens with all screens of F.
"Phone" shows a 390 × 844 phone, "desktop" fills the window; the desktop layout needs a window at least 1200 px wide (zoom the
browser out with `Ctrl` and `-` if yours is smaller). The choice stays in the address, so an address can be sent or saved:

| | Overview | Landing page | Parent home | Child game |
|---|---|---|---|---|
| A. Quroq | [tile](http://localhost:3000/dev/directions?d=a&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=a&s=landing) | [parent](http://localhost:3000/dev/directions?d=a&s=parent) | [child](http://localhost:3000/dev/directions?d=a&s=child) |
| B. Soft Keys | [tile](http://localhost:3000/dev/directions?d=b&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=b&s=landing) | [parent](http://localhost:3000/dev/directions?d=b&s=parent) | [child](http://localhost:3000/dev/directions?d=b&s=child) |
| C. Big Cloud | [tile](http://localhost:3000/dev/directions?d=c&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=c&s=landing) | [parent](http://localhost:3000/dev/directions?d=c&s=parent) | [child](http://localhost:3000/dev/directions?d=c&s=child) |
| D. Today, tidied | [tile](http://localhost:3000/dev/directions?d=d&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=d&s=landing) | [parent](http://localhost:3000/dev/directions?d=d&s=parent) | [child](http://localhost:3000/dev/directions?d=d&s=child) |
| E. Fresh | [all screens](http://localhost:3000/dev/directions?d=e&s=all) | [landing](http://localhost:3000/dev/directions?d=e&s=landing) | [parent](http://localhost:3000/dev/directions?d=e&s=parent) | [child](http://localhost:3000/dev/directions?d=e&s=child) |
| F. Buddy | [all screens](http://localhost:3000/dev/directions?d=f&s=all) | [landing](http://localhost:3000/dev/directions?d=f&s=landing) | [parent](http://localhost:3000/dev/directions?d=f&s=parent) | [child](http://localhost:3000/dev/directions?d=f&s=child) |
| G. Dream | [all screens](http://localhost:3000/dev/directions?d=g&s=all) | [landing](http://localhost:3000/dev/directions?d=g&s=landing) | [parent](http://localhost:3000/dev/directions?d=g&s=parent) | [child](http://localhost:3000/dev/directions?d=g&s=child) |
| H. Blossom | [all screens](http://localhost:3000/dev/directions?d=h&s=all) | [landing](http://localhost:3000/dev/directions?d=h&s=landing) | [parent](http://localhost:3000/dev/directions?d=h&s=parent) | [child](http://localhost:3000/dev/directions?d=h&s=child) |

Things to try:

- Landing in B: press any key on the tray. Parent home: press the main button and watch the week.
- Child game: press a wrong picture, then the apple, then "Next".
- The long name Muhammadali: add `&name=long` to the address of the parent home.

The mocks are drawings with a little movement: the menus lead nowhere and nothing is saved or spoken. The page is in development
only, like `/dev/design`, and is deleted after the choice.
