"""恢复可选的量化中文编码器。初次下载约 25 MB。"""

from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

base = "https://huggingface.co/Xenova/bge-small-zh-v1.5/resolve/75c43b069aac4d136ba6bc1122f995fedcfd2781/"
files = {
    "tokenizer.json": "48cea5d44424912a6fd1ea647bf4fe50b55ab8b1e5879c3275f80e339e8fae26",
    "onnx/model_quantized.onnx": "15b717c382bcb518ba457b93ea6850ede7f4f1cd8937454aa06972366cd19bcc",
}
if __name__ == "__main__":
    folder = Path(__file__).resolve().parent / "models"
    folder.mkdir(exist_ok=True)
    for name, digest in files.items():
        target = folder / Path(name).name
        if target.exists() and sha256(target.read_bytes()).hexdigest() == digest:
            print(target.name, "OK")
            continue
        with urlopen(base + name, timeout=90) as response:
            contents = response.read()
        if sha256(contents).hexdigest() != digest:
            raise ValueError(f"{name} 文件校验未通过")
        target.write_bytes(contents)
        print(target.name, "OK")
