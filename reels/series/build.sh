#!/usr/bin/env bash
# Build series reels:  bash build.sh [reel-name ...]   (default: all). STILLS=1,2 for check frames only.
set -euo pipefail
cd "$(dirname "$0")"; ENG=../../.claude/skills/motivation-stickman-reels/engine
python3 - "$@" <<'PY'
import json, os, shutil, sys
sys.path.insert(0, '.'); from reels import REELS
want = sys.argv[1:]
for name, hero, vil, mag, vcol, props, cover, reward in REELS:
    if want and name not in want: continue
    os.makedirs(name, exist_ok=True)
    shutil.copytree('template/web', f'{name}/web', dirs_exist_ok=True); shutil.copy('template/audio.py', f'{name}/audio.py')
    cfg = dict(hero=hero, villain=vil, magic=mag, villainCol=vcol, props=props, cover=cover, reward=reward)
    open(f'{name}/web/config.js', 'w').write('window.CFG = ' + json.dumps(cfg) + ';\nconst CFG = window.CFG;\n')
PY
for d in ${@:-$(python3 -c "import sys;sys.path.insert(0,'.');from reels import REELS;print(' '.join(r[0] for r in REELS))")}; do
  if [ -n "${STILLS:-}" ]; then STILLS=$STILLS bash $ENG/make.sh $d >/dev/null; continue; fi
  bash $ENG/make.sh $d >/dev/null
  ffmpeg -v error -y -i $d/$d.mp4 -c:v copy -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k -ar 48000 $d/n.mp4 && mv $d/n.mp4 $d/$d.mp4 && rm -f $d/.silent.mp4
  echo "built $d"
done
