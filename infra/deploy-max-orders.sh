set -euo pipefail
umask 022
web=/opt/verytasty/apps/web
api=/opt/verytasty/apps/api
exec 8>/opt/verytasty/web-release.lock
flock -n 8
release=$(mktemp -d /opt/verytasty/max-release.XXXXXX)
tar xzf /tmp/max-release.tgz -C "$release"
mkdir "$release/previous-api"
cp -a "$api/apps/orders" "$release/previous-api/orders"
build="$release/build"
mkdir "$build"
cd "$web"
find . -mindepth 1 -maxdepth 1 ! -name '.next' ! -name 'node_modules' -exec cp -a -t "$build" -- {} +
cp -al node_modules "$build/node_modules"
cp -a "$release/apps/web/." "$build/"
swap=/var/tmp/verytasty-max-build.swap
test ! -e "$swap"
fallocate -l 1G "$swap"
chmod 600 "$swap"
mkswap "$swap"
swapon "$swap"
cd "$build"
export NEXT_PUBLIC_API_URL=/api NEXT_TELEMETRY_DISABLED=1 NODE_OPTIONS=--max-old-space-size=384
npm run build
mkdir -p .next/standalone/.next
cp -a .next/static .next/standalone/.next/
cp -a public .next/standalone/
install -m 640 -o root -g verytasty /tmp/verytasty-max.env /etc/verytasty/max.env
install -d -m 755 /usr/local/share/verytasty
install -m 644 /tmp/verytasty-max-ca.pem /usr/local/share/verytasty/max-ca.pem
sed -i 's|^MAX_CA_FILE=.*|MAX_CA_FILE=/usr/local/share/verytasty/max-ca.pem|' /etc/verytasty/max.env
mkdir -p /etc/systemd/system/verytasty-api.service.d
printf '[Service]\nEnvironmentFile=/etc/verytasty/max.env\n' > /etc/systemd/system/verytasty-api.service.d/max.conf
install -m 644 "$release/infra/systemd/verytasty-max-orders.service" /etc/systemd/system/
install -m 644 "$release/infra/systemd/verytasty-max-orders.timer" /etc/systemd/system/
cd "$api"
set -a
source /etc/verytasty/api.env
source /etc/verytasty/postgresql.env
source /etc/verytasty/max.env
set +a
export DJANGO_SETTINGS_MODULE=api.settings.regcloud_database
cp -a "$release/apps/api/apps/." "$api/apps/"
/opt/verytasty/.venv/bin/python manage.py check
/opt/verytasty/.venv/bin/python manage.py migrate notifications --noinput
systemctl daemon-reload
systemctl restart verytasty-api
systemctl enable --now verytasty-max-orders.timer
systemctl start verytasty-max-orders.service
mv "$web/.next/standalone" "$release/previous-standalone"
mv "$build/.next/standalone" "$web/.next/standalone"
if systemctl restart verytasty-web &&
   curl -fsS --retry 8 --retry-connrefused --retry-delay 1 http://127.0.0.1:3000/checkout -o "$release/checkout.html"; then
    cp -a "$release/apps/web/." "$web/"
    echo MAX_ORDERS_PUBLISHED
else
    mv "$web/.next/standalone" "$release/failed-standalone"
    mv "$release/previous-standalone" "$web/.next/standalone"
    systemctl restart verytasty-web
    exit 1
fi
swapoff "$swap"
rm "$swap"
rm /tmp/verytasty-max.env
systemctl is-active verytasty-api verytasty-web verytasty-max-orders.timer
