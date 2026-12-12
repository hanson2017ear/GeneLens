# GeneLens

**[打开 GeneLens，直接查询人类基因](https://hanson2017ear.github.io/GeneLens/)**　·　[数据来源](https://hanson2017ear.github.io/GeneLens/#sources)　·　[下载 Windows 版](https://github.com/hanson2017ear/GeneLens/releases)

医学大数据与生物信息理论与实践个人课程作业。输入基因符号、别名、Gene ID 或转录本编号，查看基因功能、RNA 修饰类别、位点记录数和数据来源。

## 在线体验

无需登录或安装。首次打开加载约 12 MB 数据，可先提交查询。课堂投屏可用[网页二维码](resources/GeneLens-QR.png)，也可以直接打开以下示例。

| 查询 | 可以核对的内容 |
| --- | --- |
| [TP53 基因汇总](https://hanson2017ear.github.io/GeneLens/#search?q=TP53) | 查看功能概述、4 类共 62 条位点记录和原始出处 |
| [TP53 转录本 ENST00000269305.8](https://hanson2017ear.github.io/GeneLens/#search?q=ENST00000269305.8) | 该转录本共 54 条位点记录，其中 m⁶A 有 44 条 |
| [TP53 与 BRCA1 对比](https://hanson2017ear.github.io/GeneLens/#compare?a=7157&b=672&by=count&edit=1) | 切换记录数或占比，观察排除 RNA 编辑后的变化 |

上述数字来自随项目发布的 RMBase 数据，包含 RNA 编辑。同一位点可能在多条转录本上出现，请勿将各转录本的记录数直接相加。Ensembl 官网可能显示更新的版本，复核时请按完整转录本编号查阅 RMBase 原表。

查询页和对比页可点击“分享”复制链接，链接只包含查询编号和对比选项。网页版中的个人更新和收藏仅保存在当前浏览器。

网页版的查询助手直接用 SQLite 检索和统计，无需模型密钥。想使用本地 Qwen3 解读功能注释，可运行 Windows 版。

## 在 Windows 上运行

1. 从发行页下载精简版，或克隆此仓库。将文件放到可写的文件夹。[查看发行版](https://github.com/hanson2017ear/GeneLens/releases)
2. 双击 `一键启动.cmd`，浏览器会打开本机网页。运行期间保留命令窗口。
3. 如果使用精简版或克隆的仓库，双击 `下载本地模型.cmd` 安装 Qwen3 0.6B，或双击 `下载增强模型.cmd` 安装 Qwen3 4B。基因检索、修饰统计和报告导出可以直接使用。

完整离线版含两款模型和 Windows 64 位运行环境。在发行页按说明下载并合并各个分卷，然后解压并双击启动脚本。

## 课堂演示

搜索 `TP53`，选择“基因汇总”或某一条转录本，查看当前范围内的修饰类型及位点数。在“基因对比”中选择 TP53 和 BRCA1，可以切换位点数与占比，并向助手追问“哪类修饰的差异最大？”。每项结果附有来源，支持导出 HTML 报告和 CSV 数据表。

- [使用说明与课堂演示](使用说明与课堂演示.txt)
- [TP53 查询报告](GeneLens-TP53查询报告.html)
- [双基因对比报告](GeneLens-双基因对比报告.html)

网页与压缩的 SQLite 数据库位于 `GeneLens/dist/`。用于重建基线的数据表位于 `resources/`，建库脚本为 `build_db.py`。基线整理于 2026 年 12 月 7 日，参考基因组为人类 GRCh38。功能注释来自 NCBI Gene 和 RefSeq，修饰统计来自 RMBase v3.0。启动网页后可在“数据来源”页打开原始记录、数据表和论文。

## 检查与发布

在仓库根目录用 Node.js 20 或更高版本执行 `node resources/check.cjs`，可核对数据库、分享链接、查询结果、统计口径和导出报告。主分支的网页、数据库或测试更新后，GitHub Actions 先运行检查，成功后将 `GeneLens/dist/` 发布到 GitHub Pages。
