"""Run with python -m unittest discover -s tests (no local Codex history required)."""
from collections import Counter
import json
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
import analyze


class DistributionTest(unittest.TestCase):
    def test_one_message_one_vote(self):
        texts = [
            "图片，图片，图片，订单和库存",  # Repetition does not beat two distinct terms.
            "图片 代码",                      # Equal scores use vocabulary order.
            "颜色 排版 图片",
            "代码 Python Git",
            "继续",                          # Intent only.
            "",
        ]
        hits = [analyze.matches(text) for text in texts]
        counts = analyze.topic_mix(hits)
        self.assertEqual(sum(counts.values()), 4)
        self.assertEqual(counts["商品与供应链"], 1)
        self.assertEqual(counts["视觉与设计"], 2)
        self.assertEqual(counts["工程开发"], 1)
        self.assertEqual(analyze.ranked(analyze.topic_mix([set()]), len(counts)), [])

    def test_demo_months_reconcile(self):
        a = json.loads((ROOT / "examples/demo.json").read_text(encoding="utf-8"))["analysis"]
        self.assertTrue(a["mixNote"])
        self.assertEqual([m["month"] for m in a["monthly"]], list(range(1, 13)))
        annual = Counter()
        for m in a["monthly"]:
            counts = dict(m["mix"])
            self.assertEqual(len(counts), len(m["mix"]))
            self.assertEqual(sum(counts.values()), m["workN"])
            self.assertLessEqual(m["workN"], m["n"])
            self.assertEqual(list(counts.values()), sorted(counts.values(), reverse=True))
            self.assertTrue(all(x > 0 for x in counts.values()))
            annual.update(counts)
        self.assertEqual(dict(annual), dict(a["mix"]))
        self.assertEqual(sum(annual.values()), a["workN"])


if __name__ == "__main__":
    unittest.main()
