# 白育航 — 个人学术主页

本仓库是我的个人学术主页源码，通过 GitHub Pages 部署在
**[yuhang-bai.github.io](https://yuhang-bai.github.io/)**。

整个网站是**单页静态页面**，其中的论文列表和合作者列表都由一个 BibTeX 文件自动生成。
**没有任何前端框架、构建工具或第三方依赖**——只用到 Python 标准库和一个自包含的
`index.html`。改一改 `publications.bib`、推送上去，网站就会自动重建。

---

## 页面与论文列表

- **About** 展示个人简介、研究兴趣和合作者。点击合作者姓名可查看共同论文，括号内的数字是去重后的篇数。
- **Publications** 默认分为预印本及投稿稿件、已发表论文两组。每组按年份从新到旧排列，也可按发表类型或研究方向浏览。
- 作者集合相同、标题归一化后相同的条目合并为一篇。作者顺序、大小写和重音符号不影响匹配。会议和期刊信息会在同一条目下分别列出。
- 论文标题直接链接到文献，优先使用期刊版链接。筛选会议论文时，如果有会议版链接，标题会改为指向会议版。没有链接的标题显示为普通文本。
- 页面使用内联样式、系统字体和原生 JavaScript。关闭 JavaScript 后，仍可阅读个人简介和完整论文列表。

---

## 工作原理

`python build_site.py` 读取 `publications.bib`，只更新 `index.html` 中以下注释之间的内容。个人简介、导航和样式可以直接在其他区域编辑。

| 标记对 | 写入的内容 |
| --- | --- |
| `<!-- PUBS_START -->` … `<!-- PUBS_END -->` | 合并版本后的论文及发表信息 |
| `<!-- COLLAB_START -->` … `<!-- COLLAB_END -->` | 合作者及共同论文篇数 |
| `<!-- TOPICS_START -->` … `<!-- TOPICS_END -->` | 有论文的研究方向链接 |

### 分类规则

脚本按表中顺序判断每条记录的类型。有期刊版或会议版的论文归入已发表论文组。

| BibTeX 条目 | 类型 |
| --- | --- |
| `@inproceedings`、`@conference` 或含 `booktitle` | 会议论文 |
| `@unpublished` 或 `journal`、`note` 中含 arXiv | 预印本 |
| 有 `journal` 且 `note` 不为 Submitted | 期刊论文 |
| 其余条目 | 稿件 |

---

## 目录结构

```
.
├── index.html                  # 网页本体（手写外壳 + 自动生成区域）
├── publications.bib            # 所有论文的单一数据源
├── build_site.py               # BibTeX → HTML 生成脚本（仅用标准库）
├── preview.py                  # 本地实时预览服务器
├── preview.bat / preview.ps1   # preview.py 的 Windows 启动脚本
├── sitemap.xml                 # SEO 站点地图
├── robots.txt                  # 爬虫规则
├── .nojekyll                   # 告诉 GitHub Pages 跳过 Jekyll 处理
├── google…​.html               # Google Search Console 站点验证文件
└── .github/workflows/
    └── update_pubs.yml         # CI：.bib 改动时重建并提交 index.html
```

---

## 使用方法

### 添加或修改论文

1. 在 `publications.bib` 中添加一个条目，例如：

   ```bibtex
   @article{bai2026example,
     title   = {A Wonderful Theorem},
     author  = {Bai, Yuhang and Coauthor, Some},
     journal = {Journal of Great Results},
     volume  = {1},
     year    = {2026},
     pages   = {1-10},
     topic   = {matroids},
     url     = {https://example.com/paper}
   }
   ```

   - 年份单独填在 `year` 中。期刊论文用正式卷期年份，预印本用链接所指版本的年份。
   - 已投稿但尚未发表的论文，用 `note = {Submitted}`。已知稿件年份可填写 `year`，网页会标为稿件年份。
   - 预印本用 `note = {arXiv preprint arXiv:XXXX.XXXXX}`（或直接用 `@unpublished`）。
   - `topic` 可填 `approximation`、`matroids`、`random`、`algorithms` 或 `extremal`。未指定方向的新论文归入 *Other papers*。
   - 可用 `slug` 指定论文的页面锚点，如 `slug = {example}` 对应 `#paper-example`。已有论文的默认方向和锚点保存在 `build_site.py` 的 `PAPER_DEFAULTS` 中。

2. 重新生成网页：

   ```bash
   python build_site.py
   ```

3. 同时提交 `publications.bib` **和**更新后的 `index.html`。
   （或者只推送 `.bib` 改动，交给 CI 自动重建——见下文。）

### 本地实时预览

```bash
python preview.py
```

在 Windows 上也可以直接双击 `preview.bat`，或运行 `preview.ps1`。

它会在 **http://127.0.0.1:4000** 启动本地服务，并监听 `publications.bib` 和
`build_site.py`，只要其中任意一个文件发生变化就自动重建——刷新浏览器即可。

---

## 部署（GitHub Pages + CI）

网站通过 GitHub Pages 直接从仓库根目录发布，因此向默认分支的任何推送都会更新线上页面。

[`.github/workflows/update_pubs.yml`](.github/workflows/update_pubs.yml) 中的工作流会
自动保持渲染结果同步：

- **触发条件**：任何修改了 `publications.bib` 或 `build_site.py` 的推送
  （也可在 *Run workflow* 中手动运行）。
- **执行**：`python build_site.py`。
- **提交**：将重新生成的 `index.html` 提交回仓库（仅在确实有变化时）。

也可以直接在 GitHub 网页上编辑 `publications.bib`。在仓库的 Actions 页面可查看构建和部署进度。

---

## 自定义

- **个人简介、联系方式、链接、研究兴趣**——直接编辑 `index.html` 中对应的
  `<section>`。
- **加粗高亮的作者名**——修改 `build_site.py` 顶部的 `TARGET_AUTHOR`。
- **主题配色**——所有样式都在 `index.html` 的 `<style>` 块中；配色作为 CSS 自定义属性
  定义在 `:root` 下。
- 排序和分类可在 `build_site.py` 的 `render()` 和 `category()` 中调整。

---

## 环境要求

- **Python 3.8+**（仅用标准库——无需 `pip install` 任何东西）。
- 使用现代浏览器即可浏览，页面无需加载外部字体或脚本。
