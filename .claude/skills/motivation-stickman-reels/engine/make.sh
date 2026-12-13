#!/usr/bin/env bash
# Build a reel folder into <folder>/<folder name>.mp4
#   bash make.sh <reel-folder>             full build (sound + video + mux)
#   STILLS=1.5,4.2 bash make.sh <folder>   only render check stills into <folder>/stills
#   AUDIO_ONLY=1 bash make.sh <folder>     rebuild the sound and re-mux the last video
set -euo pipefail
ENGINE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REEL="$(cd "${1:?usage: make.sh <reel-folder>}" && pwd)"; NAME="$(basename "$REEL")"
cd "$REEL"
if [ -n "${STILLS:-}" ]; then rm -rf stills; node "$ENGINE/render.js" stills "$STILLS"; echo "stills in $REEL/stills"; exit 0; fi
python3 audio.py
if [ -z "${AUDIO_ONLY:-}" ] || [ ! -f .silent.mp4 ]; then node "$ENGINE/render.js" video .silent.mp4; fi
ffmpeg -v error -y -i .silent.mp4 -i audio/mix.wav -c:v copy -c:a aac -b:a 192k -shortest "$NAME.mp4"
echo "built $REEL/$NAME.mp4"
