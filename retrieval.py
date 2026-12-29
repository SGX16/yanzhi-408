"""408 笔记检索。先读 terms 和 bm25，再看向量和融合排名。"""

from collections import Counter
from dataclasses import dataclass
from pathlib import Path
import math
import re
import threading

import numpy as np

ROOT = Path(__file__).resolve().parent
SUBJECTS = ["数据结构", "计算机组成原理", "操作系统", "计算机网络"]


@dataclass(frozen=True)
class Passage:
    subject: str
    source: str
    title: str
    body: str

    @property
    def text(self):
        return f"{self.title}\n{self.body}"


def split_notes(subject, filename, text):
    # Markdown 按标题切分。长段落优先在句末切断。
    title = Path(filename).stem
    for part in re.split(r"(?m)(^#{1,6}[ \t]+[^\n]+)", text):
        if re.fullmatch(r"#{1,6}[ \t]+[^\n]+", part):
            title = part.lstrip("# ").strip()[:100]
            continue
        part = part.strip()
        while part:
            end = len(part)
            if end > 360:
                end = max(part.rfind(mark, 180, 360) for mark in "。！？\n") + 1 or 360
            yield Passage(subject, filename, title, part[:end].strip())
            part = part[end:].strip()


def builtins():
    for subject in SUBJECTS:
        path = ROOT / "notes" / (subject + ".md")
        yield from split_notes(subject, path.name, path.read_text(encoding="utf-8"))


def terms(text):
    # 保留英文缩写；中文连续取两个字，例：缺页中断 → 缺页、页中、中断。
    for word in re.findall(r"[a-z0-9]+|[\u4e00-\u9fff]+", text.lower()):
        if word.isascii() or word in ("栈", "堆", "树", "图"):
            yield word
        else:
            for i in range(len(word) - 1):
                yield word[i : i + 2]


def bm25(query, passages):
    docs = [Counter(terms(p.title + " " + p.text)) for p in passages]
    sizes = np.array([sum(doc.values()) for doc in docs])
    scores = np.zeros(len(docs))
    # b 控制文档长度归一化，k1 控制词频饱和速度。
    b, k1 = 0.75, 1.5
    norm = k1 * (1 - b + b * sizes / max(sizes.mean(), 1))
    for term in set(terms(query)):
        freq = np.array([d[term] for d in docs])
        df = np.count_nonzero(freq)
        idf = math.log(1 + (len(docs) - df + 0.5) / (df + 0.5))
        scores += idf * freq * (k1 + 1) / (freq + norm)
    return scores


class Encoder:
    def __init__(self):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        self.tokenizer = Tokenizer.from_file(str(ROOT / "models/tokenizer.json"))
        self.tokenizer.enable_truncation(max_length=512)
        self.tokenizer.enable_padding(pad_id=0, pad_token="[PAD]")
        options = ort.SessionOptions()
        options.intra_op_num_threads = 4
        self.session = ort.InferenceSession(
            str(ROOT / "models/model_quantized.onnx"),
            options,
            providers=["CPUExecutionProvider"],
        )
        self.cache = {}
        self.lock = threading.Lock()

    def encode(self, texts):
        batch = self.tokenizer.encode_batch(texts)
        inputs = {
            name: np.array([getattr(row, attr) for row in batch], dtype=np.int64)
            for name, attr in (
                ("input_ids", "ids"),
                ("attention_mask", "attention_mask"),
                ("token_type_ids", "type_ids"),
            )
        }
        # BGE 使用首个 token 的输出；归一化后，点积等于余弦相似度。
        cls = self.session.run(None, inputs)[0][:, 0]
        return cls / np.linalg.norm(cls, axis=1, keepdims=True)

    def similarity(self, query, passages):
        with self.lock:
            missing = [p.text for p in passages if p.text not in self.cache]
            for i in range(0, len(missing), 8):
                batch = missing[i : i + 8]
                self.cache.update(zip(batch, self.encode(batch)))
            matrix = np.stack([self.cache[p.text] for p in passages])
            vector = self.encode(["为这个句子生成表示以用于检索相关文章：" + query])[0]
            return matrix @ vector


def rrf(scores, k=20):
    """倒数排名融合中，一份榜单对总分的贡献。"""
    out = np.zeros(len(scores))
    for rank, i in enumerate(np.argsort(-scores), start=1):
        if scores[i] > 0:
            out[i] = 1 / (k + rank)
    return out


def search(query, passages, encoder, mode="hybrid", limit=4):
    if not passages:
        return []
    clean = re.sub(
        r"为什么|什么是|怎么|如何|有什么|哪些|能否|区别|在哪|请问|是什么|是什么意思|[的了吗呢与和？]",
        " ",
        query,
    )
    lexical = bm25(clean, passages)
    if mode == "bm25" or encoder is None:
        scores, valid = lexical, lexical > 0
    else:
        dense = encoder.similarity(query, passages)
        if mode == "dense":
            scores, valid = dense, dense >= 0.49
        else:
            scores = rrf(lexical) + rrf(dense)
            # 低相关过滤是经验阈值，需根据自己的笔记重新评估。
            valid = (dense >= 0.53) | ((lexical > 0) & (dense >= 0.41))
            valid &= (dense >= dense.max() - 0.13) | (
                lexical >= max(lexical.max() * 0.65, 2)
            )
            key = clean.strip().lower()
            if key:
                valid |= np.array([key in p.text.lower() for p in passages])
    return [passages[i] for i in np.argsort(-scores) if valid[i]][:limit]
