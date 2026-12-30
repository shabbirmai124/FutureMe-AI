#!/usr/bin/env bash
# Isolated, synthetic test only. Never deploys or uses payment/model credentials.
set -euo pipefail
cd "$(dirname "$0")/.."
export DOMAIN=planner.example
export STRIPE_SECRET_KEY='' STRIPE_WEBHOOK_SECRET='' OPENAI_API_KEY='' OPENAI_MODEL=''
image="futureme-ci-smoke:${GITHUB_RUN_ID:-local}"
container=""
cleanup() {
  if [[ -n "$container" ]]; then
    docker rm -f "$container" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT
docker compose config --quiet
docker build --tag "$image" .
container=$(docker run -d --network none --read-only --cap-drop ALL \
  --security-opt no-new-privileges --tmpfs /data:rw,nosuid,nodev,noexec,uid=1000,gid=1000,mode=0700 \
  -e FUTUREME_ORIGIN=https://planner.example "$image")
for _ in $(seq 1 30); do
  if docker exec "$container" node -e 'const http=require("node:http");const r=http.get("http://127.0.0.1:8765/healthz",{headers:{host:"planner.example"}},res=>{let data="";res.on("data",c=>data+=c);res.on("end",()=>{try{process.exit(res.statusCode===200 && JSON.parse(data).ok===true?0:1)}catch{process.exit(1)}})});r.setTimeout(2000,()=>r.destroy());r.on("error",()=>process.exit(1))'; then
    echo 'Container readiness passed with read-only root and isolated network.'
    exit 0
  fi
  sleep 1
done
docker logs "$container" >&2
exit 1
