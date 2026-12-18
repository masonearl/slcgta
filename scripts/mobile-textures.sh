#!/bin/sh
# Generate the initial terrain mip levels offline so mobile browsers never
# need to decode the desktop sheets or allocate a second canvas to scale them.
set -eu
cd "$(dirname "$0")/../public"
mkdir -p mobile
resize() {
  ffmpeg -nostdin -loglevel error -y -i "$1" -frames:v 1 -vf "scale=$2:-1:flags=area" "$3"
}
# Preserve the numeric RGB signed distances; no lossy compression on streets.
resize geo/streets.png 2048 mobile/streets.png
for asset in sky.webp ortho.webp geo/shadows.webp geo/ranges.webp geo/valley.jpg; do
  case "$asset" in
    sky.webp) size=1536 ;;
    ortho.webp) size=2048 ;;
    *) size=1024 ;;
  esac
  case "$asset" in
    *.webp) cwebp -quiet -resize "$size" 0 -q 86 "$asset" -o "mobile/${asset##*/}" ;;
    *) resize "$asset" "$size" "mobile/${asset##*/}" ;;
  esac
done
