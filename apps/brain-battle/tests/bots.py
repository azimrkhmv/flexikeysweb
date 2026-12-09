"""Smart bots that play every Brain Battle game through the real web API.

Run the server first (./battle 8090), then:  python3 tests/bots.py 8090
Each bot plays well (solves mazes, pipes, puzzles, Cloudle...) so we can check that every
board the C++ server makes can really be solved, and that scoring works end to end.
"""
import collections, json, random, re, sys, threading, time, urllib.parse, urllib.request

PORT = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else 8090
B = f"http://127.0.0.1:{PORT}"
WORDS = set(open("data/words.txt").read().split())
FIVE = sorted(w for w in WORDS if len(w) == 5)
ANSWERS = [line.split("|")[0] for line in open("data/cloudle_campus.txt").read().splitlines() if "|" in line]
PREFIX = {w[:i] for w in WORDS for i in range(1, len(w) + 1)}


def post(path, data):
    req = urllib.request.Request(B + path, data=urllib.parse.urlencode(data).encode())
    try:
        return json.loads(urllib.request.urlopen(req).read())
    except urllib.error.HTTPError as e:
        return json.loads(e.read())


def get(path, data):
    try:
        return json.loads(urllib.request.urlopen(B + path + "?" + urllib.parse.urlencode(data)).read())
    except urllib.error.HTTPError as e:
        return json.loads(e.read())


