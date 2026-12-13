---
name: motivation-stickman-reels
description: Makes 10 second vertical motivation reels with stick figures on a dark stage staircase. A white hero figure labelled with a virtue (DISCIPLINE, CONSISTENCY, FOCUS) climbs the stairs while a dull villain labelled with a vice (DISTRACTION, EXCUSES, FEAR) walks backwards ahead of it and conjures temptations with glowing magic. The hero smashes each one with a kick, punch or uppercut (white star burst, shake, flying debris), knocks the villain off the stairs and reaches a lit landing under god rays. Synthesised sound, rendered in code to 1080x1920 MP4. Use when the user runs /motivation-stickman-reels or asks for a motivation, self-improvement or "virtue vs vice" stickman reel, a "discipline doesn't negotiate" style video, or a stick figure climbing stairs while fighting distractions.
---

# Motivation stickman reels

```
 dark curtain ░░░░░░░░░░░░░░░░░░░░░   god rays at the top
               VICE  ◯  ✦ magic        villain walks backwards up ahead,
                    /|\   ↘            conjures a temptation
        VIRTUE ◯   [prop]  ▟▟          hero climbs, smashes it  ✸
              /|\    ▟▟▟▟              camera locked on the hero,
             ▟▟▟▟▟▟▟▟  brick wall      stairs slide down-left
```

Two finished reels ship as templates:
- `templates/consistency`: CONSISTENCY vs EXCUSES (rain cloud with lightning and an uppercut, a "TOMORROW" brick wall and a kick, a shoulder charge, a summit flag). **Start from this one.** It has the cleanest structure (`strike()` helper, `groundAt()`).
- `templates/discipline`: DISCIPLINE vs DISTRACTION (glowing phone and a kick, a "NEXT EPISODE" TV and a punch, a catch and an overhead throw so the villain tumbles down the stairs).

## Build
Needs Node with Playwright (Chromium), ffmpeg, Python 3 with numpy.
```bash
SKILL_DIR="<base directory of this skill>"
cp -r "$SKILL_DIR/templates/consistency" reels/<topic>
STILLS=1.2,2.55,4.55,6.5,9.5 bash "$SKILL_DIR/engine/make.sh" reels/<topic>   # check frames in reels/<topic>/stills
bash "$SKILL_DIR/engine/make.sh" reels/<topic>                                  # writes reels/<topic>/<topic>.mp4
```
`AUDIO_ONLY=1` rebuilds just the sound and re-muxes. A full render is about 25 s for 300 frames.

## Steps
1. **Topic.** Pick a virtue (hero) and a vice (villain), one or two words each, in caps. Pick **two temptations** that are visual metaphors for the vice: a thing that appears and gets smashed. Then pick **one finisher** for the villain. The beat sheet is 10 s at 30 fps:

   | time | beat |
   |---|---|
   | 0-2.4 | climb; the villain casts temptation 1 (cast at 0.7, it appears at about 1.45) |
   | 2.55 | hit 1 (kick, punch or uppercut) |
   | 3.1-4.4 | climb; the villain casts temptation 2 (cast 3.1, it appears about 3.85) |
   | 4.55 | hit 2 |
   | 6.0-7.0 | the villain attacks in person; the finisher sends it off screen |
   | 7-10 | climb to the lit landing, a reward under god rays, stand still, fade |

   Tell the user the topic and the four beats in a few lines before building, unless they already gave them.
2. **Copy** the template and edit `web/scene.js` (the anatomy is below). Change the labels, the villain colours, the cast colours and the props. Keep the stage, stairs, rig, camera and effects as they are: they are the look.
3. **Stills** at every busy moment. Check for overlaps: a prop on top of the hero or its label, an impact flash covering a label, a prop out of reach of the strike. Fix them, then build.
4. **Sound.** Edit the cue block in `audio.py` (between `# --- the two casts` and `mix = np.stack`) so each cue sits on its beat.
5. **Build** and look at a contact sheet of the final video (`ffmpeg -i x.mp4 -vf "fps=2,scale=216:-1,tile=10x2" sheet.png`) before handing it over.

