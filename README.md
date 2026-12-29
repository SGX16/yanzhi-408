# 研知 408 · 本地学习助手

第一次使用请先[安装依赖](#install)。Windows 下双击 `start.bat`，打开 [本机学习页](http://127.0.0.1:8408)。单独启动时保留终端窗口，按 Ctrl+C 可停止服务。重复双击会打开已经运行的实例。

![本地检索界面](docs/study-408.png)

## 先试用五分钟

1. 在「知识问答」中输入「为什么多分配内存反而缺页更多」。查看来自《操作系统》的原文，点「逐步演示置换」。每次点击下一步之前，先猜四组页框中谁会被换出。
2. 在「专项练习」中选择操作系统。答错会留下记录，进入「错题本」重练答对后移出。
3. 在「知识库」右上角导入自己的 UTF-8 Markdown 或 TXT。建议在标题下面写一小段解释，标题用 `##` 标记。每个文件最多 6 万字符、200 个片段。同一科目同名文件不会被覆盖。
4. 「检索实验」支持自选目标笔记，按同一问题查看三种方法的前四条结果。

内置四科共 20 个原创示例片段和 12 道练习，不覆盖全部大纲。请按课程教材核对。导入内容用 SQLite 持久化到 `notes.sqlite3`，保存在原文件之外，当前界面只支持追加。备份前先停止服务。提问和错题仅保存在当前浏览器、当前站点，清理站点数据后会消失。

## 第一课 · 用一次失误读懂检索

建议用 30 分钟独立完成。打开「检索实验」第一个样例，把目标设为「哈希表如何解决冲突？」。

1. 搜「散列冲突可以怎么处理」，抄下每种方法的第一名和目标排名。将“散列”改成“哈希”，再测一次。为什么关键词匹配会变？
2. 阅读 [retrieval.py](retrieval.py) 的 `terms`，先用纸笔把“散列冲突”和“哈希冲突”拆成相邻的两个字。用下面这条命令验证。

```powershell
.\.venv\Scripts\python.exe -c "from retrieval import terms; print(list(terms('散列冲突')), list(terms('哈希冲突')))"
```

3. 找到 `bm25` 中的 `df`。当其他条件相同时，某个词出现在越多段笔记里，权重会怎么变？用“冲突”在「知识库」里查找，看看它还在哪几门课里出现。
4. 试着给关键词方法加一个“散列”和“哈希”的同义词映射，重启后复测。保留修改前后的结果，检查其他问题是否退步。不要为了让一道样例过关就直接指定返回的笔记。
5. 用自己本周的错题再写 5 个查询和目标片段，放入 `evaluate.py` 的 CASES。保留另一些没用于调参的题作为测试集。

## 代码地图

| 文件 | 阅读重点 |
| --- | --- |
| [retrieval.py](retrieval.py) | 标题切分、中文双字词、BM25、BGE 余弦相似度、RRF 排名融合 |
| [app.py](app.py) | FastAPI、SQLite、资料引用和可选模型调用 |
| [web/paging.js](web/paging.js) | FIFO 和 LRU 对命中事件的不同处理 |
| [web/app.js](web/app.js) | 问答、导入、练习和错题持久化 |
| [web/lab.js](web/lab.js) | 同一问题的三路检索实验 |
| [evaluate.py](evaluate.py) | 小样本检索评测 |
| [tests/test_app.py](tests/test_app.py) | 切分、导入、检索及生成失败时的行为 |

## 运行测试与评测

在项目目录中打开 PowerShell。

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe evaluate.py
```

初次运行的结果如下。只评估内置笔记，20 道自编题，每题指定一个相关片段。这组题用来检查功能，部分题也参与过调试，不能代表真实考试表现。网页实验展示前四条，脚本按前五条评估。

| 方式 | 首位命中 | Recall@5 | MRR@5 |
| --- | ---: | ---: | ---: |
| BM25 | 18/20 | 100% | 0.950 |
| BGE | 16/20 | 80% | 0.800 |
| 混合 | 19/20 | 100% | 0.967 |

MRR@5 是正确片段排名倒数的平均值，前五未命中按 0 记。混合检索会先对两个列表执行 RRF，再用经验阈值过滤。仍可能出现误匹配或漏检。向量缓存在内存，刚启动或添加新笔记后的首次查询可能较慢。

## 可选生成与离线模式

默认模式完全在本机检索并展示原文。BGE 是中文编码器，不负责生成讲解。若已在本机运行 Ollama 并安装对话模型，可以停止旧服务，在 PowerShell 中设定模型名后重启。例如已安装 qwen2.5:1.5b 时可执行以下命令。

```powershell
$env:OLLAMA_MODEL='qwen2.5:1.5b'
.\.venv\Scripts\python.exe app.py
```

此时提问和相关片段将交给本机 11434 端口的生成服务，结果与原文分开呈现。请逐条核对模型给出的出处。应用没有安装生成模型，未配置时不会调用它。

<a name="install"></a>

## 安装与启动

克隆仓库并进入项目目录，使用 Python 3.11。以下为 Windows PowerShell 命令。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe download_model.py
.\start.bat
```

向量模型使用 [BGE-small-zh-v1.5](https://huggingface.co/BAAI/bge-small-zh-v1.5) 的 [Xenova ONNX 量化版本](https://huggingface.co/Xenova/bge-small-zh-v1.5)。缺少模型时可用关键词检索。小规模笔记直接使用 NumPy 精确计算相似度。界面图标使用 [Lucide](https://github.com/lucide-icons/lucide)，本地附有许可文件。

Linux 和 macOS 可在虚拟环境中依次执行 python -m pip install -r requirements.txt、python download_model.py、python app.py，访问 http://127.0.0.1:8408 。不下载向量模型时请在页面选择关键词模式。

## 复查排名与过滤
安装向量模型后，使用同一个 Python 环境运行 python diagnose.py，输出逐条得分表和阈值对照表。20 道补充问法中，将纯向量阈值从 0.53 降至 0.49，前五命中从 17 道增至 18 道，前四命中仍为 17 道。[案例分析](https://github.com/SGX16/SGX16/blob/main/notes/retrieval.md)
