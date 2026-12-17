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
L = [("Previously...", .45), ("The bell rang three times.", .35), ("My name was carved into the tower.", .35), ("And a shadow told me it was my turn to ring it.", .9),
     ("In the dark, the shadow held out the rope.", .4), ("Ring it,", .2), ("and your town sleeps for another hundred years.", .6),
     ("Theo squeezed my hand.", .3), ("Don't,", .2), ("he whispered.", .6), ("I looked at the names on the beam.", .35),
     ("Elias.", .2), ("Maren.", .2), ("Oskar.", .45), ("They all rang it.", .3), ("And they all disappeared.", .7),
     ("So I did something nobody had ever done.", .45), ("I cut the rope.", .7), ("The bell went silent.", .5),
     ("The shadow screamed...", .3), ("and shattered into light.", .7), ("One by one, the lights came back on.", .4),
     ("Doors opened.", .3), ("People stepped outside, blinking,", .15), ("like they'd been asleep for a hundred years.", .6),
     ("At the bottom of the tower, an old man was waiting.", .4), ("He smiled.", .3), ("I'm Oskar,", .15), ("he said.", .25), ("Thank you.", .9),
     ("Then, far away...", .45), ("another bell started ringing.", 1.2)]
out, sr = [], 24000
for i, (line, gap) in enumerate(L):
    sp = 1.2 if line == "Theo!" else 0.93
    s, sr = k.create(line, voice='am_eric', speed=sp, lang='en-us')
    a = np.abs(s); idx = np.where(a > .01)[0]; s = s[max(0, idx[0] - int(.02 * sr)): idx[-1] + int(.06 * sr)]
    if line == "Theo!": s = np.clip(s * 1.5, -1, 1)
    out += [s, np.zeros(int(gap * 1.35 * sr), dtype=s.dtype)]
vo = np.concatenate([np.zeros(int(.15 * sr), dtype=out[0].dtype)] + out)
sf.write(sys.argv[1], vo, sr); print('total', round(len(vo) / sr, 2), 's')
