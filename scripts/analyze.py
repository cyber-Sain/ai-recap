#!/usr/bin/env python3
"""Classify a local Codex year using a fixed bilingual vocabulary; export aggregate counts only."""
import argparse
from collections import Counter
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from datetime import datetime
if __package__:
    from . import extract
else:
    import extract

# Keep the vocabulary visible and editable. Each space-delimited term is a literal.
# Use underscores for an exact phrase containing a space.
TOPICS = {
    '视觉与设计': '设计 视觉 排版 绘图 生图 修图 重绘 图片 照片 图片生成 画面 构图 画布 画板 色彩 配色 色调 颜色 字体 字号 背景 摄影 精修 白底图 质感 纹理 版式 参考图 图标 插画 透明度 字重 样式 分辨率 像素 这张图 一张图 上身图 模特 效果图 局部重绘 图像 美工 海报 主图 示意图 线稿 动画 建模 渲染 立体感 光影 光线 层级 图层 阴影 滤镜 画风 logo UI SVG Photoshop Figma Blender ComfyUI design image images typography layout font illustration photo',
    '工程开发': '代码 编程 编译 开发 函数 组件 前端 后端 数据库 客户端 页面 网页 网站 系统架构 仓库 程序员 脚本 源码 接口 交互 代码库 项目结构 版本号 架构 单元测试 框架 应用程序 报错 日志 提交 合并 分支 依赖 打包 补丁 源文件 算法 小程序 缺陷 原型 调试 GitHub Git SQL HTML CSS Python macOS Java JavaScript TypeScript React Node.js API CLI SDK URL JSON test tests code bug software server frontend backend implement commit merge pull_request repository refactor patch function app web website feature debug',
    '工具与自动化': '工具 软件 安装 卸载 配置 插件 技能 模型 环境 自动化 自动执行 批量 定时 定期 运行环境 驱动 桌面 快捷方式 采集 爬虫 浏览器 下载器 智能体 工作流 任务计划 接入 指令 提示词 自动生成 自动更新 智能助手 调用 助手 终端 飞书 CLI MCP Codex ChatGPT GPT Claude Gemini AI Skill Skills RPA Agent Agents LoRA API workflow automation install tool plugin tools configure prompt model',
    '品牌与营销': '品牌 营销 活动 运营 竞品 投放 推广 广告 直播 选题 账号 内容策划 社媒 短视频 小红书 抖音 淘宝 天猫 跨境 达人 千川 种草 博主 用户画像 用户增长 流量 店铺 电商 客群 受众 受众群体 转化 话术 带货 互动 独立站 关键词 品牌名 命名 渠道 TikTok Instagram SEO campaign brand marketing promotion sales retail ecommerce',
    '商品与供应链': '商品 产品 定价 选品 货盘 货号 详情页 商详 链接上架 上架 打样 款式 单款 服装 上衣 外套 针织 配件 戒指 饰品 项链 手链 珠宝 耳饰 包装 版型 材质 面料 纱线 供应商 供应链 工厂 订单 跟单 库存 采购 发货 质检 仓库 退货 销售 进销存 售后 对账 返修 样品 补货 生产线 SKU SPU product inventory shipment supplier catalog order warehouse packaging',
    '数据与分析': '数据 数据集 仪表盘 看板 图表 可视化 数量 转化率 统计 趋势 样本 公式 函数 分析 计算 汇总 排名 日报 复盘 月报 报表 透视表 明细 流水 核算 成本 预算 毛利 利润 客单价 业绩 推荐指数 筛选 转换率 单价 价格 交易量 增长 预测 数据库 Excel SQL CSV KPI ROI data analysis chart metrics dashboard statistics pivot spreadsheet analytics',
    '文档与知识': '资料 文档 文案 文章 文本 内容库 资料库 知识库 说明书 教程 手册 指南 说明文档 说明文件 翻译 笔记 提纲 大纲 读书 记录 报告 撰写 论文 排期表 提案 档案 素材库 归档 词库 表格 清单 演示文稿 演讲稿 合同 索引 文件夹 目录 电子书 排印 Markdown PDF Word Excel PPT README docs documentation write document summarize translate presentation report notes',
    '音视频创作': '视频 镜头 脚本 片段 运镜 口播 旁白 动画 拍摄 剪辑 录音 录屏 屏幕录制 配音 声音 音乐 音色 语音 音频 字幕 片头 广告片 宣传片 短剧 画外音 剧本 时间轴 逐帧 成片 拟音 转写 音效 节奏 音量 转场 分镜 原声 海报 Blender FFmpeg TTS video timeline subtitle sound voice motion film animation music audio rendering',
    '部署与运维': '服务器 运维 网络 网速 系统 硬盘 显卡 存储 内存 系统盘 备份 恢复 空间 占用 电脑 迁移 延迟 连接 访问 部署 更新版本 端口 远程 日志 环境变量 节点 服务端 云端 域名 测速 客户端 云服务 存储空间 缓存 权限 监控 数据库 代理 安全 重启 负载 兼容性 路由 崩溃 死机 系统盘 跨平台 SSH VPS SSD GPU CPU DNS Docker Linux Windows server deploy cloud deployment network latency backup restore security configuration migration',
    '项目与协作': '协作 工作台 交付 排期 阶段 项目 项目管理 团队 任务 进度 看板 指派 分工 流程 对接 需求 计划 会议 同步 通知 进展 交接 检查点 通过 验收 审核 审批 管理 时间表 步骤 效率 多维表格 管理系统 飞书 方案 验证 反馈 工作区 对话框 子对话 ERP SOP CRM project team workflow meeting review roadmap delivery launch plan progress collaboration',
    '学习与研究': '学习 研究 知识点 课堂 课程 教材 单词 词汇 作文 笔记 听写 背单词 练习 雅思 口语 听力 外语 英语 阅读 课件 教程 老师 翻译 例子 练习题 调研 行业报告 论文 文献 对标 参考资料 资料来源 搜集 搜索 检索 评估 原理 用法 区别 对比 分析一下 怎么理解 为什么 什么意思 帮我理解 教我 IELTS learn learning lesson course research tutorial explain compare investigate study why how_to',
}
INTENTS = {
    '制作与生成': '生成 写一个 写一份 写一下 制作 帮我做 做个 做一 新建 创建 建立 设计 画一个 画一张 生图 出图 建模 开发 搭建 做出来 构建 提供一个 生成一下 写代码 配一份 编辑一个 实现 produce create write make build generate draft design implement add',
    '修改与打磨': '修改 调整 重新 再来 重做 改成 更换 优化 换成 增加 去掉 删除 删掉 放大 缩小 换个 更新一下 改一下 修正 再做 细一点 不够 太大 太小 完善 不对 还是不 不喜欢 重绘 版本 替换 迭代 提升 简化 edit change update revise replace remove adjust improve optimize refine rewrite',
    '诊断与检查': '检查 验证 复核 核验 调试 测试 核对 对照 审查 看一下 看下 评估 问题 失败 报错 卡住 无法 异常 不行 没反应 为什么 排查 修复 解决 恢复 review verify check inspect debug test fix diagnose broken why issue error troubleshoot',
    '查找与理解': '搜索 查找 查询 找一下 检索 搜一下 抓取 采集 读取 研究 调研 了解 获取 看看 筛选 搜集 解释 介绍 什么 哪些 怎么 如何 教我 读取一下 理解 帮我找 参考 对标 find search look_up explain read compare show how what where which research',
    '执行与推进': '继续 开始 执行 运行 处理 试一下 你来 接管 完成 按照 按这 通过 下一张 下一个 进行 下一步 直接 先做 帮我把 确认 做完 启动 推进 已授权 同意 可以的 continue proceed next go_ahead run execute start finish approve',
    '整理与分析': '整理 规划 计划 分析 统计 分类 计算 归纳 汇总 总结 复盘 梳理 方案 建议 优先级 拆解 评估 比较 对比 推测 思路 判断 逻辑 核算 表格 列表 列给我 提取 规则 plan organize analyse analyze compare summarize evaluate list outline',
    '安装与交付': '安装 下载 连接 接入 发布 上线 上架 部署 交付 打包 导出 整合 保存 上传 配置 发给我 同步 移动到 安装包 链接 拷贝 复制 发我 导入 交接 集成 分享 卸载 install configure publish deploy export import upload download integrate share deliver package release',
    '设限与纠偏': '不要 不能 别再 暂停 一定要 请勿 不需要 不用 不允许 只需要 只能 保留 先别 先不 停止 恢复原 限制 尽量 不要动 不修改 不写入 拒绝 撤销 取消 只读 必须 不得 禁止 严格 锁定 确认后 不改 保持不变 only avoid never preserve stop cancel keep_without',
}

