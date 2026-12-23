# -*- coding: utf-8 -*-
"""
生成报告用的干净高清截图（全新上下文 -> 自动播种演示数据）。
输出到 screenshots/，并写入 300dpi 元数据。
"""
import pathlib
from playwright.sync_api import sync_playwright
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOT = ROOT / "screenshots"
SHOT.mkdir(exist_ok=True)
for old in SHOT.glob("*.png"):
    old.unlink()
URL = (ROOT / "index.html").as_uri()

def shot(page, name, full=False):
    page.screenshot(path=str(SHOT / name), full_page=full)
    print("saved", name)

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/local/bin/chromium",
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
    )
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2, locale="zh-CN")
    page = ctx.new_page()
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector("#stat-grid .stat-card")

    # 01 仪表盘（整页）
    shot(page, "01_dashboard.png", full=True)

    # 02 药品库（整页）
    page.click('.nav-item[data-view="medicine"]')
    page.wait_for_selector("#medicine-tbody tr")
    shot(page, "02_medicine.png", full=True)

    # 03 添加药品弹窗
    page.click("#btn-add-top")
    page.wait_for_selector("#modal-mask:not([hidden])")
    shot(page, "03_add_modal.png")
    page.click("#modal-close")

    # 04 搜索
    page.fill("#search-input", "布洛芬")
    page.wait_for_timeout(300)
    shot(page, "04_search.png", full=True)
    page.fill("#search-input", "")

    # 05 已过期筛选
    page.click('#status-chips .chip[data-status="expired"]')
    page.wait_for_timeout(300)
    shot(page, "05_filter_expired.png", full=True)
    page.click('#status-chips .chip[data-status="all"]')

    # 06 服药记录（视口顶部：当日计划）
    page.click('.nav-item[data-view="records"]')
    page.wait_for_selector("#record-plan .record-item")
    shot(page, "06_records.png")

    # 07 打卡后状态
    page.click('#record-plan .check-btn:not(.done)')
    page.wait_for_timeout(300)
    shot(page, "07_checkin.png")

    # 08 近7天依从率图表 + 最近打卡
    page.locator("#record-chart").scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    shot(page, "08_records_chart.png")

    # 09 系统说明
    page.click('.nav-item[data-view="about"]')
    page.wait_for_selector(".about-card")
    shot(page, "09_about.png", full=True)

    # 10 新增药品成功（真实药品名，演示 CRUD）
    page.click('.nav-item[data-view="medicine"]')
    page.wait_for_selector("#medicine-tbody tr")
    page.click("#btn-add-top")
    page.wait_for_selector("#modal-mask:not([hidden])")
    page.fill("#f-name", "连花清瘟胶囊")
    page.fill("#f-spec", "0.35g/粒")
    page.fill("#f-dose", "4粒")
    page.fill("#f-frequency", "3次/日")
    page.fill("#f-expire", "2027-08-31")
    page.click("#btn-add-time")
    page.click("#btn-add-time")
    time_inputs = page.locator("#f-times input")
    time_inputs.nth(0).fill("08:00")
    time_inputs.nth(1).fill("13:00")
    time_inputs.nth(2).fill("18:00")
    page.click("#medicine-form button[type=submit]")
    page.wait_for_selector("#modal-mask", state="hidden")
    page.wait_for_timeout(300)
    shot(page, "10_after_add.png", full=True)

    # 恢复纯净演示数据
    page.evaluate("localStorage.removeItem('campus_medicine_data_v1'); localStorage.removeItem('campus_medicine_seeded_v1');")
    browser.close()

# 写入 300dpi 元数据（像素不变，仅元数据，便于 Word 识别为高清图）
for png in sorted(SHOT.glob("*.png")):
    im = Image.open(png)
    im.save(png, dpi=(300, 300))
    print("dpi-set", png.name, im.size)
print("DONE")
