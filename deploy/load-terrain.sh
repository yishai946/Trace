#!/usr/bin/env bash
# Loads a build of the whole country's terrain into the running database. The "Terrain data" workflow copies this file
# to the VM and pipes the build (a pg_dump of the schema terrain_load) into it. See docs/DEPLOYMENT.md.
#
#   load-terrain.sh < terrain.dump
set -euo pipefail
cd "$(dirname "$0")"
export DOCKER_CONFIG="$PWD/.docker"

# The data filesystem also holds the backups and Postgres's log: a load that leaves less than this is not started.
NEEDED_FREE_MB=${NEEDED_FREE_MB:-6000}

die() {
  echo "load-terrain: $*" >&2
  exit 1
}

dc() {
  docker compose -f compose.running.yml --env-file .env --env-file release.env "$@"
}

# Not while a deploy runs: it could restart the database in the middle.
exec 9>.deploy.lock
flock -w 900 9 || die "a deploy is still running"

free_mb="$(df -Pm data | awk 'NR == 2 { print $4 }')"
[ "$free_mb" -ge "$NEEDED_FREE_MB" ] || die "only ${free_mb}MB free on the data filesystem, ${NEEDED_FREE_MB}MB needed"

staging() {
  dc exec -T db psql -q -U trace -d trace -v ON_ERROR_STOP=1 -c 'drop schema if exists terrain_load cascade' </dev/null
}

bash backup.sh pre-terrain </dev/null
staging
trap staging EXIT
dc exec -T db pg_restore -U trace -d trace --no-owner --no-privileges --exit-on-error
dc run --rm --no-deps -T api node --import tsx src/scripts/terrain/load.ts terrain_load </dev/null
echo "load-terrain: done, $(df -Pm data | awk 'NR == 2 { print $4 }')MB free"
