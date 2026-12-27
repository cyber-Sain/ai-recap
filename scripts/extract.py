#!/usr/bin/env python3
"""Read local Codex history and emit annual aggregates as JSON. No network or database writes."""
import argparse
from collections import Counter
from contextlib import closing
from datetime import datetime, timedelta
import hashlib
import io
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tomllib

try:
    from compression import zstd
except ImportError:
    try:
        import zstandard as zstd
    except ImportError:
        zstd = None

PHRASES = ('继续', '卡住了', '你来', '通过', '下一张', '帮我', '试一下', '为什么', '优化', '检查', '从头开始',
           '再来一次', '部署', '做一个', '整理', '测试', '运行', '设计', '导出', '安装',
           'please', 'fix', 'test', 'review', 'build', 'ship', 'next')
EXACT = ('继续', '继续处理', '继续任务', '通过，下一张', '通过', '已授权', '已登录', '可以',
         '确认', '开始吧', '继续执行', '好的', '这版通过，下一张', '好了', '再来一次', '下一张',
         '卡住了？', '卡住了吗', '卡住了', '卡住了吗？', '还在跑吗', '还在运行吗',
         '压缩上下文', '这个界面', '先暂停', '先停一下', '可以的', '重试', '开始执行',
         'continue', 'go ahead', 'yes', 'try again', 'run tests', 'proceed')
COMMANDS = ('继续', '优化', '确认', '帮我', '检查', '修改', '生成', '安装', '通过', '测试',
            '删除', '搜索', '打开', '读取', '更新', '设计', '调整', '分析', '执行', '你来',
            '部署', '开发', '实现', '看一下', '不要', '整理', '导出', '创建', '配置', '修复',
            '运行', '验证', '帮忙', '下载', '重做', '选择', '拆解', '打包', '审查', '对比',
            '继续处理', '帮我看看', '替换', '保存', '完成', '添加', '改成', '调用', '查看',
            '使用', '制作', '搭建', '处理', '研究', '复盘', '做一个', '重启', '导入', '规划',
            '建议', '汇总', '重写', '尝试', '查一下', '记录', '写入', '复制', '重新', '增加',
            '描述', '学习', '命名', '开始', '评估', '上传', '对照', '改一下', '发给我',
            '回退', '链接', '排版', '移除', '验证', '统计', '筛选', '暂停', '设置',
            'review', 'fix', 'check', 'continue', 'update', 'test', 'build', 'open', 'deploy',
            'implement', 'verify', 'create', 'run', 'show', 'edit', 'install', 'write')
COMMANDS = tuple(dict.fromkeys(COMMANDS))
WORDS = tuple(dict.fromkeys(PHRASES + COMMANDS))
SKIP = {'subagent','automation','guardian_review','exec','review'}
MAX_LINE = 16 * 1024**2


def latest(home, stem):
    files = [p for p in home.glob(stem+'_*.sqlite')
             if p.stem[len(stem)+1:].isdigit() and p.is_file()]
    return max(files, key=lambda p: int(p.stem[len(stem)+1:]), default=None)


def reader(p):
    db = sqlite3.connect(p.resolve().as_uri()+'?mode=ro', uri=True, timeout=1.5)
    db.execute('PRAGMA query_only=ON')
    db.row_factory = sqlite3.Row
    return closing(db)


def background(row):
    src = row.get('source') or ''
    return (row.get('thread_source') in SKIP or isinstance(src, dict)
            or str(src).strip() in SKIP or str(src).lstrip().startswith('{"subagent"'))


def message_text(payload):
    if isinstance(payload, str):
        return payload
    if isinstance(payload, list):
        return ' '.join(s.get('text') or '' for s in payload
                        if isinstance(s, dict) and isinstance(s.get('text'), str))
    return ''


def localtime(stamp):
    if isinstance(stamp, str) and stamp.isdigit():
        stamp = int(stamp)
    if isinstance(stamp, (int,float)):
        return datetime.fromtimestamp(stamp / 1000 if stamp > 1e11 else stamp)
    return datetime.fromisoformat(stamp).astimezone().replace(tzinfo=None)


