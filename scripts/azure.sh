#!/bin/sh
# Runs GigKavach on one small Azure server. It costs student credit only while it is on.
#   azure.sh price | create | deploy | start | stop | status | backup | delete
# Settings (or edit here): AZ_REGION, AZ_SIZE, AZ_NAME (part of the web address), WEBSITE (the Vercel address)
set -eu
cd "$(dirname "$0")/.."
GROUP=gigkavach; VM=gigkavach
REGION=${AZ_REGION:-centralindia}; SIZE=${AZ_SIZE:-Standard_B2als_v2}; NAME=${AZ_NAME:-gigkavach-demo}
HOST="$NAME.$REGION.cloudapp.azure.com"; SSH="ssh -o StrictHostKeyChecking=accept-new azureuser@$HOST"
sure() { printf '%s Type yes to continue: ' "$1"; read -r a; [ "$a" = yes ] || exit 1; }
state() { az vm get-instance-view -g $GROUP -n $VM --query "instanceView.statuses[1].displayStatus" -o tsv; }
case "${1:-}" in
  price)
    curl -sG https://prices.azure.com/api/retail/prices --data-urlencode "\$filter=armRegionName eq '$REGION' and armSkuName eq '$SIZE' and priceType eq 'Consumption'" |
      python3 -c "import json,sys; [print(i['productName'], i['skuName'], '$%.4f an hour' % i['retailPrice']) for i in json.load(sys.stdin)['Items'] if 'Windows' not in i['productName'] and 'Spot' not in i['skuName'] and 'Low' not in i['skuName']]" ;;
  create)
    sure "This creates a $SIZE server in $REGION, charged while it is on (see: azure.sh price)."
    me=$(curl -s https://api.ipify.org)
    printf '#cloud-config\npackage_update: true\npackages: [docker.io, docker-compose-v2, docker-buildx, rsync]\nruncmd:\n  - usermod -aG docker azureuser\n' > /tmp/gigkavach-init.yml
    az group create -n $GROUP -l "$REGION" -o none
    az vm create -g $GROUP -n $VM --image Ubuntu2404 --size "$SIZE" --admin-username azureuser --generate-ssh-keys --public-ip-address-dns-name "$NAME" \
      --public-ip-sku Standard --os-disk-size-gb 32 --nsg-rule NONE --custom-data /tmp/gigkavach-init.yml -o none
    az network nsg rule create -g $GROUP --nsg-name ${VM}NSG -n web --priority 100 --destination-port-ranges 80 443 --access Allow --protocol Tcp -o none
    az network nsg rule create -g $GROUP --nsg-name ${VM}NSG -n ssh-me --priority 110 --destination-port-ranges 22 --source-address-prefixes "$me" --access Allow --protocol Tcp -o none
    # Safety net: it switches itself off at 11:30 PM Indian time if someone forgets.
    az vm auto-shutdown -g $GROUP -n $VM --time 1800 -o none
    echo "Created $HOST. Next: azure.sh deploy" ;;
  deploy)
    [ -n "${WEBSITE:-}" ] || { echo "Set WEBSITE first, for example WEBSITE=https://gigkavach.vercel.app"; exit 1; }
    sure "This copies the project to $HOST and makes it public."
    $SSH 'cloud-init status --wait >/dev/null; mkdir -p gigkavach'
    rsync -az --delete --exclude .git --exclude '.env' --exclude backups --exclude node_modules --exclude dist -e "ssh -o StrictHostKeyChecking=accept-new" ./ "azureuser@$HOST:gigkavach/"
    $SSH "cd gigkavach && sh scripts/setup.sh --env-only && for kv in APP_ENV=public WEB_BIND=0.0.0.0 WEB_PORT=80 SITE_ADDRESS=$HOST PUBLIC_WEB_URL=$WEBSITE ALLOWED_ORIGINS=$WEBSITE,https://$HOST COMPOSE_FILE=docker-compose.yml:docker-compose.public.yml; do k=\${kv%%=*}; grep -v \"^\$k=\" .env > .env.new; echo \"\$kv\" >> .env.new; cat .env.new > .env; rm .env.new; done && sh scripts/setup.sh"
    curl -s --retry 10 --retry-all-errors "https://$HOST/api/v1/health"; echo ;;
  start) az vm start -g $GROUP -n $VM -o none; curl -s --retry 40 --retry-delay 5 --retry-all-errors "https://$HOST/api/v1/health"; echo; echo "On. Remember: azure.sh stop" ;;
  stop) az vm deallocate -g $GROUP -n $VM -o none; state ;;
  status) state ;;
  backup) mkdir -p backups/server; rsync -az "azureuser@$HOST:gigkavach/backups/" backups/server/; ls -1t backups/server | head -3 ;;
  delete) sure "This permanently deletes the server and all data on it."; az group delete -n $GROUP --yes ;;
  *) sed -n '2,5p' "$0" ;;
esac
