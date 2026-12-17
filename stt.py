"""Local English dictation using sherpa-onnx 2.0.4, Zipformer small INT8.

Model from https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-small-en-2023-06-26.tar.bz2
"""
from functools import cache
from io import BytesIO
from pathlib import Path
import wave

import numpy as np
import sherpa_onnx

MODEL = Path(__file__).resolve().parent / 'asr'


@cache
def _recognizer():
    files = {name: str(MODEL / f'{name}-epoch-99-avg-1.int8.onnx')
             for name in ('encoder', 'decoder', 'joiner')}
    files['tokens'] = str(MODEL / 'tokens.txt')
    for path in files.values():
        if not Path(path).is_file():
            raise FileNotFoundError(f'Missing English speech recognition file: {path}')
    return sherpa_onnx.OfflineRecognizer.from_transducer(**files, num_threads=2)


def transcribe(wav: bytes) -> str:
    with wave.open(BytesIO(wav), 'rb') as source:
        if source.getparams()[:3] != (1, 2, 16000):
            raise ValueError('Expected mono 16 kHz PCM16 WAV')
        frames = source.getnframes()
        raw = source.readframes(frames)
        if len(raw) != 2 * frames:
            raise ValueError('Incomplete microphone recording')
    samples = np.frombuffer(raw, dtype='<i2').astype(np.float32) / 32768
    # Ignore very short clips and near-silence before decoding.
    if samples.size < 3200 or np.max(np.abs(samples)) < 0.003:
        return ''
    recognizer = _recognizer()
    stream = recognizer.create_stream()
    stream.accept_waveform(16000, samples)
    recognizer.decode_stream(stream)
    return stream.result.text.strip().lower()
