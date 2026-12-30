#!/usr/bin/env bash
# Deploys one release on this VM. See docs/DEPLOYMENT.md.
#
#   deploy.sh <api-image> <web-image> <db-image>   deploy a release; a registry token may be piped in on stdin
#   deploy.sh --rollback                           return to the previous release
#
# A failed pull, backup or migration stops with the running release untouched. A release that starts but fails its
# checks is replaced by the running one. Migrations are never reversed.
#
# The compose file of each release is kept with it (compose.running.yml, compose.previous.yml), so going back does not
# depend on the file that has just arrived.
#
# Settings arrive from CI as .env.next and belong to the deploy that brought them: they replace .env for this deploy
# and are put back if it fails.
set -euo pipefail
cd "$(dirname "$0")"
# Its own registry credentials: another app's deploy script logs in and out as the same user.
export DOCKER_CONFIG="$PWD/.docker"

DEADLINE_SECONDS=180
release_file=release.env
compose_file=docker-compose.prod.yml

die() {
  echo "deploy: $*" >&2
  exit 1
}

log() {
  echo "==> $*"
}

dc() {
  docker compose -f "$compose_file" --env-file .env --env-file "$release_file" "$@"
}

install_settings() {
  if [ -f .env.next ]; then
    if [ -f .env ]; then
      cp -p .env .env.running
    fi
    mv .env.next .env
    trap restore_settings EXIT
  fi
  [ -f .env ] || die "$PWD/.env is missing, see docs/DEPLOYMENT.md"
}

restore_settings() {
  if [ -f .env.running ]; then
    mv .env.running .env
  fi
}

login_and_pull() {
  local token="" status=0
  # Set only by the CI check, which deploys images it has just built.
  if [ "${SKIP_PULL:-}" = 1 ]; then
    return
  fi
  if [ ! -t 0 ]; then
    IFS= read -r token || true
  fi
  if [ -z "$token" ]; then
    dc pull --quiet
    return
  fi
  printf '%s' "$token" | docker login ghcr.io -u deploy --password-stdin >/dev/null
  dc pull --quiet || status=$?
  docker logout ghcr.io >/dev/null
  return "$status"
}

# Through this stack's own web server. The workflow then checks the shared proxy, DNS and certificate from outside.
endpoints_respond() {
  local path
  for path in /api/health /; do
    dc exec -T web wget -q -T 5 -O /dev/null "http://127.0.0.1$path" </dev/null || return 1
  done
}

verify_release() {
  SECONDS=0
  until endpoints_respond; do
    if [ "$SECONDS" -ge "$DEADLINE_SECONDS" ]; then
      echo "deploy: the stack did not become ready" >&2
      return 1
    fi
    sleep 3
  done
}

start_release() {
  dc up -d --wait --wait-timeout "$DEADLINE_SECONDS" --remove-orphans && verify_release
}

# Keeps the current and previous releases, so --rollback never needs the registry.
prune_images() {
  local keep image
  keep="$(cut -d= -f2- release.env release.env.previous 2>/dev/null || true)"
  for image in $(docker image ls --filter 'reference=ghcr.io/*/trace-*' --format '{{.Repository}}:{{.Tag}}'); do
    if ! grep -qxF "$image" <<<"$keep"; then
      docker image rm "$image" >/dev/null 2>&1 || true
    fi
  done
  docker image prune -f >/dev/null
}

record_release() {
  echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $1 $(tr '\n' ' ' <release.env)" >>releases.log
}

deploy() {
  [ $# -eq 3 ] || die "usage: deploy.sh <api-image> <web-image> <db-image> | --rollback"
  printf 'API_IMAGE=%s\nWEB_IMAGE=%s\nDB_IMAGE=%s\n' "$1" "$2" "$3" >release.env.next
  release_file=release.env.next
  install_settings

  [ -d data/postgres ] || die "$PWD/data is not mounted, see docs/DEPLOYMENT.md"
  docker network inspect edge >/dev/null 2>&1 || die "the edge network is missing: deploy the shared proxy first"

  log "Pulling images"
  login_and_pull

  # Before anything touches the database: a new image or setting recreates its container.
  if [ -f release.env ]; then
    log "Backing up the database"
    # It may be down, for example after a reboot. --no-recreate: nothing about it changes before the dump.
    dc up -d --no-recreate --wait --wait-timeout "$DEADLINE_SECONDS" db
    bash backup.sh pre-deploy
  fi

  log "Starting the database"
  dc up -d --wait --wait-timeout "$DEADLINE_SECONDS" db

  log "Running migrations"
  dc run --rm --no-deps -T api node --import tsx src/scripts/migrate.ts </dev/null

  log "Starting $1"
  if ! start_release; then
    dc logs --tail=50 api web >&2 || true
    if [ ! -f release.env ]; then
      die "the first release failed its checks; there is nothing to roll back to"
    fi
    log "The release failed its checks, returning to the running release"
    restore_settings
    release_file=release.env
    compose_file=compose.running.yml
    start_release || die "the rollback failed its checks too, it needs manual attention"
    die "the release failed and was rolled back; any migrations it ran remain applied"
  fi

  trap - EXIT
  rm -f .env.running
  # Deploying the same images again must not use up --rollback.
  if [ -f release.env ] && ! { cmp -s release.env release.env.next && cmp -s compose.running.yml "$compose_file"; }; then
    cp release.env release.env.previous
    cp compose.running.yml compose.previous.yml
  fi
  cp "$compose_file" compose.running.yml
  mv release.env.next release.env
  release_file=release.env
  record_release deploy
  prune_images
  log "Deployed"
}

rollback() {
  [ -f release.env.previous ] || die "there is no previous release to roll back to"
  [ -f .env ] || die "$PWD/.env is missing, see docs/DEPLOYMENT.md"
  log "Rolling back to the previous release, keeping the current schema"
  release_file=release.env.previous
  compose_file=compose.previous.yml
  if ! start_release; then
    release_file=release.env
    compose_file=compose.running.yml
    start_release || die "neither release passes its checks, it needs manual attention"
    die "the previous release failed its checks, the current one is running again"
  fi
  mv release.env release.env.next
  mv release.env.previous release.env
  mv release.env.next release.env.previous
  mv compose.running.yml compose.next.yml
  mv compose.previous.yml compose.running.yml
  mv compose.next.yml compose.previous.yml
  release_file=release.env
  record_release rollback
  log "Rolled back"
}

exec 9>.deploy.lock
# Waits out another deploy, or a terrain load (load-terrain.sh).
flock -w 1800 9 || die "another deploy or a terrain load is still running"

if [ "${1:-}" = --rollback ]; then
  rollback
else
  deploy "$@"
fi