class Bot:
    def __init__(self, pin, name):
        self.pin = pin
        j = post("/api/join", {"pin": pin, "name": name, "av": "c%d-h%d-f1" % (random.randint(0, 9), random.randint(0, 8))})
        self.id, self.token = j["id"], j["token"]
        self.log = []

    def act(self, a, v=""):
        return post("/api/act", {"pin": self.pin, "id": self.id, "token": self.token, "a": a, "v": v})

    def play(self, game, budget):
        s = self.act("start")
        self.t0 = time.time()  # about when the round began
        assert "error" not in s, (game, s)
        if game in ("pairs", "slide", "pipes", "sat"):  # an empty move must be refused, not crash the server
            assert "error" in self.act({"pairs": "flip", "slide": "move", "pipes": "rot", "sat": "ans"}[game], ""), game
        getattr(self, "play_" + game)(s, budget)

    # ---- memory
    def play_order(self, s, budget):
        for _ in range(budget):
            want = s["seq"][::-1] if s["reverse"] else s["seq"]
            r = self.act("answer", ",".join(map(str, want)))
            assert r.get("ok"), r
            s = r["next"]

    def play_pairs(self, s, budget):
        n, seen = s["n"], {}
        done = set()
        for _ in range(budget):
            by_face = collections.defaultdict(list)
            for i, f in seen.items():
                if i not in done:
                    by_face[f].append(i)
            pair = next((v for v in by_face.values() if len(v) == 2), None)
            if pair:
                a, b = pair
                self.act("flip", a)
                r = self.act("flip", b)
                assert r.get("match"), r
                done |= {a, b}
            else:
                unknown = [i for i in range(n) if i not in seen and i not in done]
                a = unknown[0]
                r1 = self.act("flip", a); seen[a] = r1["face"]
                known = [i for i, f in seen.items() if f == r1["face"] and i != a and i not in done]
                b = known[0] if known else unknown[1]
                r = self.act("flip", b); seen[b] = r["face"]
                if r.get("match"):
                    done |= {a, b}
            if "r" in dir() and r.get("newBoard"):
                n, seen, done = r["newBoard"]["n"], {}, set()

    # ---- reasoning
    def play_slide(self, s, budget):
        for _ in range(budget):
            start = tuple(s["board"])
            goal = (1, 2, 3, 4, 5, 6, 7, 8, 0)
            prev = {start: None}
            q = collections.deque([start])
            while q:
                b = q.popleft()
                if b == goal:
                    break
                g = b.index(0)
                for c in (g - 3, g + 3, g - 1 if g % 3 else -1, g + 1 if g % 3 < 2 else -1):
                    if 0 <= c < 9:
                        nb = list(b); nb[g], nb[c] = nb[c], nb[g]; nb = tuple(nb)
                        if nb not in prev:
                            prev[nb] = (b, c); q.append(nb)
            moves, b = [], goal
            while prev[b]:
                b, c = prev[b]; moves.append(c)
            for c in reversed(moves):
                s = self.act("move", c)
            assert s["solvedNow"], s

    def play_pipes(self, s, budget):
        rot = lambda m, t: ((m << t) | (m >> (4 - t))) & 15 if t else m
        for _ in range(budget):
            n, masks = s["n"], s["masks"]
            step = {0: -n, 1: 1, 2: n, 3: -1}
            best = None

            def dfs(cell, entry, used, plan):
                nonlocal best
                if best: return
                for t in range(4):
                    m = rot(masks[cell], t)
                    if not m & (1 << entry): continue
                    if cell == s["dst"] * n + n - 1 and m & 2:
                        best = plan + [(cell, t)]; return
                    for d in range(4):
                        if d == entry or not m & (1 << d): continue
                        r, c = cell // n, cell % n
                        if (d == 0 and r == 0) or (d == 2 and r == n - 1) or (d == 3 and c == 0) or (d == 1 and c == n - 1): continue
                        nb = cell + step[d]
                        if nb in used: continue
                        dfs(nb, (d + 2) % 4, used | {nb}, plan + [(cell, t)])
                        if best: return

            start = s["src"] * n
            dfs(start, 3, {start}, [])
            assert best, "pipes board has no solution"
            for cell, t in best:
                for _ in range(t):
                    r = self.act("rot", cell)
                    if r.get("solvedNow"):
                        break
            assert r.get("solvedNow"), r
            s = r["next"]

    # ---- flexibility
    def play_ebb(self, s, budget):
        for i, t in enumerate(s["trials"][:budget]):
            want = t["m"] if t["c"] == "y" else t["p"]
            r = self.act("ans", f"{i},{want}")
            assert r["ok"], r

    def play_maze(self, s, budget):
        m = s["maze"]
        for _ in range(budget):
            n, op = m["n"], m["open"]
            prev = {0: None}; q = collections.deque([0])
            while q:
                c = q.popleft()
                for d, ch, dd in ((1, "U", -n), (2, "R", 1), (4, "D", n), (8, "L", -1)):
                    if op[c] & d and c + dd not in prev:
                        prev[c + dd] = (c, ch); q.append(c + dd)
            path, c = "", n * n - 1
            while prev[c]:
                c, ch = prev[c]; path = ch + path
            r = self.act("done", path)
            assert r.get("solvedNow"), r
            m = r["maze"]

    # ---- speed
    def play_stars(self, s, budget):
        golds = [sp for sp in s["spawns"] if sp["k"] == "g"]
        late = golds[-1]  # a cheat: tap the last star now, with a made-up time
        assert self.act("tap", f"{late['id']},{late['t'] + 200}").get("error") == "bad_time"
        for sp in s["spawns"][:budget]:
            if sp["k"] == "g":
                time.sleep(max(0, self.t0 + (sp["t"] + 200) / 1000 - time.time()))  # wait until it shows
                r = self.act("tap", f"{sp['id']},{sp['t'] + 200}")
                assert r.get("good"), r

    def play_flock(self, s, budget):
        for i, t in enumerate(s["trials"][:budget]):
            r = self.act("ans", f"{i},{t['c']}")
            assert r["ok"], r

    # ---- language
    def play_cloudle(self, s, budget):
        assert s["clue"] and s["category"], s
        if s["len"] <= 8:
            assert self.act("guess", "z" * s["len"]).get("invalid")   # not a word
        assert self.act("guess", "a" * (s["len"] + 1)).get("invalid")  # wrong length
        fresh = lambda st: [w for w in ANSWERS if len(w) == st["len"]]
        cands = fresh(s)
        for _ in range(budget * 6):
            g = cands[-1]
            r = self.act("guess", g)
            assert "colours" in r, r
            if r.get("finished"):
                cands = fresh(r["next"])
                continue
            col = r["colours"]
            def fits(w):
                return score(g, w) == col
            cands = [w for w in cands if fits(w)]

    def play_grid(self, s, budget):
        n, L = s["n"], s["letters"]
        found = {}
        def dfs(c, cur, path):
            if cur not in PREFIX: return
            if len(cur) >= 3 and cur in WORDS and cur not in found: found[cur] = list(path)
            if len(cur) >= 8: return
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    r, k = c // n + dr, c % n + dc
                    if (dr or dc) and 0 <= r < n and 0 <= k < n and r * n + k not in path:
                        dfs(r * n + k, cur + L[r * n + k], path + [r * n + k])
        for c in range(n * n):
            dfs(c, L[c], [c])
        assert len(found) == s["total"], (len(found), s["total"])
        for w, p in list(found.items())[:budget]:
            r = self.act("word", ",".join(map(str, p)))
            assert r["ok"], (w, r)
        assert not self.act("word", ",".join(map(str, p)))["ok"]  # same word twice

    # ---- math
    def play_calc(self, s, budget):
        for _ in range(budget):
            q = s["q"].replace("×", "*").replace("÷", "//").replace("−", "-").replace("²", "**2")
            m = re.match(r"(\d+)% of (\d+)", q)
            if m:
                ans = int(m[1]) * int(m[2]) // 100
            elif "x =" in q:
                a, b, c = map(int, re.findall(r"\d+", q)[:3])
                ans = (c - b) // a
            else:
                ans = eval(q)
            r = self.act("ans", str(ans))
            assert r["ok"], (s, ans, r)
            s = r["next"]

    def play_sat(self, s, budget):
        for _ in range(budget):
            r = self.act("ans", random.randint(0, 3))
            assert "correct" in r and len(set(r["next"]["options"])) == 4, r
            self.log.append(s["q"])
            s = r["next"]