def clean(text):
    text = re.split('## My request(?: for Codex)?:', text)[-1]
    return re.sub(r'<in-app-browser-context[\s\S]*?</in-app-browser-context>|<response-annotations[\s\S]*?</response-annotations>', '', text).strip()


def inventory(home, notes, reveal):
    def names(entries):
        if not reveal:
            return []
        return sorted({x for x in entries if re.fullmatch(r'[A-Za-z0-9._-]{1,72}',x)
                and not re.search(r'(?i)(^sk-|token|secret|passwd|password|api[-_]?key|^ghp_|^gho_|[0-9]{9,}|[a-f0-9]{20,})',x)})
    skills,enabled = set(),set()

    roots = [home/'skills']
    actual = Path(os.environ.get('CODEX_HOME') or Path.home()/'.codex').expanduser()
    if home.resolve() == actual.resolve():
        roots.append(Path.home()/'.agents'/'skills')
    try:
        skills = {x.parent.name for root in roots for x in root.glob('*/SKILL.md')
                  if not x.parent.name.startswith('.') and x.is_file()}
        nskills = len(skills) if any(root.is_dir() for root in roots) else None
    except OSError:
        nskills = None
        notes.add('未能完整读取技能目录。')
    plugins = None
    if (home/'config.toml').is_file():
        try:
            with (home/'config.toml').open('rb') as f:
                cfg = tomllib.load(f)
            enabled = {k for k,v in cfg.get('plugins',{}).items()
                       if isinstance(v,dict) and v.get('enabled') is True}
            plugins = len(enabled)
        except (OSError, ValueError, AttributeError):
            notes.add('插件配置不可用。')
    return nskills,plugins,names(skills),names([k.split("@")[0] for k in enabled])