AXES = [
    ('EI','协作同步','独立推进',
     '团队 同事 共享 分享 同步 移交 交接 沟通 讨论 一起 协作 分工 会议 对接 发送给 发布 合作 反馈 群里 通知 一起看 team share publish collaborate feedback meeting discuss',
     '本地 离线 单独 自己 个人 独立 我先 先给我 只给我 我看一下 先看一下 私有 单机 本机 先试 我来 我自己 不发布 不外发 先不发 local offline private myself solo on_my_own'),
    ('SN','细节校准','方向构想',
     '位置 对齐 尺寸 大小 精确 准确 一样 一致 颜色 色差 字号 像素 材质 纹理 具体 逐条 每一 细节 参数 格式 分辨率 行距 逐帧 边距 原样 字段 对照 表头 明细 比例 保持 还原 误差 字体 路径 数量 exact size details pixels format font spacing alignment precise specific',
     '方向 创意 整体 全局 规划 灵感 战略 概念 想法 未来 风格 思路 趋势 可能性 框架 延伸 长期 体系 构想 设想 如果 如何才能 你觉得 假设 策略 顶层 目标 创新 愿景 参考 按照你的想法 concept vision imagine brainstorm idea strategy roadmap future explore'),
    ('TF','证据检验','体验感受',
     '核算 计算 验证 测试 数据 逻辑 原因 依据 证据 指标 核对 对比 分析 统计 性能 效率 检查 准确率 排查 算一下 实测 评估 正确 规则 校验 审查 公式 真实运行 是否可行 取舍 verify evidence test measure check evaluate calculate data logic performance compare',
     '用户体验 体验 感觉 质感 喜欢 希望 看不懂 好看 舒服 漂亮 情感 真实感 自然 交流感 氛围 视觉 情绪 生动 审美 有趣 故事 人性化 直观 美感 高级感 风格 观众 心情 易懂 友好 打动 feel natural beautiful intuitive tone empathy audience experience prefer enjoy'),
    ('JP','计划收尾','开放试验',
     '按照 标准 完成 确认 规则 严格 计划 先后 顺序 固定 规范 步骤 逐个 交付 一定 要求 必须 不要 保持 验收 最终 正式版 排期 截止 先做 优先 执行 清单 限制 锁定 通过 任务 plan follow exactly confirm must deadline finish checklist require final',
     '试一下 试试 看看 比如 可以吗 能不能 再来 多种 方向 或者 如果 多几个 你觉得 还有哪些 想法 有什么 先看看 评价 各种 几个 不一定 其他 选择 建议 方案 多版 再试 可能 参考 探索 有没有 尝试 try experiment maybe options explore alternative suggest what_if'),
]
NAMES = {
    'ISTJ':'流程校准师','ISFJ':'细节守护者','INFJ':'体验策划人','INTJ':'系统设计师',
    'ISTP':'动手排障员','ISFP':'手感实验家','INFP':'创意收藏家','INTP':'原型研究员',
    'ESTP':'现场试验家','ESFP':'灵感分享者','ENFP':'创意发起人','ENTP':'点子测试员',
    'ESTJ':'执行调度员','ESFJ':'协作组织者','ENFJ':'体验导演','ENTJ':'项目指挥家',
}