def score(g, t):
    n = len(t)
    c, left = ["x"] * n, collections.Counter()
    for i in range(n):
        if g[i] == t[i]: c[i] = "g"
        else: left[t[i]] += 1
    for i in range(n):
        if c[i] != "g" and left[g[i]] > 0:
            c[i] = "y"; left[g[i]] -= 1
    return "".join(c)


def check_auth():
    """Sign up and log in (src/auth.cpp): good and bad inputs."""
    email = "bot%d@test.local" % random.randint(0, 10**9)
    assert post("/api/register", {"email": email, "password": "secret1"}).get("ok")
    assert post("/api/register", {"email": email, "password": "secret1"}).get("error") == "email_taken"
    assert post("/api/register", {"email": "no-at-sign", "password": "secret1"}).get("error") == "bad_email"
    assert post("/api/register", {"email": "a" + email, "password": "123"}).get("error") == "short_password"
    assert post("/api/login", {"email": email, "password": "secret1"}).get("email") == email
    assert post("/api/login", {"email": email, "password": "wrong!!"}).get("error") == "wrong_login"
    assert post("/api/login", {"email": "a" + email, "password": "secret1"}).get("error") == "wrong_login"
    print("auth     ok")


if __name__ == "__main__":
    check_auth()
    games =[g["id"] for g in get("/api/games", {})]
    r = post("/api/host/create", {"games": ",".join(games)})
    pin, key = r["pin"], r["key"]
    bots = [Bot(pin, f"Bot{i}") for i in range(6)]
    post("/api/host/start", {"pin": pin, "key": key})
    for rnd, g in enumerate(games):
        post("/api/host/skip", {"pin": pin, "key": key})  # skip the rules card
        errors = []
        def run(b, budget):
            try:
                b.play(g, budget)
            except Exception as e:
                errors.append(repr(e)[:300])
        ts = [threading.Thread(target=run, args=(b, 1 + i)) for i, b in enumerate(bots)]
        [t.start() for t in ts]; [t.join() for t in ts]
        post("/api/host/skip", {"pin": pin, "key": key})  # end the round
        h = get("/api/host/state", {"pin": pin, "key": key})
        pts = [p["round"] for p in h["players"]]
        print(f"{g:8} level {h['game']['level']:2}  round points {pts}  rating {h['classRating']}  {'ERRORS: ' + str(errors) if errors else 'ok'}")
        post("/api/host/next", {"pin": pin, "key": key})
    h = get("/api/host/state", {"pin": pin, "key": key})
    print("final:", h["phase"], [(l["rank"], l["name"], l["score"]) for l in h["leaders"]])
    print("Math Sprint sample:", bots[5].log[:6])
