const EXAMPLE = String.raw`# 紧致性与连续函数的极值

本文讨论实数轴上的非空紧致集。我们先说明连续函数如何保持紧致性，再用确界原理证明最值定理。

## 1 基本概念

定义 1.1（连续函数）
设 $K\subseteq\mathbb{R}$。若对任意 $x_0\in K$ 和任意 $\varepsilon>0$，都存在 $\delta>0$，使得对一切 $x\in K$ 有
$$|x-x_0|<\delta\ \Longrightarrow\ |f(x)-f(x_0)|<\varepsilon,$$
则称 $f:K\to\mathbb{R}$ 为连续函数。

定义 1.2（紧致集）
设 $K\subseteq\mathbb{R}$。若 $K$ 的每个开覆盖都含有有限子覆盖，就称 $K$ 为紧致集。也就是说，若 $K\subseteq\bigcup_{\alpha\in I} U_\alpha$，其中 $U_\alpha$ 都是开集，则存在有限集 $F\subseteq I$ 使
$$K\subseteq\bigcup_{\alpha\in F} U_\alpha.$$

定义 1.3（上确界）
若实数 $s$ 是集合 $A\subseteq\mathbb{R}$ 的上界，且任意小于 $s$ 的数都不是 $A$ 的上界，则称 $s$ 为 $A$ 的上确界，记作 $\sup A$。

## 2 紧致集的性质

引理 2.1（紧致集的连续像）
设 $K$ 是紧致集，$f:K\to\mathbb{R}$ 是连续函数，则像集 $f(K)$ 也是紧致集。
证明：任取 $f(K)$ 的一个开覆盖。根据定义 1.1，各开集的原像在 $K$ 中相对开，并覆盖 $K$。由定义 1.2 可选出有限个原像覆盖 $K$，对应的开集便覆盖 $f(K)$。∎

引理 2.2（紧致集的最大元）
非空紧致集 $A\subseteq\mathbb{R}$ 包含它的上确界，因而存在最大元。
证明：由定义 1.2，对开覆盖 $\{(-n,n):n\in\mathbb{N},n\ge 1\}$ 取有限子覆盖，可知 $A$ 有界。设 $s=\sup A$。若 $s\notin A$，则所有 $(-\infty,s-1/n)$ 组成 $A$ 的开覆盖，其中 $n\ge 1$。有限子覆盖会给出一个严格小于 $s$ 的上界，与定义 1.3 矛盾。∎

## 3 最值定理及其应用

定理 3.1（最值定理）
设 $K\subseteq\mathbb{R}$ 是非空紧致集，$f:K\to\mathbb{R}$ 是连续函数。则 $f$ 在 $K$ 上必能取到最大值和最小值。

即存在 $a,b\in K$，使得对任意 $x\in K$，都有
$$ f(a) \leq f(x) \leq f(b). $$
证明：由引理 2.1，像集 $f(K)$ 非空且紧致。根据引理 2.2，$f(K)$ 有最大元，即存在 $b\in K$ 使 $f(b)$ 为最大值。对 $-f$ 运用相同的论证，即得最小值 $f(a)$。∎

推论 3.2（有界性定理）
闭区间 $[a,b]$ 上的连续实值函数必有界。
证明：闭区间是紧的。由定理 3.1，函数的值落在其最小值和最大值之间，所以有界。∎

推论 3.3（最短距离的存在性）
设 $K\subseteq\mathbb{R}$ 非空且紧。对任意 $p\in\mathbb{R}$，都存在 $x_0\in K$ 使
$$ |x_0-p| = \inf_{x\in K} |x-p|. $$
证明：函数 $x\mapsto |x-p|$ 在 $K$ 上连续。由定理 3.1，它在 $K$ 上可以取到最小值。∎`;
if (typeof module !== 'undefined') module.exports = EXAMPLE;