def terms(source):
    return tuple(dict.fromkeys(w.replace('_',' ') for w in source.split()))


def build_matcher():
    # One regular expression handles all terms sharing a starting character.
    # Match by substring in Chinese; use ASCII word boundaries for English.
    strings = [*TOPICS.values(),*INTENTS.values(),*(items for ax in AXES for items in ax[3:])]
    groups = {}
    for source in strings:
        for phrase in terms(source):
            groups.setdefault(phrase[0].lower(),{})[phrase.lower()] = phrase
    return groups


LEXICON = build_matcher()


def matches(text):
    text = text.lower()
    result = set()
    for prefix in set(text).intersection(LEXICON):
        for needle,word in LEXICON[prefix].items():
            if needle in text and (not needle.isascii() or
                    re.search(r'(?<![a-z0-9])'+re.escape(needle)+r'(?![a-z0-9])',text)):
                result.add(word)
    return result


def normalize(raw):
    text = extract.clean(raw)
    if text.startswith('<send_user_message_question_reply>'):
        try:
            text = ' '.join(str(x.get('answer') or '') for x in
                            json.loads(text.split('>',1)[1].split('</send_')[0]))
        except (ValueError,IndexError,TypeError,AttributeError):
            return ''
    # Ignore attachment paths, URL metadata, code pastes and UI-only tags.
    text = re.sub(r'(?is)\x60{3}.*?\x60{3}|https?://[^\s]+|[a-z]:[\\/][^\n]*|<[^>]{1,250}>', ' ', text)
    return text.strip() if re.search(r'[A-Za-z0-9\u3400-\u9fff]', text) else ''


