# AGENTS.md

<!-- handoff:learnings:begin -->
## Session Learnings (auto-updated by handoff)

### Implicit Rules
- Stack: Node + Playwright Chromium (preinstalled, require('playwright')), ffmpeg, python3 numpy; three.js r170 from npm
- Build any reel: bash .claude/skills/motivation-stickman-reels/engine/make.sh <reel-folder> (STILLS=t1,t2 for check frames, AUDIO_ONLY=1 remix)
- Page contract: window.TOTAL_FRAMES, window.renderFrame(f), window.grab(q); 30 fps
- Work on branch ccr-b117d9a1-t5exii; Stop hook requires committing untracked files
- Scratch files in /tmp/claude-0/s/067728110650/scratchpad; ElevenLabs flow WAEwBm6thzOW7FVybQTB

### Key Decisions
- Decision: canvas 2D / three.js page per reel, every frame pure function of time, Playwright Chromium -> ffmpeg pipe — Reason: deterministic, parallel-safe, no state bugs
- Decision: stair depth vector V=(-58,-34) up-left — Reason: makes lit riser faces visible like reference
- Decision: hero progress stops only at k+.5 treads — Reason: both feet planted, no hovering foot
- Decision: props 2.5-3.5 treads ahead of hero stop — Reason: avoids overlap with body/label, within kick/punch reach
- Decision: bell reel uses three.js r170 module copied into web/, hard cut per spoken phrase, slow push-in per shot, face CanvasTexture swapped per expression — Reason: matches reference editing rhythm (1.3-1.7 s shots) and face-driven acting
- Decision: captions 2-3 lowercase words + second line colored caps keyword — Reason: matches 100-year-town reference style
- Decision: ElevenLabs voice Ahmed (EORrkcIguKMW2xkXhAre), eleven_v4, 1 take; word timings taken from generation result — Reason: user asked ElevenLabs; avoids paid transcription
- Decision: all music/SFX synthesized in numpy audio.py, music ducked under voice — Reason: no asset licensing, full control of cue timing

<!-- handoff:learnings:end -->