class History:
    def __init__(self, home, fast=False, until=None, reveal=False):
        self.home, self.fast = home, fast
        self.blocked, self.covered, self.notes = set(), set(), set()
        self.messages, self.tokens = {}, {}
        self.bad, self.zmissing = 0, 0
        self.local_limit = min(datetime.now(), localtime(until)) if until else datetime.now()
        self.reveal = reveal

    def add(self, thread, turn, stamp, raw, source):
        text = message_text(raw).strip()
        if text.startswith(('<heartbeat','<codex_delegation','<subagent_',
                            '# AGENTS.md instructions','<environment_context>',
                            '<recommended_plugins>','<permissions instructions>','<turn_aborted>')):
            return
        if not text and not raw and source != 'db':
            return
        d = localtime(stamp)
        if d > self.local_limit:
            return
        digest = hashlib.blake2s(text.encode('utf-8','replace'), digest_size=16).digest()
        key = (turn or (thread, stamp), digest)
        if key in self.messages and self.messages[key][0] <= d:
            return
        t = clean(text).lower()
        if t.startswith('<send_user_message_question_reply>'):
            try:
                t = ' '.join(v.get('answer','') for v in json.loads(text.split('>',1)[1].split('</send_')[0]))
            except (ValueError,IndexError,TypeError,AttributeError):
                t = ''
        hits = tuple(w for w in WORDS if (w in t if not w.isascii()
                     else re.search(r'\b'+w+r'\b',t)))
        self.messages[key] = (d,thread,hits,t if t in EXACT else "")
        return key

    def sqlite(self):
        p = latest(self.home, 'state')
        if p:
            try:
                with reader(p) as db:
                    cols = {r[1] for r in db.execute('pragma table_info(threads)')}
                    if "id" not in cols:
                        raise sqlite3.DatabaseError("Unrecognized threads schema")
                    names = ','.join(sorted(cols & {'id','thread_source','source'}))
                    for r in db.execute('SELECT '+names+' FROM threads'):
                        if background(dict(r)):
                            self.blocked.add(r['id'])
            except (sqlite3.Error, IndexError, OSError):
                self.notes.add('会话来源索引不可用，可能包含后台任务。')
        else:
            self.notes.add('没有来源索引，只能按日志中可见的来源过滤后台任务。')
        p = latest(self.home,'thread_history')
        if not p:
            return
        try:
            with reader(p) as db:
                for r in db.execute("SELECT thread_id,turn_id,created_at_ms,item_json "
                                    "FROM thread_items WHERE item_type='userMessage'"):
                    tid = r['thread_id']
                    if tid in self.blocked:
                        continue
                    try:
                        self.add(tid,r['turn_id'],r['created_at_ms'],
                                 json.loads(r['item_json']).get('content'),'db')
                        self.covered.add(tid)
                    except (ValueError, TypeError, AttributeError, OSError, OverflowError):
                        self.bad += 1
        except (sqlite3.Error,OSError):
            self.covered.clear()
            self.messages.clear()
            self.notes.add('无法完整读取历史库，已切换到会话日志。')

    def lines(self, f, just_tokens):
        while True:
            line = f.readline(MAX_LINE)
            if not line:
                return
            if len(line) == MAX_LINE and not line.endswith(b'\n'):
                head = line[:520]
                important = b'"token_count"' in head or b'"task_started"' in head
                if not just_tokens and (b'"user_message"' in head or b'"user"' in head):
                    important = True
                while line and not line.endswith(b'\n'):
                    line = f.readline(MAX_LINE)
                self.bad += int(important)
                continue
            head = line[:520]
            if just_tokens and b'"token_count"' not in head and b'"task_started"' not in head and b'"session_meta"' not in head:
                continue
            if not any(v in head for v in (b'"session_meta"', b'"event_msg"', b'"response_item"')):
                continue
            if not any(v in head for v in (b'"session_meta"', b'"task_started"',
                            b'"user_message"',b'"token_count"',b'"user"')):
                continue
            try:
                j = json.loads(line)
                if isinstance(j,dict) and isinstance(j.get('payload'),dict):
                    yield j.get('type'),j['payload'],j.get('timestamp')
            except (ValueError,RecursionError):
                self.bad += 1

    def scan(self, f, tid):
        turn, prev, has_event = None, None, False
        fallback = []
        for typ,p,stamp in self.lines(f,tid in self.covered):
            try:
                if typ == 'session_meta':
                    tid = p.get('id') or tid
                    if tid in self.blocked or background(p) or (self.fast and tid in self.covered):
                        return
                    continue
                k = p.get('type')
                if typ == 'event_msg' and k == 'task_started':
                    turn = p.get('turn_id')
                elif typ == 'event_msg' and k == 'token_count' and not self.fast:
                    info = p.get('info') or {}
                    u = info.get('last_token_usage') or {}
                    total = (info.get('total_token_usage') or {}).get('total_tokens')
                    n = int(u.get('total_tokens') or 0)
                    if n <= 0:
                        continue
                    cached = int(u.get('cached_input_tokens') or 0)
                    if cached < 0 or cached > n:
                        self.bad += 1
                        continue
                    same = (total,n,cached,u.get('output_tokens'))
                    if total and prev == total:
                        continue
                    prev = total
                    key = (turn or tid, same, None if total else stamp)
                    d = localtime(stamp)
                    if d <= self.local_limit and (key not in self.tokens or d < self.tokens[key][0]):
                        self.tokens[key] = d,n,cached
                elif tid not in self.covered:
                    if typ == 'event_msg' and k == 'user_message':
                        has_event = True
                        fallback.clear()
                        self.add(tid,turn,stamp,p.get('message'),'log')
                    elif (not has_event and typ == 'response_item' and k == 'message'
                          and p.get('role') == 'user'):
                        fallback.append((turn,stamp,message_text(p.get('content'))))
            except (ValueError,TypeError,OverflowError,OSError,AttributeError):
                self.bad += 1
        for turn,stamp,text in fallback:
            try:
                self.add(tid,turn,stamp,text,'log')
            except (ValueError,TypeError,OverflowError,OSError):
                self.bad += 1

    def load(self):
        self.sqlite()
        for root in ['sessions','archived_sessions']:
            for f in sorted((self.home/root).rglob('*.jsonl*')):
                if not f.name.endswith(('.jsonl','.jsonl.zst')):
                    continue
                match = re.search(r'([a-fA-F0-9-]{36})\.jsonl',f.name)
                tid = match[1] if match else f.name.split('.jsonl')[0]
                if tid in self.blocked or (self.fast and tid in self.covered):
                    continue
                if f.suffix == '.zst' and not zstd:
                    self.zmissing += 1
                    continue
                try:
                    with (zstd.open(f,'rb') if f.suffix == '.zst' else f.open('rb')) as stream:
                        with io.BufferedReader(stream, buffer_size=1024*1024) as buffered:
                            self.scan(buffered, tid)
                except Exception as exc:
                    if not isinstance(exc,(OSError,EOFError,ValueError)) and not type(exc).__module__.startswith(('zstd','zstandard','_zstd','compression')):
                        raise
                    self.bad += 1
                    self.notes.add('有日志解压或读取失败，结果可能不完整。')
        # Legacy CLI exports often only carry ts, session_id and text.
        # Only use it if no other source was found; never add history twice.
        legacy = self.home/'history.jsonl'
        if legacy.is_file() and self.messages:
            self.notes.add("已采用数据库或会话日志，未叠加可能重复的旧版命令行历史。")
        if legacy.is_file() and not self.messages:
            visible = self.covered | self.blocked
            used = False
            try:
                with legacy.open('rb') as f:
                    for line in f:
                        try:
                            if not line.strip():
                                continue
                            item = json.loads(line)
                            tid = item.get('session_id')
                            if tid and tid not in visible and item.get('text'):
                                self.add(tid,None,item['ts'],item['text'],'legacy')
                                used = True
                        except (KeyError, ValueError, TypeError, AttributeError, OSError, OverflowError):
                            self.bad += 1
            except OSError:
                self.notes.add('旧版命令行记录未能读取。')
            if used:
                self.notes.add('部分会话按旧版命令行历史补充，可能只包含直接输入的命令。')
        if self.zmissing:
            self.notes.add(f'{self.zmissing} 份压缩日志无法读取，缺少 zstd 支持。')
        if self.bad:
            self.notes.add(f'{self.bad} 条异常或超大记录被跳过。')
        if self.fast:
            self.notes.add('快速模式未统计 Token。')
        elif not self.tokens:
            self.notes.add('未读取到可核对的分次 Token 用量。')

    def report(self,year):
        rows = sorted((row for row in self.messages.values() if row[0].year == year), key=lambda row: row[0])
        if not rows:
            raise ValueError('未找到该年的有效消息。请核对年份、Codex 数据目录和压缩日志支持。')
        days = Counter(d.date() for d,_,_,_ in rows)
        months = Counter(d.month for d,_,_,_ in rows)
        hours = Counter(d.hour for d,_,_,_ in rows)
        vocab = Counter(w for _,_,patterns,_ in rows for w in patterns)
        words = Counter({w:vocab[w] for w in PHRASES if vocab[w]})
        commands = Counter({w:vocab[w] for w in COMMANDS if vocab[w]})
        exact = Counter(t for _,_,_,t in rows if t)
        nights = [d for d,_,_,_ in rows if d.hour<5]
        streak = longest = 0
        prev = None
        for d in sorted(days):
            streak = streak+1 if prev and d-prev==timedelta(days=1) else 1
            if streak>longest:
                longest,end = streak,d
            prev = d
        by_day, net = Counter(), Counter()
        snapshots = set()
        cached = 0
        for key,(t,n,c) in self.tokens.items():
            if t.year==year:
                signature = (t,key[1])
                if signature in snapshots:
                    continue
                snapshots.add(signature)
                by_day[t.date()] += n
                net[t.date()] += n-c
                cached += c
        if not by_day and self.tokens and not self.fast:
            self.notes.add('该年无可核对的分次 Token 样本。')
        skills,plugins,snames,pnames = inventory(self.home,self.notes,self.reveal)
        peak = max(days,key=days.get)
        edge = max(nights,key=lambda d:d.time()) if nights else None
        token_day = min(by_day,key=lambda d:(-by_day[d],d)) if by_day else None
        net_day = min(net,key=lambda d:(-net[d],d)) if net else None
        edges = {d.date():d for d in nights}
        latest_dates = sorted(edges.values(),key=lambda d:d.time(),reverse=True)[:3]
        snapshot = min(self.local_limit.date(), datetime(year, 12, 31).date())
        return dict(year=year,first=str(min(days)),last=str(max(days)),
            firstTime=rows[0][0].strftime('%H:%M:%S'),snapshot=str(snapshot),
            inventoryDate=str(datetime.now().date()),n=len(rows),days=len(days),threads=len({i for _,i,_,_ in rows}),
            exactCommands=exact.most_common(8),commandWords=commands.most_common(8),
            streak=longest,begin=str(end-timedelta(days=longest-1)),end=str(end),peak=str(peak),
            peakN=days[peak],months=[months[i] for i in range(1,13)],
            hours=[hours[i] for i in range(24)],words=words.most_common(5),
            daily={str(k):v for k,v in sorted(days.items())},phrases={w:words[w] for w in PHRASES},
            nightTimes=[dict(date=str(d.date()),time=d.strftime('%H:%M:%S')) for d in latest_dates],
            nights=len({d.date() for d in nights}),nightN=len(nights),
            night=edge.strftime('%H:%M') if edge else None,nightDay=str(edge.date()) if edge else None,
            skills=skills,plugins=plugins,skillNames=snames,pluginNames=pnames,
            tokens=sum(by_day.values()),cached=cached,
            tokenNetPeak=str(net_day) if net_day else None,tokenNetN=net.get(net_day),
            tokenDaily={str(k):v for k,v in sorted(by_day.items())},
            tokenPeak=str(token_day) if token_day else None,tokenN=by_day.get(token_day),
            tokenDays=len(by_day),notes=sorted(self.notes),fromDb=bool(self.covered))


