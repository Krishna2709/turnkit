"""Private pipe protocol. Keep native library output off the reply channel."""
import base64
import json
import os
import sys

pipe = os.fdopen(os.dup(1), 'w', encoding='utf-8')
os.dup2(2, 1)


def run(req):
    if req['op'] == 'warm':
        from tts import stream
        # Exercise both the language model and the decoder without playing audio.
        for _ in stream('Ready.', 'male'):
            pass
        return {'ready': True}
    if req['op'] == 'tts':
        from tts import stream
        count = 0
        for wav in stream(req['text'], req['voice']):
            print(json.dumps({'chunk': base64.b64encode(wav).decode('ascii')}), file=pipe, flush=True)
            count += 1
        if not count:
            raise ValueError('No audio')
        return {'count': count}
    if req['op'] == 'stt':
        from stt import transcribe
        return {'text': transcribe(base64.b64decode(req['audio'], validate=True))}
    raise ValueError('Unknown operation')


for line in sys.stdin:
    try:
        result = run(json.loads(line))
    except Exception as exc:
        result = {'error': f'Local speech failed ({type(exc).__name__}). Check the voice installation.'}
    print(json.dumps(result), file=pipe, flush=True)
    del result, line
