# GeneLens

**[打开 GeneLens，直接查询人类基因](https://hanson2017ear.github.io/GeneLens/)**　·　[数据来源](https://hanson2017ear.github.io/GeneLens/#sources)　·　[下载 Windows 本地版](https://github.com/hanson2017ear/GeneLens/releases/tag/v1.2.0)

医学大数据与生物信息理论与实践个人课程作业。输入基因符号、别名、Gene ID 或转录本编号，查看基因功能、RNA 修饰类别、位点记录数和数据来源。

## 在线体验

无需登录或安装。首次访问基因查询加载约 12 MB，研究台另需约 3 MB。课堂投屏可用[网页二维码](resources/GeneLens-QR.png)。

**想自己和模型对话**，请按下文安装 [Windows 本地版](#在-windows-上运行)。启动后点“自由提问”，在输入框里写下自己的问题。GitHub Pages 可直接查库和计算，不运行本机 Qwen3。

## 研究台

点“全部问题”可按主题筛选，也可直接搜索“中位数”“转录本”“m6A”等。问题随当前基因、比较对象和表达表变化。“换一批”会替换对话下方的三条建议。想自己提问时，直接输入即可。内置 BIRC5 示例可依次询问“各条表达记录的变化方向一致吗”“各组表达值的中位数是多少”“均值有差异就代表统计显著吗”。

打开 [BIRC5 示例](https://hanson2017ear.github.io/GeneLens/#study?q=BIRC5) 或 [细胞分裂相关基因对照](https://hanson2017ear.github.io/GeneLens/#study?q=BIRC5+AURKB+CDCA8+INCENP+CCNB1+CDK1+MKI67+YAP1)，可直接问“哪条记录下降最多”“那第二条呢”“能证明分裂异常吗”。每条平台记录分别计算，RNA 修饰沿用 RMBase 的基因级汇总。报告可离线查看或打印，CSV 保留每个样本的原值。笔记和导入表只在当前页面保留，刷新前请先导出。

- [GSE61989](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE61989) 收录 12 个样本、28,549 条矩阵记录。按 [GPL6244](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GPL6244) 的 Gene ID 关联。均值差按原尺度计算，各组减首组，未做显著性检验。跨基因映射单独提示，按差值筛选时排除。
- 使用 [UniProtKB](https://www.uniprot.org/) 2026_04 人类审阅条目，整理蛋白编号、长度、结构域、重复区与 PDB 引用，遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。RefSeq 编号来自随库的 UCSC ncbiRefSeqLink。旧版本编号需核对。点击查论文会将标准基因名和关键词发给 Europe PMC，失败时改查 PubMed，候选题录可选择加入报告。
- 导入时从 Excel 粘贴或选 UTF-8 CSV / TSV。首列 gene，第二列可选 id，样本列使用相邻的分组名和序号，例如 control_1、control_2、case_1、case_2。最多 5 万行，每次查看 30 个标识。请使用单位和归一化方式可比较的数据。
- GitHub Pages 由浏览器计算，支持研究台常用追问。Windows 版从 v1.2.0 起支持研究台和本地自由对话。
- 在仓库根目录运行 `python resources/build_study.py --download` 可从公开数据重建研究快照，更新后运行 `node resources/test_study.cjs` 核对。压缩数据中保留来源地址、UniProt 版本和输入文件的 SHA-256。

## 基因与转录本示例

| 查询 | 可以核对的内容 |
| --- | --- |
| [TP53 基因汇总](https://hanson2017ear.github.io/GeneLens/#search?q=TP53) | 查看功能概述、4 类共 62 条位点记录和原始出处 |
| [TP53 转录本 ENST00000269305.8](https://hanson2017ear.github.io/GeneLens/#search?q=ENST00000269305.8) | 该转录本共 54 条位点记录，其中 m⁶A 有 44 条 |
| [TP53 与 BRCA1 对比](https://hanson2017ear.github.io/GeneLens/#compare?a=7157&b=672&by=count&edit=1) | 切换记录数或占比，观察排除 RNA 编辑后的变化 |

上述数字来自随项目发布的 RMBase 数据，包含 RNA 编辑。同一位点可能在多条转录本上出现，请勿将各转录本的记录数直接相加。Ensembl 官网可能显示更新的版本，复核时请按完整转录本编号查阅 RMBase 原表。

查询页和对比页可点击“分享”复制链接，链接只包含查询编号和对比选项。网页版中的个人更新和收藏仅保存在当前浏览器。

## Qwen3 本地自由对话

在研究台点“自由提问”，在其他页面点“问 Qwen3”，或在本地服务启动后[直接进入对话](http://127.0.0.1:8765/#assistant)。可以用自己的话问、粘贴一段文字，或聊和基因无关的内容。按 Enter 发送，Shift + Enter 换行。生成时可点“停止”，也能修改问题、重新回答或导出对话。

| 想做的事 | 可以怎样问 | 接着怎么问 |
| --- | --- | --- |
| 解释自己的数据 | 我这五天的步数是 2600、7200、3000、5100、9600，中位数是多少？ | 为什么用它代表平时的水平？ |
| 准备课堂发言 | 用两句口语解释 BIRC5 的两条表达记录，先别念数字。 | 如果同学问能不能证明因果，我怎么答？ |
| 比较基因 | TP53 的 m6A 有多少条？ | 那 BRCA1 呢？刚才两个相差多少条？ |
| 换话题 | 换个话题，帮我为读书会取两个名字。 | 用第二个名字写一则招新通知。 |

手动输入的文字由本机 Qwen3 直接生成回答。勾选“自动参考本页”时，程序会按需附上基因注释、修饰统计、表达记录或选入的文献资料。取消勾选后仍保留对话上下文。点“新对话”可以清掉前文。点“数据库快捷查询”仍可选择由程序直接计算的结果。

每次最多输入 2,000 字。页面显示和导出最近 12 轮，模型最多参考最近 6 轮，上下文过长时会缩短。刷新、切换记录或新建对话前请先导出。自由对话不使用答案缓存，也不会写入个人更新库。主动检索论文、更新注释或配置在线模型需要联网。

涉及数据时展开“查看参考资料”或“查看计算依据”。程序会核对部分单个基因或转录本的修饰类别数与总位点数，遇到明确冲突时展示数据库原始统计，并保留模型原文供检查。模型仍可能误读资料或遗漏条件，引用前请核对来源。

可直接查看两份用本地 Qwen3 4B 生成的示例报告。报告保留了提问时的数据库记录、统计范围和来源。

- [TP53 的功能与 RNA 修饰](https://hanson2017ear.github.io/GeneLens/examples/TP53.html)
- [TP53 与 BRCA1 的功能和位点对比](https://hanson2017ear.github.io/GeneLens/examples/compare.html)

点击对话顶部的模型名称，可选择自动、增强 4B 或轻量 0.6B。自动模式在内存允许时优先使用 4B。复杂问题和多轮写作建议选 4B。可设置默认回答长度。空闲两分钟后模型自动卸载，手动释放还会清除传统注释解读等任务的缓存。

## 在 Windows 上运行

1. [完整离线版](https://github.com/hanson2017ear/GeneLens/releases/tag/v1.2.0) 含两款模型。下载 `GeneLens-offline-win64.zip.001`、`GeneLens-offline-win64.zip.002` 和 `Join-GeneLens.cmd`，放在同一文件夹。双击合并脚本，校验通过后解压生成的 ZIP。
2. 如果只想下载一个较小的文件，可用[精简版](https://github.com/hanson2017ear/GeneLens/releases/download/v1.2.0/GeneLens-lite-win64.zip)。解压后双击 `下载增强模型.cmd` 安装 Qwen3 4B，或用 `下载本地模型.cmd` 安装轻量 0.6B。已有模型或只查数据库可跳过模型下载。
3. 任选一版，解压到可写的文件夹后双击 `一键启动.cmd`。浏览器会打开本机网页，运行期间保留命令窗口。

两版均含 Windows 64 位运行环境。升级时可将旧版 `runtime` 里的 `.gguf` 复制到新版同名目录。要保留个人更新，请先关闭旧版本并备份 `个人更新.sqlite`，再将它复制到新目录的启动脚本旁。

## 课堂演示

搜索 `TP53`，选择“基因汇总”或某一条转录本，查看当前范围内的修饰类型及位点数。在“基因对比”中选择 TP53 和 BRCA1，可以切换位点数与占比，并向助手追问“哪类修饰的差异最大？”。每项结果附有来源，支持导出 HTML 报告和 CSV 数据表。

- [使用说明与课堂演示](使用说明与课堂演示.txt)
- [TP53 查询报告](GeneLens-TP53查询报告.html)
- [双基因对比报告](GeneLens-双基因对比报告.html)

网页与压缩的 SQLite 数据库位于 `GeneLens/dist/`。用于重建基线的数据表位于 `resources/`，建库脚本为 `build_db.py`。基线整理于 2026 年 12 月 7 日，参考基因组为人类 GRCh38。功能注释来自 NCBI Gene 和 RefSeq，修饰统计来自 RMBase v3.0。启动网页后可在“数据来源”页打开原始记录、数据表和论文。

## 检查与发布

运行 `node resources/test_chat.cjs` 检查手动输入、数据选择、跨基因追问、话题切换和分段显示。此测试读取实际内置数据，并模拟模型输出，不依赖网络或模型文件。

在仓库根目录运行 `python -B resources/test_runtime.py` 检查本地模型的状态、缓存、释放与异常处理。用 Node.js 20 或更高版本执行 `node resources/check.cjs` 核对数据库、分享链接、查询结果、统计口径和导出报告。启动本机服务并准备好相应模型后，可使用 `node resources/check.cjs --local` 和 `node resources/check.cjs --local --plus` 分别验证两款模型的实际问答。

GitHub Actions 检查通过后，将 `GeneLens/dist/` 和两份示例报告发布到 GitHub Pages。个人更新库和模型权重不会发布到网页。
