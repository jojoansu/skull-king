# Skull King — Web-App

Echtzeit-Multiplayer-Implementierung des Kartenspiels **Skull King** (2021 Edition + Erweiterung + Jack Sparrow).

## Stack
- **Frontend:** React 18 + Vite + TypeScript
- **Backend:** Node.js + Express + Socket.io
- **Persistenz:** Datei-Snapshot (`server/.state/games.json`) — überlebt Reload/Neustart
- **Deployment:** Docker auf Render (kostenloser Free-Plan)

## Lokal entwickeln

### Voraussetzungen
- Node.js 20+

### Server starten
```bash
cd server
npm install
npm run dev      # läuft auf :3001
```

### Client starten (separates Terminal)
```bash
cd client
npm install
npm run dev      # läuft auf :3000, proxy → :3001
```

→ Öffne http://localhost:3000

## Deployment (Render, kostenlos)

Server + Client laufen als **ein** Docker-Service (der Node-Server liefert den
gebauten Client mit aus). Render-Free braucht keine Kreditkarte.

### Schritt für Schritt

1. **Code auf GitHub pushen** (einmalig):
   ```bash
   cd skull-king
   git init && git add -A && git commit -m "Skull King"
   # Repo auf github.com anlegen, dann:
   git remote add origin https://github.com/<user>/skull-king.git
   git push -u origin main
   ```
2. **Render verbinden:** [dashboard.render.com](https://dashboard.render.com) →
   *New +* → *Blueprint* → das Repo auswählen. Render liest `render.yaml` und
   legt den Free-Web-Service automatisch an.
3. **Deploy abwarten** → die App ist unter `https://skull-king-xxxx.onrender.com`
   erreichbar (Link teilen, fertig).

Updates später: einfach `git push` — Render baut automatisch neu (`autoDeploy`).

### Wichtig zum Free-Plan
- Der Service **schläft nach 15 Min Inaktivität** ein; der erste Aufruf danach
  dauert ~50 s (Cold Start). Danach wieder normal schnell.
- Der Datei-Snapshot überlebt Reloads und sanfte Neustarts, **nicht** aber einen
  Cold-Start/Redeploy (Free-Container startet frisch). Für dauerhafte Persistenz
  über Cold-Starts hinweg → später Upstash Redis (kostenlos) anbinden.

### Lokal als Production testen
```bash
cd client && npm run build      # → server/public
cd ../server && npm run build && npm start   # :3001
```

## Spielregeln (Implementiert)

| Karte | Regel |
|---|---|
| Zahlen 1–14 (4 Farben) | Schwarz > Gelb/Lila/Blau; höchste Zahl der angespielten Farbe |
| Escape (×5) | Verliert immer |
| Tigress | Spieler wählt: Flucht oder Piratin |
| Pirat (×5) | Schlägt alle Farben; Skull King schlägt Piraten |
| Meerjungfrau (×2) | Schlägt Skull King (+40 Bonus) |
| Skull King | Schlägt alle Piraten |
| Jack Sparrow ★ | Gespielt zuerst: erste Sonderkarte danach gewinnt. Gespielt danach: schlägt alles (außer Weißen Wal) |
| Kraken | Stich annulliert, keine Punkte |
| Weißer Wal | Schlägt Skull King; verliert gegen Piraten (+40 Bonus) |

### Punkte

| Situation | Punkte |
|---|---|
| Gebot erfüllt (Gebot = 0) | +10 × Rundennummer |
| Gebot erfüllt (Gebot > 0) | +20 × Gebot |
| Gebot verfehlt (Gebot = 0, Stiche genommen) | −10 × Rundennummer |
| Gebot verfehlt | −10 × |Differenz| |
| 14er im gewonnenen Stich (nur bei erfülltem Gebot) | +10 je 14 |
| Pirat im gewonnenen Stich (nur bei erfülltem Gebot) | +30 je Pirat |
| Meerjungfrau fängt Skull King (immer) | +40 |
| Pirat fängt Weißen Wal (immer) | +40 |

## Projektstruktur

```
skull-king/
├── client/          # React + Vite
│   └── src/
│       ├── components/
│       ├── types/
│       ├── socket.ts
│       └── App.tsx
├── server/          # Node.js + Socket.io
│   └── src/
│       ├── game/    # Spiellogik
│       └── index.ts
├── docker-compose.yml
└── nginx.conf
```