class Features(extract.History):
    def __init__(self,home,until):
        super().__init__(home,fast=True,until=until)
        self.hits = {}

    def add(self, thread, turn, stamp, raw, source):
        super().add(thread,turn,stamp,raw,source)
        text = extract.message_text(raw).strip()
        digest = hashlib.blake2s(text.encode('utf-8','replace'), digest_size=16).digest()
        key = (turn or (thread,stamp),digest)
        row = self.messages.get(key)
        if row is None or row[0] != extract.localtime(stamp):
            return
        body = normalize(text)
        self.hits[key] = None if not body else matches(body)


def ranked(counter,limit):
    return [[w,n] for w,n in sorted(counter.items(),key=lambda kv:-kv[1])[:limit] if n]


def classify(rows,groups):
    items = []
    for label,source in groups.items():
        vocab = terms(source)
        group = set(vocab)
        n = sum(not group.isdisjoint(row) for row in rows)
        if n:
            counts = Counter({w:sum(w in r for r in rows) for w in vocab})
            items.append(dict(name=label,n=n,terms=ranked(counts,6)))
    return sorted(items,key=lambda item:-item['n'])


TOPIC_TERMS = {label: frozenset(terms(words)) for label, words in TOPICS.items()}
MIX_NOTE = ('每条消息只计入命中不同关键词最多的一个主题，同分按词表顺序取首项。'
            '占比以当月或全年命中工作主题的消息数为分母，不含未分类消息。')


def topic_mix(rows):
    """Assign a single primary topic per classified message. Preserve vocabulary order on ties."""
    counts = Counter(dict.fromkeys(TOPIC_TERMS, 0))
    for row in rows:
        primary, score = None, 0
        for label, vocabulary in TOPIC_TERMS.items():
            overlap = len(vocabulary.intersection(row))
            if overlap > score:
                primary, score = label, overlap
        if primary is not None:
            counts[primary] += 1
    return counts


def frequent(rows):
    vocab = dict.fromkeys(word for v in TOPICS.values() for word in terms(v))
    counts = Counter({w:sum(w in row for row in rows) for w in vocab})
    return ranked(counts,24)


def portrait(rows):
    axes=[]
    names=[]
    for pair,left,right,aa,bb in AXES:
        sides=[]
        for source in (aa,bb):
            vocab = terms(source)
            group = set(vocab)
            value = sum(not group.isdisjoint(row) for row in rows)
            counts = Counter({w:sum(w in row for row in rows) for w in vocab})
            example = [w for w,n in ranked(counts,4)] or list(vocab[:3])
            sides.append((value,example))
        (a,examplesA),(b,examplesB)=sides
        pct=round(100*a/(a+b)) if a+b else None
        letter='?' if a==b or a+b<4 or pct==50 else pair[int(a<b)]
        if letter!='?':
            names.append(left if a>b else right)
        axes.append(dict(pair=pair,letter=letter,left=left,right=right,a=a,b=b,pctA=pct,
                         pctB=None if pct is None else 100-pct,examplesA=examplesA,examplesB=examplesB))
    code=''.join(axis['letter'] for axis in axes)
    summary=('提问里更常见的线索是'+'、'.join(names)+'。' if names
             else '目前的工作提示词还不足以区分四组偏好。')
    return dict(type=code,tag=NAMES.get(code,'开放型搭档'),summary=summary,axes=axes,
                note='趣味对话画像，非心理测评。仅分析命中工作主题的提示词。每侧每条消息至多计一次，同条可计两侧。百分比按两侧次数之和计算；合计不足四次或取整后持平时标为问号。')


