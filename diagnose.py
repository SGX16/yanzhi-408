"""研知 408 小样本复测。请在原项目环境中运行。只用内置笔记，不读取个人数据库。"""

from pathlib import Path
import csv, sys
from evaluate import CASES
from retrieval import terms, bm25
import re
from retrieval import builtins, Encoder, search

cases = [
    ("为什么给程序加内存以后反倒要更频繁地换页", "FIFO"),
    ("能同时运行的执行单元会共享同一块地址空间吗", "进程和线程"),
    ("甲拿着打印机等磁盘，乙拿着磁盘等打印机，怎么预防", "死锁"),
    ("地址转换查不到页表缓存就一定要读外存吗", "TLB"),
    ("缓冲池满了写线程应该等什么", "信号量"),
    ("给定根左右和左根右能还原结构吗", "二叉树"),
    ("数组已排好序，每回用第一个元素分区会怎样", "快速排序"),
    ("浏览器的后退记录适合用什么数据结构", "栈与队列"),
    ("迷宫里每步代价相同，怎么尽快找到最少需要走几步", "广度优先"),
    ("两个键算出来的数组下标一样怎么办", "哈希表"),
    ("为什么访问相邻的数组元素通常更快", "Cache 为什么"),
    ("一个主存块能够放到缓存的哪些位置", "Cache 三种"),
    ("两个正整数相加为什么会得到负数", "补码"),
    ("前一条指令的结果还没写回就被下一条用到", "指令流水线"),
    ("时钟周期缩短能不能保证程序运行更快", "CPU"),
    ("为什么要让客户端再发一次确认", "TCP 建立"),
    ("关掉一条可靠连接需要双方分别说完吗", "TCP 为什么"),
    ("为什么收发数据会出现粘包", "TCP 和 UDP"),
    ("主机部分还有六位能分配几个地址", "子网掩码"),
    ("接收者太慢和链路太堵，发送方分别怎么调节", "流量控制"),
]
ps = list(builtins())
e = Encoder()


import numpy as np


# 用 trace 记录真实 search() 返回时的中间变量，不修改项目。
def read_scores(q):
    state = {}

    def trace(frame, event, arg):
        if frame.f_code is search.__code__ and event == "return":
            state.update(frame.f_locals)
        return trace

    sys.settrace(trace)
    try:
        hits = search(q, ps, e, "hybrid", limit=5)
    finally:
        sys.settrace(None)
    return state, hits


q, t = cases[9]
a, hits = read_scores(q)
print(q, a["clean"], [h.title for h in hits])
L, D, S, V = (a[k] for k in ["lexical", "dense", "scores", "valid"])


def rank(x, i):
    return list(np.argsort(-x)).index(i) + 1


def show(i):
    return [
        ps[i].title,
        round(float(L[i]), 6),
        rank(L, i) if L[i] > 0 else "无",
        round(float(D[i]), 6),
        rank(D, i),
        round(float(S[i]), 7),
        rank(S, i),
        bool(D[i] >= 0.53 or L[i] > 0 and D[i] >= 0.41),
        bool(D[i] >= D.max() - 0.13 or L[i] >= max(L.max() * 0.65, 2)),
        bool(V[i]),
    ]


rows = [show(i) for i in np.argsort(-S)]
for r in rows:
    print(*r)
with (
    Path(__file__)
    .with_name("408第10题逐条得分.csv")
    .open("w", encoding="utf-8-sig", newline="") as f
):
    w = csv.writer(f)
    w.writerow(
        [
            "笔记标题",
            "BM25",
            "词法名次",
            "BGE",
            "向量名次",
            "RRF",
            "过滤前融合名次",
            "第一道门槛",
            "第二道门槛",
            "最终保留",
        ]
    )
    w.writerows(rows)

# 只改变首道纯向量门槛。保留相对阈值、整串匹配、RRF 以及默认名次。
controls = [
    "红烧排骨需要炖多久",
    "明天福州会下雨吗",
    "手机电池怎么保养",
    "怎样做一杯拿铁",
    "羽毛球拍怎么选",
    "怎么种番茄",
    "一周怎么练习游泳",
    "吉他怎么调音",
    "如何换自行车轮胎",
    "怎么看鞋子尺码",
]
summary = []
for name, group in [
    ("内置", CASES),
    ("新问法", cases),
    ("域外", [(c, None) for c in controls]),
]:
    pairs = []
    for i, (q, t) in enumerate(group, 1):
        a, hits = read_scores(q)
        lex, den, sc = (a[k] for k in ["lexical", "dense", "scores"])
        ranks = []
        for threshold in [0.53, 0.49]:
            v = (den >= threshold) | ((lex > 0) & (den >= 0.41))
            v &= (den >= den.max() - 0.13) | (lex >= max(lex.max() * 0.65, 2))
            key = a["clean"].strip().lower()
            if key:
                v |= np.array([key in p.text.lower() for p in ps])
            result = [ps[j] for j in np.argsort(-sc) if v[j]][:5]
            if threshold == 0.53:
                assert result == hits
            ranks += [
                next(
                    (k for k, p in enumerate(result, 1) if t and p.title.startswith(t)),
                    0,
                ),
                len(result),
                " / ".join(p.title for p in result),
            ]
        summary.append([name, i, q, t, *ranks])
        pairs.append(ranks)
    for off in (0, 3):
        print(
            name,
            off,
            "top1, top4, top5, nonempty, slots",
            sum(row[off] == 1 for row in pairs),
            sum(1 <= row[off] <= 4 for row in pairs),
            sum(row[off] > 0 for row in pairs),
            sum(row[off + 1] > 0 for row in pairs),
            sum(row[off + 1] for row in pairs),
        )
with (
    Path(__file__)
    .with_name("408阈值对照.csv")
    .open("w", encoding="utf-8-sig", newline="") as f
):
    w = csv.writer(f)
    w.writerow(
        [
            "题组",
            "序号",
            "问题",
            "目标",
            "原名次",
            "原返回数",
            "原结果",
            "对照名次",
            "对照返回数",
            "对照结果",
        ]
    )
    w.writerows(summary)
