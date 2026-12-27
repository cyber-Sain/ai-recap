# AI年报生成 · AI Recap

哪一个月最忙？凌晨四点还在讨论什么？你常说的「继续」，今年一共出现了多少次？

把本机可读的 Codex 历史做成一份可翻页的年度报告。桌面上用方向键，手机上滑动，也可以直接播放整段动画。HTML 内嵌字体、图形和报告数据，生成后可以断网打开。默认没有配乐和人声。

![用虚构数据生成的 Codex 年度回顾预览](docs/preview.jpg)

## 让 Codex 帮你生成

[下载源码 ZIP](https://github.com/cyber-Sain/ai-recap/archive/refs/heads/main.zip)，解压后用 Codex 打开项目目录，复制下面这段话。使用默认命令时，报告只统计数据，不摘录对话原文。

> 请先阅读这个仓库的 README，用这里的原版动画和交互模板，生成我的 Codex 年度回顾。只读本机当年的可用记录，按月整理工作主题、提示词、常用指令、深夜时刻、技能和插件，解释 Token 峰值和缓存的区别。先生成可以离线打开的 HTML 并核对数据。有未覆盖的记录请告诉我。成品只保存在本地，不要提交到仓库。

需要摘录年度金句时可以另加 `--quotes`，也可以按下面的说明导出竖屏视频。

## 先看演示

在 GitHub 选择 **Code → Download ZIP** 并解压，或用 Git 克隆本仓库。进入包含 `scripts` 和 `assets` 的仓库根目录。准备 **Python 3.11 或以上**，演示不需要其他依赖。

```sh
python scripts/run.py --demo
```

双击 `output/Codex2025年度回顾-DEMO.html`。示例全部使用 [虚构数据](examples/demo.json)，无需安装 Codex，演示模式也不会扫描会话。Windows 可以用 `py -3.11`，macOS 或 Linux 通常使用 `python3`。

- **选月份**。左侧同心圆只显示有记录的月份，最早的月份在内圈，最后一个月在外圈，扇区表示该月不同工作主题的占比。点选色块能查该主题的条数、占比和当月记录。月份始终同时可见。
- **翻档案**。从目录查看主题、工具、常用短句、日期和统计口径。部分能力在没有对应数据时会简化展示。
- **存海报**。点「分享」，选本页、封面或年度海报，保存为 PNG。使用系统分享前请先检查画面。

## 生成自己的年报

只看本地当年汇总，运行以下命令。

```sh
python scripts/run.py
```

要查看指定年份、修改显示昵称或指定存放目录，可以这样运行。

```sh
python scripts/run.py --year 2025 --name "小海" --output output/2025
```

生成的 HTML 可以单独打开，旁边的 JSON 可用于后续编辑。程序不覆盖同名输出。重新生成时可换用 `--output output/2025-v2`。

### 记录在哪里

默认使用环境变量 `CODEX_HOME`，未设置时读取当前用户主目录下的 `.codex`。可以将 `--home` 指向自己的 Codex 数据根目录，不要选某一个会话文件。原目录和归档目录都支持。无需搬动正在使用的会话或数据库。

| 参数 | 效果 |
|---|---|
| `--home "数据目录"` | 指定含会话日志、历史库或命令行历史文件的本地目录 |
| `--year 2025` | 只统计设备本地时间 2025 年的消息 |
| `--until 2025-11-30` | 截止到这一天结束。也可写成 `2025-11-30T19:30:00` |
| `--fast` | 不汇总 Token。适合先预览消息统计 |
| `--quotes` | 允许选择简短用户原话。请逐条复核 |
| `--include-names` | 在工具数量之外加入初步筛选的技能和插件标识 |
| `--audio "music.wav"` | 嵌入有权使用的 WAV、M4A 或 MP3，文件体积会相应增大 |
| `--profile "my.json"` | 用已整理的 JSON 生成新版，不读取本机历史 |
| `--video` | HTML、JSON 生成后另行导出 MP4，需要下文列出的可选依赖 |

**压缩日志**。若目录中有 `.jsonl.zst`，Python 3.14 及以上优先使用内置的 `compression.zstd`。Python 3.11 至 3.13 可在独立虚拟环境中安装以下依赖，然后再运行报告命令。

```sh
python -m pip install -r requirements-zstd.txt
```

### 数据和隐私

生成器在本地处理数据，以只读模式查询可用的 SQLite 历史库，并按需读取 `sessions` 和 `archived_sessions` 下的日志。已有数据库记录的会话优先采用数据库里的用户消息，避免再算一次。没有读取到任何消息时会尝试旧版 `history.jsonl`。来源缺失、数据库不兼容或压缩日志无法读取时，请检查终端和年报里的说明。没有本地记录的对话无法补齐。

- 使用设备本地时区分组，凌晨 0 点到 5 点前有消息的日期计入深夜。消息数、活跃日都不能换算成工时。
- 按可核对的分次用量统计 Token。缓存命中包含在总量里，剔除缓存后的峰值单独计算。没有分次记录时不推算费用或消耗。
- 圆环按每条消息命中不同词最多的主题计一次，平手按词表顺序归类。扇区分母仅包含可归类的消息。主题明细允许一条消息命中多项，统计规则见 [分析脚本](scripts/analyze.py)。
- 技能与插件反映制作当天能看到的配置。历史年份也可能显示今天的工具清单。安装日期、项目成果和停用状态需根据自己的文件另行核对。
- 协作画像来自提示词用词倾向，只供娱乐。线索不足会保留问号。

**请先复核，再分享。** 默认不摘录原话，不显示技能和插件名称。开启这些选项后，初筛仍可能遗漏人名、业务信息和敏感文字。HTML 包含完整报告数据与所选音频，即使某一页没显示这些内容，收到文件的人仍可读取。只想分享一张图时，优先使用 PNG。请勿把自己的会话库、配置、JSON、年报或音频提交到仓库。

## 给自己的故事补上细节

将生成的 JSON 复制一份，例如 `output/my-story.json`。用支持 UTF-8 的文本编辑器修改副本，保留基础统计和分析字段。可先从一个月写起，下面是 `timeline` 字段的示例。

```json
{
  "timeline": {
    "6": {
      "title": "让潮汐有了颜色",
      "summary": "第一次把海边记录画成曲线，又把它做成了可以滑动的日历。",
      "projects": ["潮汐图", "观察日历", "离线地图"],
      "keywords": ["海边", "曲线", "颜色", "日历"],
      "quote": "我能给海浪做个动画吗",
      "date": "06.14"
    }
  }
}
```

示例只展示字段结构。把内容替换为自己的记录，原话要核对日期和文字。还可以补充 `opening`、`moments`、`quotes`、`catalog` 和 `toolPages`。完整约定见 [数据模板说明](references/profile.md)。

```sh
python scripts/run.py --profile output/my-story.json --output output/story
```

## 可选导出 MP4

需要带 `libx264` 的 FFmpeg、Python Playwright 和兼容的 Chromium。FFmpeg 放进系统 PATH，或通过 `--ffmpeg` 指向可执行文件。建议使用虚拟环境，先装视频依赖。

```sh
python -m pip install -r requirements-video.txt
python -m playwright install chromium
```

如果已有 Chrome 或 Edge，可跳过第二条安装命令，在导出时用 `--browser "浏览器可执行文件路径"`。只使用隔离的临时浏览器环境。安装依赖可能需要联网，逐帧导出本身离线运行。

**先试两秒。** 下例使用演示步骤生成的 HTML。也可换成自己的 HTML，输出目录要提前存在。

```sh
python scripts/render_video.py --html "output/Codex2025年度回顾-DEMO.html" --output output/preview.mp4 --start 0 --end 2
```

**从现有 HTML 导出完整视频。** 默认 1080 × 1920、60 fps、H.264，无人声、无音轨。逐帧渲染可能耗时较长，想先快速查看可加 `--fps 30`。支持 NVIDIA 编码器且 FFmpeg 包含 `h264_nvenc` 时可试 `--nvenc`。

```sh
python scripts/render_video.py --html "output/Codex2025年度回顾-DEMO.html" --output output/recap.mp4
```

**一次生成自己的网页和配乐视频。** 请把音频路径换成自己有权使用的文件。

```sh
python scripts/run.py --year 2025 --output output/film --video --audio "music.wav"
```

单独调用 `render_video.py` 时，如需音轨，也要传入 `--audio`。导出器不会自动提取网页中嵌入的音频。音频从时间线开头对齐，长了会裁剪，短了会补静音。若视频导出失败，已生成的网页和 JSON 可以继续使用。

## 开发与检查

在仓库根目录运行离线测试。测试仅使用虚构会话、临时数据库和演示数据。

```sh
python -m unittest discover -s tests -v
```

- `scripts/extract.py` 读取历史、过滤和汇总。
- `scripts/analyze.py` 计算主题、时间分布和协作画像。
- `scripts/build.py` 将报告、字体、图形与交互脚本编译进单文件 HTML。
- `scripts/render_video.py` 按画布时间线逐帧输出视频。
- `assets/` 包含网页、图形与字体资源。中文正文、时间、页码和界面内嵌 [思源黑体简体中文可变字体](https://github.com/adobe-fonts/source-han-sans/tree/release/Variable/WOFF2/TTF/Subset)，大号英文和数字使用 Archivo Black。两款字体的授权说明随资源保留。
