![AI Recap · Codex 年度回顾](docs/banner.svg)

<h1 align="center">AI年报生成 · AI Recap</h1>

<p align="center">把这一年和 Codex 的对话，做成一份可以翻页、播放和分享的年报。</p>

<p align="center">
  <a href="https://github.com/cyber-Sain/ai-recap/archive/refs/heads/main.zip"><strong>下载源码</strong></a>　·　
  <a href="docs/guide.md">使用指南</a>　·　
  <a href="docs/guide.md#可选导出-mp4">导出视频</a>　·　
  <a href="references/profile.md">自定义数据</a>
</p>

## 复制这一句给 Codex

在有 Codex 历史记录的电脑上，新开一个对话，粘贴这行文字。

```text
用 https://github.com/cyber-Sain/ai-recap 生成我的 Codex 年度回顾并打开。
```

生成后，浏览器可以离线查看年报，JSON 可以继续编辑。默认不摘录对话原文、不列出工具名称，也不上传报告。

## 你的这一年，会是什么样子？

![虚构示例，从左到右为封面、24 小时分布、工作主题同心图和协作画像](docs/preview.jpg)

| 想知道什么 | 翻到哪里 |
| --- | --- |
| 哪几个月的工作重心变了？ | **工作主题演变** · 每月一圈，点扇区看主题占比。 |
| 最晚的一次对话发生在几点？ | **深夜回声** · 找到凌晨五点前最晚发出消息的时刻。 |
| 你说了几次「继续」？ | **语气档案** · 分开看整句指令和包含这个词的消息。 |
| 哪天用了最多 Token？ | **用量回放** · 对照含缓存和扣除缓存输入后的高峰日。 |
| 想把这一年发给朋友？ | **分享海报** · 保存封面、月份图或年度卡片。 |

上图使用[虚构数据](examples/demo.json)。实际页面取决于本机记录，协作画像仅供娱乐。

## 也可以用终端

**已安装 uv 和 Git**，在想存放年报的目录执行这一行。

```sh
uvx --from git+https://github.com/cyber-Sain/ai-recap ai-recap
```

**已下载源码**，在解压后的项目目录，用 Python 3.11 或以上运行。

```sh
python scripts/run.py
```

打开 `output/` 下的 HTML 即可查看。想先试效果，可以在命令末尾加 `--demo`，这时只使用虚构数据，不读取个人历史。

> [!TIP]
> 想看年度金句和技能清单？加上 `--quotes --include-names`。分享前请检查内容，完整 HTML 包含生成时选取的数据。只想分享一页时，可以直接保存 PNG。

## 更多玩法

- [选择年份、处理压缩日志、了解统计口径](docs/guide.md#记录在哪里)
- [补充每月主线和自己的故事](docs/guide.md#给自己的故事补上细节)
- [导出 1080 × 1920、60 帧的 MP4](docs/guide.md#可选导出-mp4)
- [本地运行测试和查看项目结构](docs/guide.md#开发与检查)
