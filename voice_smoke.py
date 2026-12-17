"""Measure Qwen output and check with local ASR, without storing recordings."""
from io import BytesIO
from time import perf_counter
from tts import stream
from stt import transcribe
import numpy as np
import soundfile as sf
from scipy.signal import resample_poly

if __name__ == '__main__':
    for voice in ('male', 'vivian', 'sohee', 'anna'):
        start = perf_counter()
        audio = []
        for chunk in stream('The evidence is promising, but we need more data before we can draw a conclusion.', voice):
            samples, rate = sf.read(BytesIO(chunk))
            if not audio:
                print(voice, 'first chunk', round(perf_counter()-start,2), flush=True)
            assert rate == 24000 and samples.ndim == 1
            audio.append(samples)
        samples = np.concatenate(audio)
        import sys
        if '--samples' in sys.argv:
            from pathlib import Path
            from tts import SPEAKERS
            Path('samples').mkdir(exist_ok=True)
            sf.write('samples/'+SPEAKERS[voice]+'.wav',samples,rate,subtype='PCM_16')
        elapsed = perf_counter()-start
        mic = BytesIO()
        sf.write(mic, resample_poly(samples, 2, 3), 16000, format='WAV', subtype='PCM_16')
        transcript = transcribe(mic.getvalue())
        print(f'{voice}: {len(samples)/rate:.2f}s audio in {elapsed:.2f}s, heard {transcript!r}',flush=True)
        assert transcript