def analyze(data, home, until=None):
    cutoff = until or (data.get('snapshot','')+'T23:59:59.999999' if data.get('snapshot') else None)
    h=Features(home,cutoff)
    h.load()
    notices={s for s in h.notes if not s.startswith('快速模式')}
    rows = [(v[0],h.hits.get(k)) for k,v in h.messages.items() if v[0].year==data['year']]
    if not rows:
        raise ValueError('未找到该年可用的数据，请检查年份、目录和截止时间。')
    if len(rows)!=data.get('n'):
        notices.add('当前扫描与基础报告的消息数不同，建议统一数据目录和截止时间后重新生成。')
    valid=[(d,r) for d,r in rows if r is not None]
    hits=[r for _,r in valid]
    vocab=set(w for v in TOPICS.values() for w in terms(v))
    work=[r for r in hits if not vocab.isdisjoint(r)]
    monthly=[]
    annual=Counter(dict.fromkeys(TOPIC_TERMS,0))
    for m in range(1,13):
        chunk=[r for d,r in valid if d.month==m]
        mix=topic_mix(chunk)
        annual.update(mix)
        topic=classify(chunk,TOPICS)[:1]
        intent=classify(chunk,INTENTS)[:1]
        monthly.append(dict(month=m,n=len(chunk),workN=sum(mix.values()),mix=ranked(mix,len(TOPICS)),
                            topic=topic[0]['name'] if topic else '',
                            topicN=topic[0]['n'] if topic else 0,keywords=frequent(chunk)[:8],
                            intent=intent[0]['name'] if intent else '',intentN=intent[0]['n'] if intent else 0))
    assert sum(annual.values()) == len(work)
    return dict(n=len(hits),total=len(rows),workN=len(work),topics=classify(hits,TOPICS),
                mix=ranked(annual,len(TOPICS)),mixNote=MIX_NOTE,
                intents=classify(hits,INTENTS),keywords=frequent(hits),monthly=monthly,
                mbti=portrait(work),notes=sorted(notices)+[
                '按固定中英文词表匹配，条数代表提及该线索的文字消息。主题和意图可重叠，未命中的记录不硬性归类。',
                '每月取提及条数最多的主题或意图。次数并列时按词表先后顺序。关键词每条消息每词最多计一次。'])


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--home',type=Path,default=Path(os.getenv('CODEX_HOME') or Path.home()/'.codex'))
    ap.add_argument('--profile',required=True,type=Path)
    ap.add_argument('--output',required=True,type=Path)
    ap.add_argument('--until',help='ISO time of last message, in local time unless offset is given')
    args=ap.parse_args()
    source=args.profile.expanduser()
    target=args.output.expanduser()
    if target.exists() or target.is_symlink() or target.suffix.lower()!='.json':
        raise ValueError('请选择尚未存在的 JSON 输出文件。')
    data=json.loads(source.read_text(encoding='utf-8-sig'))
    if not isinstance(data,dict) or not isinstance(data.get('year'),int):
        raise ValueError('请输入由 extract.py 生成的年报 JSON。')
    data['analysis']=a=analyze(data,args.home.expanduser(),args.until)
    assert sum(m['n'] for m in a['monthly'])==a['n']
    with target.open('x',encoding='utf8') as f:
        f.write(json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
    print(a['n'],'条文字消息',a['workN'],'条命中工作主题','协作画像',a['mbti']['type'])


if __name__=='__main__':
    try:
        main()
    except (ValueError,OSError) as e:
        print('无法生成分析。',str(e) if isinstance(e,ValueError) else type(e).__name__,file=sys.stderr)
        sys.exit(1)