## scene.js anatomy
- **Stage (don't restyle):** `curtain` (navy folds, parallax), `DUST`, `drawStairs` (bright riser faces, dim treads, a lit nosing, a dark brick side wall), and the vignette and grain in `renderFrame`. The stair geometry is `R = 74` run, `RISE = 56`, landing at tread `NT = 17`, and depth `V = (-58, -34)`, which recedes up-left so the risers show. Characters walk at mid depth (`ZF`).
- **Hero progress `S_KEYS`:** `[time, tread]` keyframes. **Stop only at `k + .5`** (4.5, 7.5, 10.5, 16.5): that is where both feet are planted. Walking speed is about 2.5 treads/s. `walkPose` derives the gait (feet on tread centres, a 2-bone IK) from progress.
- **Timing constants:** `CAST1/OBJ1/HIT1`, `CAST2/OBJ2/HIT2`, `LEAP`, `BARGE` (consistency) or `KICK/PUNCH/LEAP/THROW0/RELEASE` (discipline). `OBJ` is the tread a prop stands on.
- **Poses:** `POSE` / `POSE2` are angle sets (`torso`, thighs `t0/t1`, knees `k0/k1`, arms `a0/a1`, elbows `e0/e1`, `drop` = hip lowered, negative means a hop). Angles are measured from straight down and positive means toward the facing direction; index 0 is the near limb (white) and 1 is the far limb (grey). Ready-made: `ready, kickUp, kickOut, punchUp, punchOut, grab, throwOver, stand, cast, flail, crouch, upper, bargeLoad, barge, block`.
- **Moves:** `strike(p, t, s, [fadeIn0, fadeIn1, fadeOut0, fadeOut1], [wind0, wind1, hit0, hitT, rec0, rec1], [from, windup, strike, recover], forwardShift)` blends a 4-pose move over the walk. The impact time is `hitT`.
- **Villain:** `distractionState(t)` walks backwards about 5.6 treads ahead (`walkPose(..., -1, 'reach', t, 156)`), raises its arm for each cast, then runs the finisher. The finisher is a leap and block followed by a launch (consistency), or a leap, an overhead swing and a tumble down the stairs (discipline).
- **Effects:** `drawCast(c, t, tc, hand, target, seed)` gives an orb charge, a sparkle stream and a smoke puff. Recolour it through its `rgba(...,A)` strings: purple suits digital or temptation vices, amber suits laziness or excuses, a sickly green suits envy, red suits anger. `drawImpact` gives a flash, star rays, a shock ring and sparks. `shards` gives debris in given colours. Screen shake comes from the `camera()` list and the white flash from the `for (const ti of [...])` list in `renderFrame`.
- **Props library:** cloud with rain and lightning, brick wall with painted text, and a summit flag (consistency); a phone with rising heart notifications, and a TV with "NEXT EPISODE" on a cabinet (discipline). Each prop is a function of `t`. It scales in with an overshoot about 0.72 s after its cast, idles (bob or glow), and after its hit flies away along `p0 + v*lt + g*lt²` with spin. Write new props the same way: a stateless function of time, drawn in world space, seeded with `rng(n)` for repeatable randomness.

## Placement rules (learned the hard way)
- Put a prop **2.5 to 3.5 treads ahead** of the hero's stop point. Closer than that and it overlaps the body and the label. The kick reaches about 165 px forward, the punch about 160 px, and the uppercut about 390 px above the tread.
- A floating prop (cloud) needs its bottom above the hero's label: the label sits about 360 px above the hero's tread.
- Put impact points at the edge of the prop facing the hero, and put the finisher's flash ahead of the hero's head, not on it.
- Labels are Poppins Bold, about 30 px, wide letter spacing, white with a dark shadow, centred above the head. There is no other on-screen text except words painted on props.
- Keep the villain at least 5 treads ahead so it never overlaps a prop.

## Style
- Palette: a near-black navy stage, a white hero with a dark outline and grey far limbs, a desaturated villain (purple-grey, brown-grey and so on) with no bright parts. Colour comes only from the magic, the props and the final warm light.
- Every hit is a hold-and-snap move (windup about 0.25 s, strike about 0.1 s, recover about 0.25 s), then a star burst, a camera punch-in plus shake, a 0.15 s white flash, and debris.
- The ending is always the reward: rays fade in from about 7.4 s, the camera eases out (zoom down to 0.84), the hero settles into `stand`, and the last 0.35 s fades to black.
- Sound: a quiet minor drone with a heartbeat pulse, footsteps from the gait, whooshes and shimmer for casts, a boom and crack for hits, debris foley, a rising swell and a chime at the top. Peak level is normalised to -1 dBFS.
- Make original characters and props. Don't reproduce another creator's watermark, exact scenes or branding.
