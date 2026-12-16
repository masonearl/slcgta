#!/bin/sh
# USDA NAIP natural color, cropped on the server in geographic coordinates.
# The expanded district includes both the campus and Liberty Park.
# Future runs will fetch the latest USDA mosaic, which can change over time.
set -eu
base='https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer'
bbox='-111.91551014778385,40.73824265811364,-111.82453499,40.793569281953204'
temp=$(mktemp)
trap 'rm -f "$temp"' EXIT
curl -fLsS "$base/exportImage?bbox=$bbox&bboxSR=4326&imageSR=4326&size=4096,3277&adjustAspectRatio=false&format=jpg&compressionQuality=83&bandIds=0,1,2&interpolation=RSP_BilinearInterpolation&f=image" -o "$temp"
file "$temp" | grep 'JPEG.*4096x3277'
cwebp -quiet -q 80 "$temp" -o public/ortho.webp
