"""Compile a normalized profile into a portable, self-contained HTML report."""

import argparse
import base64
import json
from pathlib import Path
import re


ASSETS = Path(__file__).resolve().parents[1] / "assets"
AUDIO_TYPES = {".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav"}
IMAGE_NAMES = ("orb0", "orb1", "orb2", "pool0", "pool1", "pool2", "pool3")


def b64(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")


def read(name):
    return (ASSETS / name).read_text(encoding="utf-8-sig")


def validate(doc):
    if not isinstance(doc, dict) or type(doc.get("year")) is not int:
        raise ValueError("年度数据需要整数 year。")
    for key, length in (("months", 12), ("hours", 24)):
        values = doc.get(key)
        if not isinstance(values, list) or len(values) != length:
            raise ValueError(f"{key} 需要 {length} 个数值。")
        if any(type(n) is not int or n < 0 for n in values) or sum(values) != doc.get("n"):
            raise ValueError(f"{key} 应由非负整数组成，合计应等于消息数 n。")
    daily = doc.get("daily")
    if not isinstance(daily, dict) or any(type(n) is not int or n < 0 for n in daily.values()):
        raise ValueError("daily 需要按日期分组的非负整数。")
    if sum(daily.values()) != doc["n"]:
        raise ValueError("daily 合计应等于消息数 n。")
    if not doc.get("analysis"):
        raise ValueError("缺少 analysis，请先运行 scripts/run.py 生成数据。")
    if doc.get("toolPages") and len(doc["toolPages"]) != 5:
        raise ValueError("请提供 5 个 toolPages 或省略此字段。")
    if len(doc.get("opening", [])) > 7:
        raise ValueError("opening 不能超过 7 行。")


def make(profile, output, audio=None):
    """Read only the supplied profile, the fixed presentation assets and optional audio."""
    doc = json.loads(Path(profile).read_text(encoding="utf-8-sig"))
    validate(doc)
    output = Path(output)
    if output.exists() or output.is_symlink():
        raise FileExistsError(f"已有输出，请另选文件名。{output}")
    package = {"data": doc, "images": {
        key: "data:image/webp;base64," + b64(ASSETS / (key + ".webp"))
        for key in IMAGE_NAMES
    }}
    if audio:
        audio = Path(audio)
        mime = AUDIO_TYPES.get(audio.suffix.lower())
        if not mime:
            raise ValueError("音频仅支持 M4A、MP3 或 WAV。")
        package["sound"] = f"data:{mime};base64," + b64(audio)

    # Do not evaluate template markers or </script> sequences in user-supplied strings.
    raw = json.dumps(package, ensure_ascii=False, separators=(",", ":"), allow_nan=False)
    values = {
        "BODY": b64(ASSETS / "SourceHanSansCN.woff2"),
        "BLOCK": b64(ASSETS / "Archivo.woff2"),
        "ENGINE": read("engine.js"),
        "UI": read("ui.js"),
        "LICENSE": "\n".join(read(p.name) for p in sorted(ASSETS.glob("*OFL.txt"))).replace("--", "—"),
        "PACK": raw.replace("<", "\\u003c"),
    }
    template = read("shell.html")
    for key in ("PACK", "ENGINE", "UI"):
        if template.count(f"@@{key}@@") != 1:
            raise ValueError(f"模板需要一个 @@{key}@@ 标记。")
    page = re.sub(r"@@([A-Z]+)@@", lambda m: values[m[1]], template)
    output.parent.mkdir(parents=True, exist_ok=True)
    with output.open("x", encoding="utf-8") as f:
        f.write(page)
    print("Saved", output, output.stat().st_size)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("profile", "output", "audio"):
        parser.add_argument("--" + key, type=Path, required=key != "audio")
    try:
        make(**vars(parser.parse_args()))
    except (ValueError, OSError, KeyError, TypeError) as error:
        parser.error(str(error))
