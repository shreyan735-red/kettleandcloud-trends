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
L = [("Previously...", .45), ("In our town, the bell rings once, every night at nine.", .3), ("Last night, it rang twice.", .35), ("And this morning... it rang three times.", .9),
     ("Nobody came out of their houses.", .25), ("Not one door opened.", .5), ("So Theo and I went to the tower ourselves.", .35),
     ("The door at the bottom was unlocked.", .45), ("The stairs went up, and up...", .4), ("and at the top, the bell was still swinging.", .35),
     ("But there was no rope.", .6), ("Carved into the beam was a list of names.", .3), ("One for every hundred years.", .5),
     ("The last name was still fresh...", .45), ("It was mine.", .9), ("Then a voice behind us whispered:", .45),
     ("You heard it three times.", .35), ("Now it's your turn to ring it.", .7), ("The tower door slammed shut.", .6),
     ("And down below...", .4), ("every light in town went out.", 1.2)]
out, sr = [], 24000
for i, (line, gap) in enumerate(L):
    sp = 1.2 if line == "Theo!" else 0.93
    s, sr = k.create(line, voice='am_eric', speed=sp, lang='en-us')
    a = np.abs(s); idx = np.where(a > .01)[0]; s = s[max(0, idx[0] - int(.02 * sr)): idx[-1] + int(.06 * sr)]
    if line == "Theo!": s = np.clip(s * 1.5, -1, 1)
    out += [s, np.zeros(int(gap * 1.35 * sr), dtype=s.dtype)]
vo = np.concatenate([np.zeros(int(.15 * sr), dtype=out[0].dtype)] + out)
sf.write(sys.argv[1], vo, sr); print('total', round(len(vo) / sr, 2), 's')
