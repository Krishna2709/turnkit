"""Timed worker protocol, no speaker output or remote provider."""
import subprocess,sys,json,time,os,base64,io,wave
from pathlib import Path
def run(warm):
    with subprocess.Popen([sys.executable,'-u','worker.py'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,env=dict(os.environ,HF_HUB_OFFLINE='1')) as p:
        def request(payload):
            start=time.monotonic()
            p.stdin.write(json.dumps(payload).encode()+b'\n')
            p.stdin.flush()
            first=None
            duration=0
            while True:
                reply=json.loads(p.stdout.readline())
                if 'error' in reply:raise RuntimeError(reply)
                if 'chunk' not in reply:break
                if first is None:first=time.monotonic()-start
                with wave.open(io.BytesIO(base64.b64decode(reply['chunk']))) as audio:
                    duration+=audio.getnframes()/audio.getframerate()
            elapsed=time.monotonic()-start
            print(payload['op'], 'elapsed',round(elapsed,3),'first',round(first or 0,3),'audio',round(duration,3),flush=True)
        if warm:request({'op':'warm'})
        for i in range(2):
            request({'op':'tts','voice':'male','text':'The evidence is promising, but we need more data before we can draw a conclusion.'})
        p.stdin.close()
if __name__=='__main__':run('--warm' in sys.argv)
