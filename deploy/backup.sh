#!/usr/bin/env bash
# Dumps the database into data/backups/ on this VM, checks the dump is readable and keeps a few: the dumps share
# a fixed-size filesystem with the database, so their number is capped.
# Run nightly from cron and by deploy.sh before every migration. See docs/DEPLOYMENT.md.
#
#   backup.sh [label]
set -euo pipefail
cd "$(dirname "$0")"


db="$(docker ps -q \
  --filter label=com.docker.compose.project=trace \
  --filter label=com.docker.compose.service=db)"
[ -n "$db" ] || {
  echo "backup: the database is not running" >&2
  exit 1
}

[ -d data/backups ] || {
  echo "backup: $PWD/data is not mounted" >&2
  exit 1
}
label="${1:-manual}"
name="data/backups/trace-$(date -u +%Y%m%dT%H%M%SZ)-$label.dump"
umask 077
trap 'rm -f "$name.partial"' EXIT

# Keeps the newest $1 dumps of this label. Their names start with the time, so the newest sort last.
keep_newest() {
  find data/backups -name "trace-*-$label.dump" | sort -r | tail -n +$(($1 + 1)) | xargs -r rm --
}

case "$label" in
  nightly) keep=7 ;;
  *) keep=3 ;;
esac
# Before dumping too, so a full disk can still make room for the new one.
keep_newest $((keep - 1))

# Terrain is left out: it is large and can be loaded again (the "Terrain data" workflow; a mission also asks for its own).
# Without the lease rows the server asks again for every active mission after a restore.
docker exec "$db" pg_dump -U trace -Fc --exclude-schema=terrain_load \
  --exclude-table-data='terrain.*' --exclude-table-data='public.terrain_tiles' \
  --exclude-table-data='public.terrain_osm_chunks' --exclude-table-data='public.terrain_leases' trace >"$name.partial"
docker exec -i "$db" pg_restore --list <"$name.partial" >/dev/null
mv "$name.partial" "$name"

echo "backup: wrote $name"
