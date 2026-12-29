"""用于学习的微型验证集。每个问题有一个预先指定的相关段落。"""

from retrieval import Encoder, builtins, search

CASES = [
    ("为什么多分配内存反而缺页更多", "FIFO"),
    ("同一个程序中多个执行单元共享哪些资源", "进程和线程"),
    ("对资源编号并依次申请有什么作用", "死锁"),
    ("快表里没找到就要读磁盘吗", "TLB"),
    ("生产者为什么要先申请空位再上锁", "信号量"),
    ("能不能只靠先序和后序恢复一棵树", "二叉树"),
    ("每次都把最小的元素选为枢轴会怎样", "快速排序"),
    ("后进先出对应什么结构", "栈与队列"),
    ("如何找无权图的最短路径", "广度优先"),
    ("散列冲突可以怎么处理", "哈希表"),
    ("程序的空间局部性是指什么", "Cache 为什么"),
    ("如何计算组相联的组索引位数", "Cache 三种"),
    ("两个正数相加为什么成了负数", "补码"),
    ("分支指令会带来哪一类冒险", "指令流水线"),
    ("主频和每条指令消耗的周期数如何影响运行时间", "CPU"),
    ("TCP 连接只握两次手行不行", "TCP 建立"),
    ("主动关闭方为什么要等待 2MSL", "TCP 为什么"),
    ("哪种传输协议保留消息边界", "TCP 和 UDP"),
    ("IPv4 前缀 /26 可以分配给多少台机器", "子网掩码"),
    ("发送方如何结合 rwnd 与 cwnd 限速", "流量控制"),
]


if __name__ == "__main__":
    encoder = Encoder()
    passages = list(builtins())
    for mode in ["bm25", "dense", "hybrid"]:
        ranks = []
        for question, target in CASES:
            hits = search(question, passages, encoder, mode, limit=5)
            rank = next(
                (i for i, p in enumerate(hits, 1) if p.title.startswith(target)), 0
            )
            ranks.append(rank)
            if rank != 1:
                print(f"{question} → 第 {rank} 名" if rank else f"{question} → 未命中")
        n = len(ranks)
        print(
            f"{mode}: Top1={ranks.count(1) / n:.1%}, Recall@5={sum(map(bool, ranks)) / n:.1%}, "
            f"MRR@5={sum(1 / r for r in ranks if r) / n:.3f}"
        )
