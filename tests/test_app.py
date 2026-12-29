import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi import HTTPException

import app
from retrieval import split_notes


class StudyTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.enterContext(patch.object(app, "db_path", Path(folder.name) / "test.db"))
        self.enterContext(patch.object(app, "model", None))

    def test_split(self):
        parts = list(
            split_notes("操作系统", "a.md", "# 标题\n" + "段" * 400 + "\n## 小节\n例子")
        )
        self.assertEqual([p.title for p in parts], ["标题", "标题", "小节"])

    def test_notes(self):
        note = app.Note(
            subject="操作系统", filename="笔记.md", content="# 复习\n测试术语 xyzzy"
        )
        self.assertEqual(app.add(note)["count"], 1)
        with self.assertRaises(HTTPException):
            app.add(note)
        for subject, count in [("操作系统", 1), ("计算机网络", 0)]:
            result = app.ask(app.Query(question="xyzzy", subject=subject, mode="bm25"))
            self.assertEqual(len(result["hits"]), count)

    def test_bm25(self):
        first = app.ask(app.Query(question="三次握手", mode="bm25"))["hits"][0]
        self.assertEqual(first["source"], "计算机网络.md")

    @unittest.skipUnless(app.encoder, "请先下载 BGE 模型")
    def test_hybrid(self):
        for q in ["FIFO", "为什么多分配内存反而缺页更多"]:
            result = app.ask(app.Query(question=q))
            self.assertIn("Belady", result["hits"][0]["title"])
        self.assertFalse(app.ask(app.Query(question="今天福州天气怎么样"))["hits"])

    def test_on_generation_error(self):
        with (
            patch.object(app, "model", "test"),
            patch.object(app, "generate", side_effect=OSError),
        ):
            result = app.ask(app.Query(question="三次握手", mode="bm25"))
        self.assertTrue(result["hits"])
        self.assertTrue(result["error"])
