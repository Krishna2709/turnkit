"""Offline Qwen3-TTS CustomVoice on Apple Silicon."""
from functools import cache
from io import BytesIO
from pathlib import Path

STYLE = (
    "Speak in clear American English like a thoughtful colleague explaining research. "
    "Use a calm, neutral, conversational tone and a steady, moderate pace. "
    "Pause naturally at sentence boundaries. Use subtle emphasis, without theatrics, "
    "laughter, filler words or exaggerated emotion."
)
SPEAKERS = {'male': 'aiden', 'vivian': 'vivian', 'sohee': 'sohee', 'anna': 'ono_anna'}


@cache
def _engine():
    from mlx_audio.tts.utils import load_model
    return load_model(str(Path(__file__).resolve().parent / 'qwen'))


def stream(text, voice):
    import mlx.core as mx
    import numpy as np
    import soundfile as sf
    try:
        for part in _engine().generate_custom_voice(
            text=text.strip(), speaker=SPEAKERS[voice], language='english',
            instruct=STYLE, temperature=0.65, max_tokens=640,
            stream=True, streaming_interval=0.48,
        ):
            if not part.samples:
                continue
            wav = BytesIO()
            sf.write(wav, np.asarray(part.audio.astype(mx.float32)), part.sample_rate,
                     format='WAV', subtype='PCM_16')
            yield wav.getvalue()
    finally:
        mx.clear_cache()
