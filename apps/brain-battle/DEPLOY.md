# Running Brain Battle v2 on the Tashkent server (tonight, ~20 minutes)

> **Replaced on flexikeys.org:** use `deploy/battle.sh up` (HTTPS at `https://battle.flexikeys.org`, no port 8080;
> see `deploy/README.md`, "Brain Battle (temporary)"). Keep this file only for the laptop + hotspot backup at the end.

It runs **next to** FlexiKeys on `flexikeys-web-1`. Nothing of the website is stopped or changed.
Replace `<USER>` with the user you log in with (often `ubuntu` or `root`) and `<IP>` with the server's public IP.

## 1. Open port 8080 (ServerPlus panel)
Security group **flexikeys-web** → add an ingress rule: **TCP 8080**, source `0.0.0.0/0`.
Why: right now only 22, 80 and 443 are open, so phones could not reach port 8080.

## 2. Copy the project to the server (on your laptop)
Unzip `brain-battle.zip`, then from the folder that contains `brain-battle/`:
```bash
scp -r brain-battle <USER>@<IP>:~/
```

## 3. Build it (on the server)
```bash
ssh <USER>@<IP>
sudo apt update && sudo apt install -y g++ make tmux
cd ~/brain-battle && make
sudo ufw status          # if it says "active", also run:  sudo ufw allow 8080/tcp
```
The build takes about 40 seconds. No warnings is normal. The `data/` folder (word list) must sit next to `battle`.

## 4. Start it so it keeps running after you log out
```bash
tmux new -s battle
./battle 8080
```
Then press **Ctrl+B**, let go, press **D**. You are back in the normal shell; the game keeps running.

## 5. Test tonight with Azim (this matters most)
- Laptop: `http://<IP>:8080/host.html` → Create game.
- Two phones **on mobile data** (not campus Wi-Fi) → `http://<IP>:8080` → build a Cloudy → join → play 2–3 rounds.
- Then try one phone on the university Wi-Fi tomorrow morning, before class. Some campus networks block unusual ports;
  if 8080 is blocked there, tell classmates to use mobile data.

## 6. Tomorrow in class
1. Before you start talking, open `http://<IP>:8080/host.html`, today's 6 games are already picked (about 10 minutes), press **Create game**. Keep the tab. Turn the music on (the button top right) once the projector sound works.
2. Put the real IP on the "Take out your phones" slide (it says `[SERVER IP]`).
3. On the demo slide, switch to the host tab; Start when most people have joined.

## 7. After class
```bash
ssh <USER>@<IP>
tmux attach -t battle     # then Ctrl+C to stop it
ls ~/brain-battle/results # the CSV of the match
```
Remove the 8080 rule from the security group.

## Backup if the server can't be reached
Run it on a laptop and share a phone hotspot: everyone joins the hotspot and opens `http://<laptop-IP>:8080`.
- Linux / macOS / WSL: same `make` and `./battle 8080`.
- Windows with MinGW: `g++ -std=c++17 -O2 src/main.cpp src/game.cpp src/questions.cpp -o battle.exe -lws2_32`
  (allow it through the Windows firewall when asked).
