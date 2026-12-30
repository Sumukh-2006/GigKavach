<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/banner-dark.svg">
  <img src="docs/assets/banner-light.svg" width="100%" alt="GigKavach: Bad weather shouldn’t cost a day’s pay.">
</picture>

<br><br>

<img src="https://img.shields.io/badge/React_19-0b7ea4?style=flat-square&logo=react&logoColor=white" alt="React 19">
<img src="https://img.shields.io/badge/FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI">
<img src="https://img.shields.io/badge/XGBoost-ff6b35?style=flat-square" alt="XGBoost">
<img src="https://img.shields.io/badge/WhatsApp_bot-128C7E?style=flat-square&logo=whatsapp&logoColor=white" alt="WhatsApp bot">
<img src="https://img.shields.io/badge/Leaflet-199900?style=flat-square&logo=leaflet&logoColor=white" alt="Leaflet">

</div>

## Watch it in under a minute

https://github.com/user-attachments/assets/10e169a8-54ff-413e-a64b-da05dfd79e44

## What it does

When heavy rain, extreme heat or gridlock hits, delivery workers lose income and have no simple way to claim it back. GigKavach watches conditions area by area and starts a payout **automatically**. The worker never fills in a claim form.

<table>
  <tr>
    <td width="33%" valign="top"><h3>1. Detect</h3>A Disruption Composite Index (DCI) rates how bad conditions are in each pin code.</td>
    <td width="33%" valign="top"><h3>2. Check</h3>Models look for fake locations, device farms and groups claiming together.</td>
    <td width="33%" valign="top"><h3>3. Pay</h3>A model works out a fair amount from recent earnings, then sends it over UPI.</td>
  </tr>
</table>

## Inside the app

<table>
  <tr>
    <td width="50%"><img src="docs/assets/screen-1.png" alt="Map of affected areas"><br><b>Live map</b> of affected areas</td>
    <td width="50%"><img src="docs/assets/screen-2.png" alt="Fraud operations screen"><br><b>Fraud checks</b> with reasons</td>
  </tr>
  <tr>
    <td><img src="docs/assets/screen-3.png" alt="Analytics screen"><br><b>Analytics</b> on premiums and payouts</td>
    <td><img src="docs/assets/screen-4.png" alt="Payouts screen"><br><b>Payouts</b> from trigger to transfer</td>
  </tr>
</table>

<sub>Shown with the app's built-in sample data.</sub>

## How it works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/flow-dark.svg">
  <img src="docs/assets/flow-light.svg" width="100%" alt="Weather and news feed a score engine, then ML models, then WhatsApp and UPI">
</picture>

If a live feed fails, the score engine falls back to backup data, news signals and the last known reading.

## Run it locally

```bash
git clone https://github.com/Sumukh-2006/GigKavach.git
cd GigKavach
cp .env.example .env     # then replace every "change-me"
docker compose up -d --wait   # starts MySQL and Redis
```

Version 2 is being rebuilt, so only the databases start this way for now. The backend and website will join them as they are finished. For step-by-step setup and endpoints, see the [technical guide](docs/GUIDE.md) and [API reference](docs/API_REFERENCE.md).

## Who built it

A hackathon project by **Team Quadcore**.

| | |
|---|---|
| [**Sumukh Shandilya**](https://github.com/Sumukh-2006) | Backend and disruption score engine |
| **Varshit** | WhatsApp and API integration |
| **Vijeth** | Frontend and dashboard design |
| **V Saatwik** | ML models and fraud detection |
