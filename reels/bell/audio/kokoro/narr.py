import os, sys, json, tempfile, shutil, numpy as np, soundfile as sf, espeakng_loader
from kokoro_onnx import Kokoro, EspeakConfig
data = espeakng_loader.get_data_path()
if len(data) > 100:
    short = os.path.join(tempfile.gettempdir(), "kokoro-espeak-ng-data")
    if not os.path.exists(os.path.join(short, "phontab")): shutil.rmtree(short, ignore_errors=True); shutil.copytree(data, short)
    data = short
K = '/root/claude-animation-skills/kit/models/'
k = Kokoro(K + 'kokoro-v1.0.onnx', K + 'voices-v1.0.bin', espeak_config=EspeakConfig(lib_path=espeakng_loader.get_library_path(), data_path=data))
# (line, pause after in seconds)
L = [("Every night at nine, our town's bell rings once.", .25), ("Everyone runs inside.", .2), ("Nobody knows why.", .1), ("We just do.", .55),
     ("But tonight...", .3), ("it rang twice.", .4), ("And my little brother was still outside.", .5),
     ("I grabbed my lantern and ran into the street.", .25), ("Every door was locked.", .2), ("Every window was dark.", .45),
     ("Then I saw him.", .25), ("Standing under the old lamp, staring at the bell tower.", .35), ("Theo!", .45),
     ("He didn't move.", .2), ("He just pointed up.", .45), ("The bell was swinging...", .3), ("but nobody was in the tower.", .5),
     ("I grabbed his hand and we ran home as fast as we could.", .3), ("Mom pulled us inside and locked the door.", .45),
     ("You heard it twice? she whispered.", .35), ("I nodded.", .25), ("She went pale.", .45),
     ("The last time it rang twice...", .35), ("was a hundred years ago.", .9), ("The next morning...", .4), ("the bell rang three times.", .6)]
out, sr = [], 24000
for i, (line, gap) in enumerate(L):
    sp = 1.2 if line == "Theo!" else 0.93
    s, sr = k.create(line, voice='am_eric', speed=sp, lang='en-us')
    a = np.abs(s); idx = np.where(a > .01)[0]; s = s[max(0, idx[0] - int(.02 * sr)): idx[-1] + int(.06 * sr)]
    if line == "Theo!": s = np.clip(s * 1.5, -1, 1)
    out += [s, np.zeros(int(gap * 1.35 * sr), dtype=s.dtype)]
vo = np.concatenate([np.zeros(int(.15 * sr), dtype=out[0].dtype)] + out)
sf.write(sys.argv[1], vo, sr); print('total', round(len(vo) / sr, 2), 's')
