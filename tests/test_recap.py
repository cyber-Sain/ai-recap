"""Run with python -m unittest discover -s tests. Uses synthetic input only."""

from datetime import datetime
import json
import os
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import extract
import build
import render_video


class RecapTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.home = self.root / "fake-user" / ".codex"
        self.home.mkdir(parents=True)
        self.out = self.root / "out"
        self.env = dict(os.environ, CODEX_HOME=str(self.home), USERPROFILE=str(self.home.parent),
                        HOME=str(self.home.parent), PYTHONUTF8="1")

    def cli(self, *args, expect=0):
        cmd = [sys.executable, str(ROOT / "scripts/run.py"), "--output", str(self.out), *map(str, args)]
        p = subprocess.run(cmd, capture_output=True, text=True, encoding="utf8", env=self.env)
        self.assertEqual(p.returncode, expect, p.stderr)
        if not expect:
            return json.loads(next(self.out.glob("*.json")).read_text(encoding="utf8"))
        return p.stderr

    def legacy(self):
        rows = [
            ("2024-12-31 16:00", "oldyear"),
            ("2025-01-01 12:00", "带我去看看北极星"),
            ("2025-01-02 02:35", "继续"),
            ("2025-01-02 20:15", "密码仅用于示例"),
            ("2025-05-17 03:30", "测试我的离线日历"),
            ("2026-01-01 06:00", "nextyear"),
        ]
        with (self.home / "history.jsonl").open("w", encoding="utf-8-sig") as f:
            for date, text in rows:
                record = {"ts": int(datetime.fromisoformat(date).timestamp()),
                          "session_id": date[:7], "text": text}
                print(json.dumps(record, ensure_ascii=False), file=f)
        (self.home / "config.toml").write_text(
            '[plugins."observatory@demo"]\nenabled=true\n[plugins."off@demo"]\nenabled=false\n',
            encoding="utf8")
        skill = self.home / "skills/outer-space"
        skill.mkdir(parents=True)
        (skill / "SKILL.md").touch()

    def test_demo_rebuild_is_offline_and_does_not_overwrite(self):
        d = self.cli("--demo")
        self.assertEqual(d["year"], 2025)
        page = next(self.out.glob("*.html"))
        html = page.read_text(encoding="utf8")
        self.assertIn("data:image/webp;base64,", html)
        self.assertIn("data:font/woff2;base64,", html)
        self.assertNotIn('"sound":', html)
        self.assertNotIn('"kit":', html)
        self.assertNotIn("@@ENGINE@@", html)
        self.cli("--demo", expect=1)
        self.assertEqual(page.read_text(encoding="utf8"), html)

    def test_cli_year_boundary_and_private_defaults(self):
        self.legacy()
        d = self.cli("--year", 2025, "--fast")
        self.assertEqual((d["n"], d["days"], d["nights"], d["threads"]), (4, 3, 2, 2))
        self.assertEqual((d["skills"], d["plugins"], d["streak"]), (1, 1, 2))
        self.assertEqual((d["tokens"], d["skillNames"], d["pluginNames"]), (0, [], []))
        self.assertNotIn("quotes", d)
        self.assertEqual(d["snapshot"], "2025-12-31")
        self.assertEqual(sum(d["months"]), sum(d["hours"]))
        self.assertEqual(sum(d["daily"].values()), d["n"])
        self.assertNotIn("北极星", json.dumps(d, ensure_ascii=False))

    def test_quotes_require_opt_in_and_cutoff_includes_last_day(self):
        self.legacy()
        d = self.cli("--year", 2025, "--until", "2025-01-02", "--quotes", "--include-names")
        self.assertEqual(d["n"], 3)
        self.assertEqual(d["quotes"], [["01.01", "带我去看看北极星"]])
        self.assertEqual(d["pluginNames"], ["observatory"])
        self.assertEqual(d["skillNames"], ["outer-space"])
        self.assertNotIn("密码仅用于示例", json.dumps(d, ensure_ascii=False))

    def test_sqlite_duplicate_exclusion_and_rollout_token_dedup(self):
        state = self.home / "state_1.sqlite"
        db = sqlite3.connect(state)
        db.execute("CREATE TABLE threads (id TEXT, source TEXT)")
        db.executemany("INSERT INTO threads VALUES (?,?)", [("main", "vscode"), ("bot", "automation")])
        db.commit()
        db.close()
        other = self.home / "thread_history_1.sqlite"
        db = sqlite3.connect(other)
        db.execute("CREATE TABLE thread_items (thread_id TEXT, turn_id TEXT, created_at_ms INTEGER,"
                   " item_json TEXT, item_type TEXT)")
        t = datetime(2025, 5, 1, 14)
        item = json.dumps({"content": [{"text": "测试"}]})
        for thread in ("main", "bot"):
            db.execute("INSERT INTO thread_items VALUES (?,?,?,?,?)",
                       (thread, "turn-" + thread, int(t.timestamp()*1000), item, "userMessage"))
        db.commit()
        db.close()
        folder = self.home / "sessions"
        folder.mkdir()
        meta = {"type": "session_meta", "payload": {"id": "main"}}
        msg = {"type": "event_msg", "payload": {"type": "user_message", "message": "测试"}}
        info = {"total_token_usage": {"total_tokens": 120},
                "last_token_usage": {"total_tokens": 120, "cached_input_tokens": 100}}
        tok = {"type": "event_msg", "payload": {"type": "token_count", "info": info}}
        events = [dict(row, timestamp=t.isoformat()) for row in (meta, msg, tok, tok)]
        (folder / "main.jsonl").write_text("\n".join(map(json.dumps, events)), encoding="utf8")
        initial = [p.read_bytes() for p in (state, other)]
        h = extract.History(self.home)
        h.load()
        doc = h.report(2025)
        self.assertEqual([p.read_bytes() for p in (state, other)], initial)
        self.assertEqual((doc["n"], doc["tokens"], doc["cached"], doc["tokenNetN"]), (1, 120, 100, 20))

    def test_rollout_archive_fallback_and_optional_compression(self):
        archive = self.home / "archived_sessions"
        archive.mkdir()
        stamp = "2025-02-14T12:00:01"
        user = {"type": "message", "role": "user", "content": [{"text": "核对商品图片"}]}
        events = [
            {"type": "session_meta", "payload": {"id": "chat"}},
            {"type": "response_item", "payload": user},
            {"type": "response_item", "payload": dict(user, role="assistant")},
        ]
        data = "\n".join(json.dumps(dict(row, timestamp=stamp)) for row in events).encode()
        plain = archive / "archived.jsonl"
        plain.write_bytes(data)
        if extract.zstd is not None:
            with extract.zstd.open(archive / "archived.jsonl.zst", "wb") as compressed:
                compressed.write(data)
        h = extract.History(self.home)
        h.load()
        self.assertEqual(h.report(2025)["n"], 1)
        self.assertEqual(h.report(2025)["nights"], 0)

    def test_no_quote_substitution_if_first_message_is_filtered(self):
        rows = [{"session_id": "trial", "text": t,
                 "ts": str(int(datetime(2025, 1, 1, 12, minute).timestamp()))}
                for minute, t in enumerate(["password example", "浏览一下太阳系模型"])]
        (self.home / "history.jsonl").write_text("\n".join(map(json.dumps, rows)), encoding="utf8")
        d = self.cli("--year", 2025, "--quotes")
        self.assertNotIn("opening", d)
        self.assertEqual(d["quotes"], [["01.01", "浏览一下太阳系模型"]])

    def test_profile_is_data_not_script(self):
        d = json.loads((ROOT / "examples/demo.json").read_text(encoding="utf-8-sig"))
        d["name"] = "</script><b>@@UI@@</b>"
        f = self.root / "custom.json"
        f.write_text(json.dumps(d), encoding="utf8")
        self.cli("--profile", f)
        html = next(self.out.glob("*.html")).read_text(encoding="utf8")
        self.assertNotIn(d["name"], html)
        self.assertIn("\\u003c/script>\\u003cb>@@UI@@", html)

    def test_video_defaults_do_not_require_browser_for_argument_parsing(self):
        f = self.root / "preview.html"
        f.touch()
        with patch.object(sys, "argv", ["render", "--html", str(f), "--output", str(self.root / "film.mp4"),
                                        "--ffmpeg", sys.executable]):
            args = render_video.parse_args()
        self.assertEqual(args.fps, 60)
        self.assertIn("-an", render_video.ffmpeg_cmd(args, args.output, 10.0))

    def test_empty_input_and_inconsistent_data(self):
        self.assertIn("未找到", self.cli("--year", 2025, expect=1))
        self.assertFalse(self.out.exists())
        with self.assertRaises(ValueError):
            build.validate({"year": 2025, "hours": [0]*24, "months": [0]*12, "n": 1})


if __name__ == "__main__":
    unittest.main()
