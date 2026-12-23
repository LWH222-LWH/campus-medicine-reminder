# -*- coding: utf-8 -*-
"""截取系统架构图与功能结构图为高清 PNG（300dpi 元数据）。"""
import pathlib
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOT = ROOT / "screenshots"
url = (ROOT / "tests" / "diagrams.html").as_uri()

with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/local/bin/chromium",
                          args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"])
    pg = b.new_context(viewport={"width": 1280, "height": 1000}, device_scale_factor=2).new_page()
    pg.goto(url, wait_until="networkidle")
    pg.wait_for_selector("#arch")
    pg.locator("#arch").screenshot(path=str(SHOT / "11_architecture.png"))
    pg.locator("#func").screenshot(path=str(SHOT / "12_structure.png"))
    b.close()

for name in ["11_architecture.png", "12_structure.png"]:
    fp = SHOT / name
    im = Image.open(fp)
    im.save(fp, dpi=(300, 300))
    print("saved", name, im.size)
