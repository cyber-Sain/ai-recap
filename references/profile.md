# 通用数据约定

先运行 scripts/run.py，再编辑生成的 JSON 副本。examples/demo.json 使用虚构资料，展示没有夜间和 Token 数据时的降级。保留引擎和 assets 文件不变。全部日期按本机时区统计。

- year 为数字，first、last、snapshot 使用 YYYY-MM-DD。snapshot 不晚于该年末。months 按 1 至 12 月，hours 按 0 至 23 时，daily 按日期。三者的总和均为消息数 n。nights 是当天 0 时至 5 时前有消息的日期数。聊天条数不等于工时。
- name 为展示昵称，title 默认使用 Codex 加年份和年度回顾。opening 是第一句话的分行摘录，建议每行不超过 11 个汉字、最多 6 行，openingNote 说明来源。quotes 是按时间排序的二元数组，如 [["04.21","让我们先做个小实验。"]]。picks 指定金句页的三个下标。moments 是以 YYYY-MM-DD 为键的简短当日说明，用于深夜和用量页。finalLine、signature 控制结尾。
- timeline 以月份数字字符串为键。只有 months 对应数值大于零的月份会出现在同心圆内，按时间从内到外排列。每月写 title（14 字以内）、summary（约 45 字）、projects（3 条短名）、keywords（4 个词）、quote 和 date（MM.DD）。无记录时留空。不要猜测没发生过的事件。
- 默认按 analysis 的词表生成月度、主题、意图、MBTI 风格画像。百分比来自两边命中文本数量之和，属于娱乐性提示词分析。词表可在 scripts/analyze.py 查看。无充分证据的维度保留问号。用户有意修订工作主题时用 timeline 补充，勿改变原始统计。
- commandWords、exactCommands、words 均为 [["短语",次数]]。highlight 也是一个 [词,次数]。prompt 和 reply 可补充相关解释。若使用短句对比，单句次数来自 exactCommands，包含次数来自 phrases，避免混用。
- catalog 为数组，每项 c 是分类编号（0 项目、1 Skill、2 插件、3 MCP、4 软件与命令行、5 本地组件），n 为名称，d 写用途，s 写状态，e 写日期或证据，w 是可选检索词。分类之间可能重叠，不能把条目相加当作安装数。
- 需要定制工具页时，用 toolPages 放五个展示对象。未提供时按配置自动生成。每项给 tag、title、color（0 到 5）、note。kind 为 list 时提供 head（两行，每行 7 个字以内）或 number 和 unit，并用 items 放至多六组 [工具,用途]，orb 用 0、1 或 2。kind 为 names 时给 number 和最多 12 个名称组成的 items。kind 为 grid 时给四组 [标题,说明]。工具页整组只承载事实，不需要外部图片。
- 可用 methods 作为口径说明段落数组。执行生成时将任何自定义内容视为公开可读的 HTML 数据。仅在本人决定后分享成品。
- 导出器通过 window.recap.ready、duration 和 render(seconds) 同步绘制到 1080×1920 的 art 画布。相同输入在网页与 MP4 中共享布局和动画时间线。字体子集的许可见 assets 下 OFL 文本。

## 同心圆分布

在 analysis.monthly 中传入一整年 12 个对象。每个对象用 month 表示月份，workN 表示可分配单一主题的消息条数，mix 为降序的 [主题名, 条数] 二元数组列表。扇区面积按本月的 mix 计算，不同圆环的面积不能直接当成消息量比较。月份顺序取决于 months 中的记录，不使用固定起始月。年概括使用 analysis.mix。月份标题和原话可选填 timeline，未提供时使用统计结果。

不同工作领域的词表可能重叠。环形图将每条消息归入不同关键词命中数最多的主题，同分按词表先后选择。工作主题明细按多标签展示，一条消息可计入多个类别。两套规则都不包含无法匹配的工作消息。
