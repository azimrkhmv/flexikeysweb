# B173: the new look

Branch `redesign`, not `main`: nothing here is live. Plan: `docs/agents/task-file.md`, Part 1.

| File | What |
|---|---|
| `D1-directions.md` | the three directions A, B and C, today's look tidied (D), the comparison and the designer's pick (STOP 1) |
| `d1/` | pictures of the three directions and of D |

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

The dark bar on top chooses the direction, the screen, light or dark, the language, phone or desktop, and plays the motion again.
"Phone" shows a 390 × 844 phone, "desktop" fills the window; the desktop layout needs a window at least 1200 px wide (zoom the
browser out with `Ctrl` and `-` if yours is smaller). The choice stays in the address, so an address can be sent or saved:

| | Style tile | Landing page | Parent home | Child game |
|---|---|---|---|---|
| A. Quroq | [tile](http://localhost:3000/dev/directions?d=a&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=a&s=landing) | [parent](http://localhost:3000/dev/directions?d=a&s=parent) | [child](http://localhost:3000/dev/directions?d=a&s=child) |
| B. Soft Keys | [tile](http://localhost:3000/dev/directions?d=b&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=b&s=landing) | [parent](http://localhost:3000/dev/directions?d=b&s=parent) | [child](http://localhost:3000/dev/directions?d=b&s=child) |
| C. Big Cloud | [tile](http://localhost:3000/dev/directions?d=c&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=c&s=landing) | [parent](http://localhost:3000/dev/directions?d=c&s=parent) | [child](http://localhost:3000/dev/directions?d=c&s=child) |
| D. Today, tidied | [tile](http://localhost:3000/dev/directions?d=d&s=tile&w=desktop) | [landing](http://localhost:3000/dev/directions?d=d&s=landing) | [parent](http://localhost:3000/dev/directions?d=d&s=parent) | [child](http://localhost:3000/dev/directions?d=d&s=child) |

Things to try:

- Landing in B: press any key on the tray. Parent home: press the main button and watch the week.
- Child game: press a wrong picture, then the apple, then "Next".
- The long name Muhammadali: add `&name=long` to the address of the parent home.

The mocks are drawings with a little movement: the menus lead nowhere and nothing is saved or spoken. The page is in development
only, like `/dev/design`, and is deleted after the choice.
