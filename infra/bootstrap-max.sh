set -euo pipefail
ref=${1:?GitHub commit SHA is required}
base=https://raw.githubusercontent.com/Merzoit/VeryTasty/$ref/infra
umask 077
curl -fL --retry 3 "$base/max-release.tgz" -o /tmp/max-release.tgz
curl -fL --retry 3 "$base/max-ca.pem" -o /tmp/verytasty-max-ca.pem
curl -fL --retry 3 "$base/deploy-max-orders.sh" -o /tmp/deploy-max-orders.sh
if test -s /etc/verytasty/max.env; then
    install -m 600 /etc/verytasty/max.env /tmp/verytasty-max.env
else
    curl -fL --retry 3 "$base/configure-max.py" -o /tmp/configure-max.py
    python3 /tmp/configure-max.py
fi
bash /tmp/deploy-max-orders.sh
