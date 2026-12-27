#!/usr/bin/env python3
"""Codex年度回顾：离线生成 HTML、汇总数据及可选 MP4。"""

from __future__ import annotations

import argparse
from collections import defaultdict
from datetime import datetime
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import textwrap

if __package__:
    from . import analyze, build, extract
else:
    import analyze
    import build
    import extract


BASE = Path(__file__).resolve().parents[1]
SENSITIVE = re.compile(
    r"[<>@#\[\]{}\\/:=]|https?|密码|密钥|病历|身份证|住址|账户|账号|地址|验证码|"
    r"口令|手机号|token|secret|password|passphrase|api[ _-]?key|[0-9]{5}|[a-zA-Z0-9_-]{24}",
    re.I,
)


class ReportHistory(extract.History):
    """Keep possible quotes in memory only if requested; collect on the first scan."""

    def __init__(self, home, args, stamp):
        super().__init__(home, args.fast, stamp, args.include_names)
        self.examples = {} if args.quotes else None

    def add(self, thread, turn, stamp, raw, source):
        key = super().add(thread, turn, stamp, raw, source)
        if self.examples is None or key is None:
            return
        text = extract.clean(extract.message_text(raw)).strip()
        if 4 <= len(text) <= 120 and not SENSITIVE.search(text):
            self.examples[key] = re.sub(r"\s+", " ", text)

    def add_quotes(self, doc):
        if not self.examples:
            return
        # Never move a later quote into the opening if the first line was filtered.
        rows = sorted(
            ((v[0], k) for k, v in self.messages.items() if v[0].year == doc["year"]),
            key=lambda row: row[0],
        )
        if rows and rows[0][1] in self.examples:
            doc["opening"] = textwrap.wrap(self.examples[rows[0][1]][:66], width=11)[:6]
            doc["openingNote"] = "第一条消息节选"
        by_month = defaultdict(list)
        for when, key in rows:
            s = self.examples.get(key, "")
            if 5 <= len(s) <= 30 and len(by_month[when.month]) < 2:
                by_month[when.month].append([when.strftime("%m.%d"), s])
        doc["quotes"] = [item for group in by_month.values() for item in group]


def parse_args():
    ap = argparse.ArgumentParser(description=__doc__)
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--demo", action="store_true", help="使用虚构数据，无需读取本机历史")
    mode.add_argument("--profile", type=Path, help="使用已整理的 JSON，不读取本机历史")
    ap.add_argument("--year", type=int, help="统计年份，默认本地当年")
    ap.add_argument("--name", default="", help="展示昵称，最多 32 个字符")
    ap.add_argument("--output", type=Path, default=Path("output"), help="输出目录，默认 output")
    ap.add_argument("--home", type=Path, default=Path(os.getenv("CODEX_HOME") or Path.home() / ".codex"),
                    help="本机 Codex 数据根目录")
    ap.add_argument("--until", help="本地截止日期（含当天）或 ISO 时间")
    ap.add_argument("--fast", action="store_true", help="跳过 Token 汇总")
    ap.add_argument("--include-names", action="store_true", help="输出初筛后的技能和插件名称")
    ap.add_argument("--quotes", action="store_true", help="选择本人输入的短句，分享前请逐句复核")
    ap.add_argument("--audio", type=Path, help="本地 WAV、M4A 或 MP3，默认无音乐")
    ap.add_argument("--video", action="store_true", help="同时导出 MP4")
    ap.add_argument("--browser", type=Path, help="Chromium 兼容浏览器的程序路径")
    ap.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg 程序路径")
    ap.add_argument("--fps", type=int, default=60, help="视频帧率，默认 60")
    ap.add_argument("--nvenc", action="store_true", help="视频使用 NVIDIA 硬件编码")
    args = ap.parse_args()
    if args.year is not None and (args.profile or args.demo):
        ap.error("演示和自定义数据使用 JSON 中的年份，请省略 --year。")
    if not 1 <= args.fps <= 120:
        ap.error("--fps 要求 1 到 120 之间的整数。")
    if args.audio:
        args.audio = args.audio.expanduser()
        if args.audio.suffix.lower() not in build.AUDIO_TYPES or not args.audio.is_file():
            ap.error("请提供本地可读的 WAV、M4A 或 MP3。")
    return args


def profile(args):
    if args.demo or args.profile:
        src = BASE / "examples/demo.json" if args.demo else args.profile.expanduser()
        return json.loads(src.read_text(encoding="utf-8-sig"))
    year = datetime.now().year if args.year is None else args.year
    home = args.home.expanduser()
    if not home.is_dir():
        raise ValueError("找不到数据目录，请用 --home 指定含 sessions 或 history.jsonl 的目录。")
    stamp = args.until or datetime.now().isoformat()
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", stamp):
        stamp += "T23:59:59.999999"
    stamp = min(extract.localtime(stamp), datetime(year, 12, 31, 23, 59, 59, 999999),
                datetime.now()).isoformat()
    hist = ReportHistory(home, args, stamp)
    hist.load()
    try:
        doc = hist.report(year)
    finally:
        for note in sorted(hist.notes):
            print(note, file=sys.stderr)
    doc["analysis"] = analyze.analyze(doc, home, stamp)
    if doc["words"]:
        doc["highlight"] = doc["words"][0]
    hist.add_quotes(doc)
    return doc


def once():
    args = parse_args()
    doc = profile(args)
    build.validate(doc)
    if args.name:
        doc["name"] = args.name[:32]
    doc.setdefault("title", f"Codex{doc['year']}年度回顾")
    out = args.output.expanduser().resolve()
    out.mkdir(exist_ok=True, parents=True)
    stem = "Codex" + str(doc["year"]) + "年度回顾" + ("-DEMO" if args.demo else "")
    data, html, video = [out / (stem + ext) for ext in (".json", ".html", ".mp4")]
    if any(os.path.lexists(p) for p in [data, html] + ([video] if args.video else [])):
        raise ValueError("已有同名输出，请另选 --output 目录。")
    payload = json.dumps(doc, ensure_ascii=False, indent=2, allow_nan=False)
    with data.open("x", encoding="utf-8") as f:
        f.write(payload)
    build.make(data, html, args.audio)
    if args.video:
        cmd = [sys.executable, str(BASE / "scripts/render_video.py"), "--html", str(html),
               "--output", str(video), "--ffmpeg", args.ffmpeg, "--fps", str(args.fps)]
        if args.audio:
            cmd.extend(["--audio", str(args.audio)])
        if args.browser:
            cmd.extend(["--browser", str(args.browser)])
        if args.nvenc:
            cmd.append("--nvenc")
        if subprocess.run(cmd).returncode:
            raise ValueError("MP4 导出未完成。HTML 和 JSON 已保留，可另行运行 render_video.py。")


def main():
    try:
        once()
    except (ValueError, OSError, KeyError, TypeError) as error:
        sys.exit(str(error))


if __name__ == "__main__":
    main()
