<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <img src="docs/assets/banner-light.svg" width="100%" alt="GigKavach: Bad weather shouldn’t cost a day’s pay.">
</picture>

<br><br>

<img src="https://img.shields.io/badge/React_19-0b7ea4?style=flat-square&logo=react&logoColor=white" alt="React 19">
<img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
<img src="https://img.shields.io/badge/XGBoost-ff6b35?style=flat-square" alt="XGBoost">
<img src="https://img.shields.io/badge/MySQL_8.4-00618a?style=flat-square&logo=mysql&logoColor=white" alt="MySQL 8.4">
<img src="https://img.shields.io/badge/Redis_8-c6302b?style=flat-square&logo=redis&logoColor=white" alt="Redis 8">
<img src="https://img.shields.io/badge/Docker-1d63ed?style=flat-square&logo=docker&logoColor=white" alt="Docker">
<img src="https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet">

<br>

**[Open the live site](https://gigkavach-live.vercel.app)**

</div>

## Watch it in 76 seconds

<a href="docs/assets/gigkavach.mp4"><img src="docs/assets/video.jpg" width="100%" alt="Play the video: the idea, then recordings of the real app"></a>

The recordings are of the real app. The storm that pays 13 riders plays at normal speed.

## What it does

When heavy rain, extreme heat, bad air or a curfew hits, delivery workers lose income and have no simple way to claim it back. GigKavach watches conditions area by area and starts a payout **automatically**. The worker never fills in a claim form.

<table>
  <tr>
    <td width="33%" valign="top"><h3>1. Detect</h3>A Disruption Composite Index (DCI) rates how bad conditions are in each pin code.</td>
    <td width="33%" valign="top"><h3>2. Check</h3>Rules and a model look for false locations, many accounts on one phone or UPI ID, and groups claiming together. If in doubt, a person decides.</td>
    <td width="33%" valign="top"><h3>3. Pay</h3>A model works out a fair amount from recent earnings, then sends it over UPI.</td>
  </tr>
</table>

## Try it now

Open [gigkavach-live.vercel.app](https://gigkavach-live.vercel.app). The website is always on. The server behind it runs only during demos, to save student credit:

- **Server on:** choose **Look around as a visitor**. No password needed.
- **Server off:** choose **Watch the recorded run**. You can still start a storm and see it pay.

## The story page

The home page tells one rainy afternoon as you scroll: rain becomes words, then a score, then a rider's day, then a payment. It is about 13 KB of code with no 3D library, and it has plain versions for people who prefer less motion or whose browser has no WebGL.

The dashboard shows a 3D city with one building for each registered worker, coloured by the area's score. Rings spread, rain falls and dots move only when the server reports a check, a disruption or a payout. The 3D library loads on this page only, and browsers without WebGL get a list of areas instead.

On Analytics and the dashboard, money in and out is one chart to read by day or week, zoom, switch between area and bars, or open in full. On Payouts, every square is one real payout, and opening it shows its receipt and each status change. Every list opens as a board, with a table one click away. The menu folds into a small dock, counts what is waiting for a person, and previews a page before you open it. With a mouse, the cursor shows what it can do: inspect, explore, view or drag. It is never used on touch screens or with reduced motion, and the command palette can switch it off.

<img src="docs/assets/preview-website.png" width="100%" alt="Eight moments from the story page, from a stormy night to a clear morning">

## Inside the app

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screen-1.png" alt="Map of covered areas with scores"><br><b>Live map</b> scored every five minutes from real weather, air quality, news and government alerts</td>
    <td width="50%"><img src="docs/assets/screen-2.png" alt="Claims waiting for review"><br><b>Fraud checks</b> with plain reasons</td>
  </tr>
  <tr>
    <td><img src="docs/assets/screen-3.png" alt="Demo console after a storm"><br><b>Demo console</b>: start a storm and watch it pay</td>
    <td><img src="docs/assets/screen-4.png" alt="Chat simulator showing a payout message"><br><b>Chat simulator</b> in five languages, in place of WhatsApp</td>
  </tr>
</table>

<sub>Workers and payments shown are made-up demo data.</sub>

## Run it

You need [Docker](https://www.docker.com/products/docker-desktop/) and about 4 GB of free memory.

```bash
git clone https://github.com/Sumukh-2006/GigKavach.git
cd GigKavach
sh scripts/setup.sh        # Windows: powershell -ExecutionPolicy Bypass -File scripts/setup.ps1
```

Open [localhost:8080](http://localhost:8080) and log in as `admin@gigkavach.local`. The script makes a random password and saves it as `ADMIN_PASSWORD` in `.env`.

**Try this first:** Chat simulator → New worker → Sign up in one click → Skip the wait. Then Demo console → Start. In about ten seconds the worker is paid, and the same amount shows in the chat and on the dashboard.

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/flow-dark.svg">
  <img src="docs/assets/flow-light.svg" width="100%" alt="Weather and news feed a score engine, then ML models, then chat and UPI">
</picture>

It keeps working when parts of it fail. With Redis off it uses MySQL. With MySQL off, pages come from a standby copy. If a worker process dies, another finishes its payouts, and nobody is paid twice. [The failure tests](docs/test-results/failure-test.txt) break each part on purpose to prove it, and a test of the whole system passes all 27 checks, including a full power cut.

| Measured on a MacBook, 30 Dec 2026 | Result | Target |
|---|---|---|
| Area scores from cache, 95th percentile | 18 ms | 50 ms |
| Dashboard with 20 users, 95th percentile | 47 ms | 300 ms |
| Chat reply delivered, 95th percentile | 206 ms | 1,000 ms |
| Bot reply, 40 people typing without pause, median | 1.6 s | Telegram allows 30 messages a second |
| Story page on a processor slowed 4 times | 60 frames a second | 40 |
| Payouts a minute, mock gateway, 1 / 2 / 4 workers | 14,061 / 24,406 / 34,230 | 500 |

**What is pretend:** payments use a mock bank, the chat is a simulator (Telegram is optional), and the models are trained on made-up data, so their scores don't show real-world accuracy. Delivery platforms share no public data, so live scores use four of the five signals.

## Read more

- [Architecture](docs/ARCHITECTURE.md): the parts, the payout rules and what happens when each part fails
- [Viva notes](docs/VIVA.md): each DBMS and distributed systems idea, where it is in the code, and how to show it
- [API reference](docs/API.md) · [Hosting it](docs/HOSTING.md) · [Test results](docs/test-results/)

### Tests

```bash
scripts/test-backend.sh                  # 374 tests on real MySQL and Redis
cd frontend && npm ci && npm test        # website tests
npm run e2e                              # 43 full journeys in Chrome; the project must be running. They start a demo storm
../scripts/test-buttons.sh               # presses every button that changes data and checks the database, on a separate copy
../scripts/test-system.sh                # everything together, then every part switched off while it works, on a separate copy (20 minutes)
python3 ../scripts/check-live.py         # is live data arriving, and is every score right? Only reads
python3 scripts/failure-test.py          # breaks things on purpose
scripts/load-test.sh                     # measures speed, then resets the demo data
scripts/stress-bot.sh                    # 60 people at once, on a stand-in for Telegram
cd frontend && npm run stress            # smoothness, memory and a crowd of 300
```

The browser journeys also pass on the public site. [Hosting it](docs/HOSTING.md) has the steps and the cost.

## Who built it

Started as a hackathon project by **Team Quadcore**.

| | |
|---|---|
| [**Sumukh Shandilya**](https://github.com/Sumukh-2006) | Backend and disruption score engine |
| **Varshit** | WhatsApp and API integration |
| **Vijeth** | Frontend and dashboard design |
| **V Saatwik** | ML models and fraud detection |