def curated(path):
    if not path:
        return []
    records = json.loads(path.read_text(encoding='utf-8-sig'))
    if not isinstance(records,list) or len(records)>32:
        raise ValueError('故事文件需要是至多 32 项的 JSON 列表。')
    result = []
    for item in records:
        if not isinstance(item,dict):
            raise ValueError('故事格式不符。')
        obj = {}
        for key,limit in [('title',18),('body',72)]:
            value = item.get(key)
            if not isinstance(value,str) or not 0<len(value.strip())<=limit:
                raise ValueError(f'检查 {key} 的文本长度，最多 {limit} 字。')
            if re.search(r'(?i)https?://|[A-Z]:[\\/]|[\w.]+@[\w.]+|\d{9,}|[<>]|[\x00-\x1f]',value):
                raise ValueError('故事中可能有联系方式、路径、链接或标记，请先脱敏。')
            obj[key] = value.strip()
        result.append(obj)
    return result


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--home',type=Path,default=Path(os.getenv('CODEX_HOME') or Path.home()/'.codex'))
    ap.add_argument('--year',type=int,default=datetime.now().year)
    ap.add_argument('--output',type=Path)
    ap.add_argument('--stories',type=Path)
    ap.add_argument('--until',help='Local ISO cutoff or ISO timestamp with timezone')
    ap.add_argument('--include-names',action='store_true',help='Include sanitized skill and plugin IDs. Review them before sharing.')
    ap.add_argument('--fast',action='store_true')
    args=ap.parse_args()
    out=(args.output or Path(f'Codex-{args.year}.json')).expanduser()
    if out.exists() or out.is_symlink():
        raise ValueError('输出文件已存在，请选择新文件名。')
    if out.suffix.lower()!='.json' or not out.parent.is_dir():
        raise ValueError('请选择已有目录下的 .json 文件。')
    stories=curated(args.stories)
    history=History(args.home.expanduser(),args.fast,args.until,args.include_names)
    history.load()
    try:
        data=history.report(args.year)
    finally:
        for note in sorted(history.notes):
            print(note,file=sys.stderr)
    data['stories']=stories
    payload=json.dumps(data,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
    assert sum(data['months'])==sum(data['hours'])==sum(data['daily'].values())==data['n']
    assert sum(data['tokenDaily'].values())==data['tokens']>=data['cached']
    with out.open('x',encoding='utf8') as f:
        f.write(payload)
    print(args.year, data['n'],'条消息',data['days'],'个活跃日',data['threads'],'段对话')

if __name__=='__main__':
    try:
        main()
    except (OSError,ValueError,sqlite3.Error) as exc:
        print('无法生成年报。',str(exc) if isinstance(exc,ValueError) else type(exc).__name__,file=sys.stderr)
        sys.exit(1)
