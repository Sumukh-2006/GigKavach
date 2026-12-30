# Hosting it

The website lives on Vercel and is always on. The rest runs on one Azure server that is switched on only for demos. While the server is off, the website offers a recorded run.

**Not done yet:** nothing here has been deployed. The scripts are ready, but have not been run against Azure.

## Cost

`scripts/azure.sh price` prints today's price. On 30 Dec 2026 a `Standard_B2als_v2` server in Central India was $0.0246 an hour. Azure also charges a small monthly amount for the disk and address, even while the server is off. `azure.sh delete` ends all charges.

## First time

1. `az login`
2. `scripts/azure.sh create`. It asks before creating anything, opens only the web ports, and lets SSH in only from your address.
3. In `frontend/`, make the Vercel project with these build settings:
   - `VITE_API_URL` = `https://gigkavach-demo.centralindia.cloudapp.azure.com`
   - `VITE_VISITOR_PASSWORD` = the server's `DEMO_PASSWORD`. Visitors are meant to know this one; it can't change anything.
4. `WEBSITE=https://<your site>.vercel.app scripts/azure.sh deploy`

If the student account doesn't allow that region or size, set `AZ_REGION` or `AZ_SIZE` before step 2.

## Demo day

```bash
scripts/azure.sh start     # a few minutes before
scripts/azure.sh stop      # straight after
```

If someone forgets, the server switches itself off at 11:30 PM Indian time. On the public server the demo data is reset every day.

## If Azure doesn't work

Run it on any laptop with `sh scripts/setup.sh`. The website's recorded run also works with no server at all. To make a new recording: `cd frontend && npm run record`.
