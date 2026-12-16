#!/bin/sh
# USDA NAIP natural color, cropped on the server in geographic coordinates.
# Spatial queries on 2026-12-16 returned 2024-07-07 captures for all 4 tiles.
# Future runs will fetch the latest USDA mosaic, which can change over time.
set -eu
base='https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer'
bbox='-111.91551014778385,40.7474637620869,-111.86092435221614,40.793569281953204'
temp=$(mktemp)
trap 'rm -f "$temp"' EXIT
curl -fLsS "$base/exportImage?bbox=$bbox&bboxSR=4326&imageSR=4326&size=4096,4096&adjustAspectRatio=false&format=jpg&compressionQuality=83&bandIds=0,1,2&interpolation=RSP_BilinearInterpolation&f=image" -o "$temp"
file "$temp" | grep 'JPEG.*4096x4096'
cwebp -quiet -q 80 "$temp" -o public/ortho.webp
