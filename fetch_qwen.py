from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import json,hashlib,subprocess
repo='mlx-community/Qwen3-TTS-12Hz-1.7B-CustomVoice-4bit'
rev='f35faf19b0cc2160865af64ecf0f22f83d335135'
files=json.loads(subprocess.check_output(['curl','-fsSL',f'https://huggingface.co/api/models/{repo}/revision/{rev}?blobs=true']))['siblings']
def fetch(entry):
    name=entry['rfilename']
    if not name.endswith(('.json','.txt','.safetensors')):return
    path=Path('qwen')/name
    assert path.resolve().is_relative_to(Path('qwen').resolve())
    path.parent.mkdir(exist_ok=True,parents=True)
    if not path.exists() or path.stat().st_size!=entry['size']:
        subprocess.run(['curl','-fsSL','--retry','4','-C','-','-o',path,f'https://huggingface.co/{repo}/resolve/{rev}/{name}'],check=True)
    assert path.stat().st_size==entry['size']
    if 'lfs' in entry:
        with path.open('rb') as f: assert hashlib.file_digest(f,'sha256').hexdigest()==entry['lfs']['sha256']
    print(path,entry['size'],flush=True)
with ThreadPoolExecutor(5) as pool:list(pool.map(fetch,files))
