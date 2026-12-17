from pathlib import Path
import hashlib,subprocess,tarfile
files={'encoder-epoch-99-avg-1.int8.onnx': '3a6ac78a31cc2c60ca8c1e2e2f43c878fbbcaf051ada4900e0a42ef8ba53d375', 'joiner-epoch-99-avg-1.int8.onnx': '6b183b6ec656e4d3ca6b86d0aeca992dac14df80aae6b416d7c068d0ff2bd4d7', 'decoder-epoch-99-avg-1.int8.onnx': 'f462ab9189ba6f9b2658774e6bf3d651913de54a3833655dc5e093e2f5e4c2b6', 'tokens.txt': '49e3c2646595fd907228b3c6787069658f67b17377c60aeb8619c4551b2316fb', 'test_wavs/0.wav': '6bc58a4efdf20daac252b6b1502632601a71efe0308f6757dc1eda34891a7e4f'}
root=Path('asr')
if not all((root/key).is_file() for key in files):
    url='https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-zipformer-small-en-2023-06-26.tar.bz2'
    with subprocess.Popen(['curl','-fsSL',url],stdout=subprocess.PIPE) as p:
        with tarfile.open(fileobj=p.stdout,mode='r|bz2') as archive:
            for member in archive:
                key=member.name.partition('/')[2]
                if key not in files or not member.isfile():continue
                data=archive.extractfile(member).read()
                if hashlib.sha256(data).hexdigest()!=files[key]:raise ValueError(key)
                path=root/key
                path.parent.mkdir(exist_ok=True,parents=True)
                path.write_bytes(data)
        p.stdout.read()
        if p.wait():raise RuntimeError('ASR download failed')
for key, digest in files.items():
    if hashlib.sha256((root/key).read_bytes()).hexdigest()!=digest:raise ValueError(key)
