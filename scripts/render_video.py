#!/usr/bin/env python3
"""Render a local Codex year-in-review HTML file without screen recording.

Dependencies: Python 3.11+, playwright (Python), Chromium, FFmpeg.
Example: python render_video.py --html recap.html --output recap.mp4 --audio score.wav
The page must expose a Promise at window.recap.ready, a duration in seconds,
a synchronous render(seconds) method, and a 1080 x 1920 canvas named art.
"""
from __future__ import annotations

import argparse
import base64
import math
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import time
from urllib.parse import quote, unquote, urlsplit

try:
    from playwright.sync_api import Error as PlaywrightError, sync_playwright
except ImportError:
    PlaywrightError = RuntimeError
    sync_playwright = None


def parse_args():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--html", type=Path, required=True, help="Local HTML file")
    p.add_argument("--output", type=Path, required=True, help="New MP4 path, never overwritten")
    p.add_argument("--fps", type=int, default=60, help="Integer frame rate, default 60")
    p.add_argument("--audio", type=Path, help="Optional local soundtrack aligned to time 0")
    p.add_argument("--ffmpeg", default="ffmpeg", help="FFmpeg executable path or command name")
    p.add_argument("--browser", type=Path, help="Chromium-compatible browser executable")
    p.add_argument("--start", type=float, default=0.0, help="Start in seconds, inclusive")
    p.add_argument("--end", type=float, help="End in seconds, exclusive")
    p.add_argument("--nvenc", action="store_true", help="Use NVIDIA h264_nvenc instead of libx264")
    a = p.parse_args()
    for name in ("html", "browser", "audio"):
        value = getattr(a, name)
        if value is not None:
            value = value.expanduser().resolve()
            if not value.is_file():
                p.error(f"Missing local {name} file: {value}")
            setattr(a, name, value)
    a.output = a.output.expanduser().absolute()
    if a.output.suffix.lower() != ".mp4" or not a.output.parent.is_dir():
        p.error("Choose an .mp4 file inside an existing directory.")
    if os.path.lexists(a.output):
        p.error(f"Output already exists: {a.output}")
    if not 1 <= a.fps <= 120:
        p.error("--fps must be an integer between 1 and 120.")
    if not math.isfinite(a.start) or a.start < 0 or (
            a.end is not None and (not math.isfinite(a.end) or a.end <= a.start)):
        p.error("Expected 0 <= start < end, in seconds.")
    a.ffmpeg = shutil.which(os.path.expanduser(a.ffmpeg))
    if not a.ffmpeg:
        p.error("FFmpeg executable not found. Pass --ffmpeg with its full path.")
    return a


def serve_local(route, html):
    """Intercept requests in memory so no local server or Internet access is needed."""
    url = urlsplit(route.request.url)
    if url.scheme == "https" and url.netloc == "recap.invalid" and route.request.method == "GET":
        if unquote(url.path) == "/" + html.name:
            return route.fulfill(path=html, content_type="text/html; charset=utf-8")
    route.abort("blockedbyclient")


def ffmpeg_cmd(a, tmp, duration):
    cmd = [a.ffmpeg, "-hide_banner", "-nostdin", "-loglevel", "error", "-n",
           "-f", "image2pipe", "-framerate", str(a.fps), "-vcodec", "mjpeg", "-i", "pipe:0"]
    if a.audio:
        cmd += ["-ss", str(a.start), "-protocol_whitelist", "file,pipe", "-i", str(a.audio)]
    cmd += ["-map", "0:v:0",
            "-vf", "scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p",
            "-color_primaries", "bt709", "-colorspace", "bt709", "-color_trc", "bt709"]
    if a.nvenc:
        cmd += ["-c:v", "h264_nvenc", "-preset", "p5", "-rc", "vbr", "-cq", "17", "-b:v", "0"]
    else:
        cmd += ["-c:v", "libx264", "-preset", "fast", "-crf", "16"]
    if a.audio:
        cmd += ["-map", "1:a:0", "-af", f"asetpts=PTS-STARTPTS,apad,atrim=duration={duration:.9f}",
                "-c:a", "aac", "-ar", "48000", "-b:a", "192k"]
    else:
        cmd += ["-an"]
    return cmd + ["-t", f"{duration:.9f}", "-movflags", "+faststart", "-f", "mp4", str(tmp)]


