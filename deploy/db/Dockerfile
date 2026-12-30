# PostgreSQL with PostGIS. The postgis/postgis image of docker-compose.yml is built for x86 only, and Oracle's free VM
# is ARM, so this one adds the same versions from the PostgreSQL package repository.
FROM postgres:17-bookworm
RUN apt-get update \
    && apt-get install -y --no-install-recommends postgresql-17-postgis-3 postgresql-17-postgis-3-scripts \
    && rm -rf /var/lib/apt/lists/*
