#!/usr/bin/env bash
# Writes a mask of where trees were lost since ESA WorldCover 2021 (1 = lost), on a 30 m grid over Israel, for
# `terrain:import-raster --forest-loss`. Needs GDAL (gdalwarp, gdal_calc.py). See docs/DEPLOYMENT.md.
#
#   forest-loss.sh <out.tif>
#
# Two sources, each catching what the other misses (#1292, both CC BY 4.0):
#   - Hansen/UMD Global Forest Change: the year a tree cover pixel was lost, to 2025
#   - Impact Observatory 10 m annual land cover: trees in 2021 that are no longer trees in 2023 (the August 2021 fire)
set -euo pipefail
out="$1"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# Hansen's 10° files are named after their north edge, so Israel needs two: south of 30° is in 30N.
hansen=https://storage.googleapis.com/earthenginepartners-hansen/GFC-2025-v1.13/Hansen_GFC-2025-v1.13_lossyear
io=https://io-10m-annual-lulc.s3.us-west-2.amazonaws.com
# West, south, east, north of ISRAEL_BBOX, on the grid of Hansen (1/4000 degree), which is the land cover tiles' own.
warp=(gdalwarp -q -t_srs EPSG:4326 -te 34.2 29.4 35.95 33.4 -tr 0.00025 0.00025 -r near -co COMPRESS=DEFLATE)

"${warp[@]}" "/vsicurl/${hansen}_30N_030E.tif" "/vsicurl/${hansen}_40N_030E.tif" "$work/loss.tif"
for year in 2021 2023; do
  "${warp[@]}" "/vsicurl/$io/36R_$year.tif" "/vsicurl/$io/36S_$year.tif" "$work/io$year.tif"
done

# Hansen's years count from 2000; Impact Observatory: 0 no data, 2 trees, 10 cloud.
gdal_calc.py --quiet --type=Byte --NoDataValue=none --co=COMPRESS=DEFLATE \
  -A "$work/io2021.tif" -B "$work/io2023.tif" -C "$work/loss.tif" --outfile="$out" \
  --calc='logical_or((A==2)&(B!=2)&(B!=0)&(B!=10), C>=21)'