DRAW = """t => {
    const result = window.recap.render(t);
    if (result && typeof result.then === 'function') throw Error('render() must be synchronous');
    const canvas = document.querySelector('#art');
    if (!canvas || canvas.width !== 1080 || canvas.height !== 1920)
        throw Error('Expected #art at 1080 x 1920');
    const jpg = canvas.toDataURL('image/jpeg', 0.95);
    if (!jpg.startsWith('data:image/jpeg;base64,')) throw Error('JPEG export failed');
    return jpg.slice(jpg.indexOf(',') + 1);
}"""


def encode(page, a, tmp):
    page.wait_for_function("() => !!window.recap && !!window.recap.ready", timeout=60000)
    duration = page.evaluate("""async () => {
        await Promise.race([window.recap.ready,
            new Promise((_, fail) => setTimeout(() => fail(Error('recap.ready timeout')), 90000))]);
        if (typeof window.recap.render !== 'function') throw Error('Missing recap.render');
        return Number(window.recap.duration);
    }""")
    if not isinstance(duration, (int, float)) or not math.isfinite(duration) or duration <= 0:
        raise ValueError("Invalid recap duration.")
    end = a.end if a.end is not None else duration
    if a.start >= duration or end > duration + 1e-7:
        raise ValueError(f"Requested interval is outside the {duration:g} second timeline.")
    frames = max(1, math.ceil((end - a.start) * a.fps - 1e-8))
    duration_out = frames / a.fps
    begin = time.monotonic()
    print(f"1080 x 1920, {frames} frames at {a.fps} fps, {duration_out:.3f} s", flush=True)
    with tempfile.TemporaryFile(dir=tmp.parent) as errors:
        proc = subprocess.Popen(ffmpeg_cmd(a, tmp, duration_out), stdin=subprocess.PIPE,
                                stdout=subprocess.DEVNULL, stderr=errors)
        try:
            try:
                sent = 0
                for i in range(frames):
                    data = page.evaluate(DRAW, a.start + i / a.fps)
                    proc.stdin.write(base64.b64decode(data, validate=True))
                    sent += 1
                    if (i + 1) % (a.fps * 5) == 0 or i + 1 == frames:
                        print(f"{i + 1}/{frames} frames, {time.monotonic() - begin:.1f}s elapsed", flush=True)
                proc.stdin.close()
            except BrokenPipeError:
                pass
            status = proc.wait(timeout=180)
            if status or sent != frames or not proc.stdin.closed or not tmp.exists() or tmp.stat().st_size < 256:
                errors.seek(0)
                err = errors.read().decode("utf-8", "replace")[-2000:]
                raise RuntimeError(f"FFmpeg exited with status {status}. {err}")
        finally:
            if proc.poll() is None:
                proc.kill()
                proc.wait()
            if not proc.stdin.closed:
                try:
                    proc.stdin.close()
                except BrokenPipeError:
                    pass


def publish(tmp, output):
    """Publish only after success, even if another process has since created output."""
    try:
        os.link(tmp, output)
    except FileExistsError:
        raise
    except OSError:
        with tmp.open("rb") as src, output.open("xb") as dst:
            shutil.copyfileobj(src, dst, 1024 * 1024)


def main():
    a = parse_args()
    if sync_playwright is None:
        raise RuntimeError("请先安装视频依赖：python -m pip install -r requirements-video.txt")
    with tempfile.TemporaryDirectory(prefix="recap-", dir=a.output.parent) as temp:
        tmp = Path(temp) / "render.mp4"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                headless=True, executable_path=str(a.browser) if a.browser else None,
                args=["--disable-background-networking", "--disable-sync", "--no-first-run",
                      "--disable-component-update", "--disable-default-apps", "--mute-audio"])
            try:
                ctx = browser.new_context(viewport={"width": 1080, "height": 1920},
                                          device_scale_factor=1, service_workers="block", offline=True)
                ctx.route("**/*", lambda route: serve_local(route, a.html))
                page = ctx.new_page()
                page.goto("https://recap.invalid/" + quote(a.html.name)+"?render", wait_until="domcontentloaded")
                encode(page, a, tmp)
                ctx.close()
            finally:
                browser.close()
        publish(tmp, a.output)
    print(f"Saved: {a.output}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, ValueError, RuntimeError, subprocess.SubprocessError, PlaywrightError) as exc:
        sys.exit(f"Export failed: {exc}")
