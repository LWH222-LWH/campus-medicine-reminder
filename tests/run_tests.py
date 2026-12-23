# -*- coding: utf-8 -*-
"""
校园药品到期提醒与服药记录系统 —— 自动化功能测试与截图脚本
使用系统 Chromium + Playwright，无需后端与 API Key。
运行：python3 tests/run_tests.py
"""
import json
import time
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
SHOT = ROOT / "screenshots"
SHOT.mkdir(exist_ok=True)
URL = (ROOT / "index.html").as_uri()

results = {"cases": [], "console_errors": [], "page_errors": [], "load_ms": None, "screenshots": []}

def record(cid, name, ok, detail=""):
    results["cases"].append({"id": cid, "name": name, "pass": bool(ok), "detail": detail})
    print(f"[{'PASS' if ok else 'FAIL'}] {cid} {name} {detail}")

with sync_playwright() as p:
    browser = p.chromium.launch(
        executable_path="/usr/local/bin/chromium",
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
    )
    context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=2, locale="zh-CN")
    page = context.new_page()

    page.on("console", lambda m: results["console_errors"].append(m.text) if m.type == "error" else None)
    page.on("pageerror", lambda e: results["page_errors"].append(str(e)))

    t0 = time.time()
    page.goto(URL, wait_until="networkidle")
    page.wait_for_selector("#stat-grid .stat-card", timeout=10000)
    results["load_ms"] = round((time.time() - t0) * 1000)

    # TC01 首屏仪表盘渲染
    stat_num = page.locator("#stat-grid .stat-card .num").all_inner_texts()
    record("TC01", "首页仪表盘统计卡片渲染", len(stat_num) == 4, f"统计值={stat_num}")
    page.screenshot(path=str(SHOT / "01_dashboard.png"), full_page=True)
    results["screenshots"].append("01_dashboard.png")

    # TC02 到期预警列表
    warn_count = page.locator("#dash-expiry .warn-item").count()
    record("TC02", "到期预警列表展示", warn_count >= 1, f"预警条目={warn_count}")

    # TC03 今日服药计划
    today_count = page.locator("#dash-today .today-item").count()
    record("TC03", "今日服药计划生成", today_count >= 1, f"今日计划={today_count}条")

    # 切换到药品库
    page.click('.nav-item[data-view="medicine"]')
    page.wait_for_selector("#medicine-tbody tr")
    rows = page.locator("#medicine-tbody tr").count()
    record("TC04", "药品库列表加载演示数据", rows == 8, f"药品行数={rows}")
    page.screenshot(path=str(SHOT / "02_medicine.png"), full_page=True)
    results["screenshots"].append("02_medicine.png")

    # TC05 打开添加药品弹窗
    page.click("#btn-add-top")
    page.wait_for_selector("#modal-mask:not([hidden])")
    page.screenshot(path=str(SHOT / "03_add_modal.png"))
    results["screenshots"].append("03_add_modal.png")

    # TC06 表单校验：空名称提交应被拦截
    page.fill("#f-name", "")
    page.click("#medicine-form button[type=submit]")
    page.wait_for_timeout(300)
    modal_still_open = page.locator("#modal-mask:not([hidden])").count() == 1
    record("TC06", "必填项校验（空名称拦截）", modal_still_open, "弹窗保持打开")

    # TC07 填写并提交新药品
    page.fill("#f-name", "测试用感冒药")
    page.fill("#f-spec", "10mg/片")
    page.fill("#f-dose", "1片")
    page.fill("#f-frequency", "2次/日")
    page.fill("#f-expire", "2027-06-30")
    page.click("#medicine-form button[type=submit]")
    page.wait_for_selector("#modal-mask", state="hidden")
    page.wait_for_timeout(300)
    rows_after = page.locator("#medicine-tbody tr").count()
    record("TC07", "新增药品后列表刷新", rows_after == 9, f"新增后行数={rows_after}")
    page.screenshot(path=str(SHOT / "09_after_add.png"), full_page=True)
    results["screenshots"].append("09_after_add.png")

    # TC08 搜索
    page.fill("#search-input", "布洛芬")
    page.wait_for_timeout(300)
    search_rows = page.locator("#medicine-tbody tr").count()
    record("TC08", "按名称模糊搜索", search_rows == 1, f"搜索结果={search_rows}行")
    page.screenshot(path=str(SHOT / "04_search.png"), full_page=True)
    results["screenshots"].append("04_search.png")
    page.fill("#search-input", "")

    # TC09 状态筛选：已过期
    page.click('#status-chips .chip[data-status="expired"]')
    page.wait_for_timeout(300)
    expired_rows = page.locator("#medicine-tbody tr").count()
    expired_pills = page.locator("#medicine-tbody .pill-expired").count()
    record("TC09", "按“已过期”状态筛选", expired_rows == 1 and expired_pills == 1, f"过期行={expired_rows}")
    page.screenshot(path=str(SHOT / "05_filter_expired.png"), full_page=True)
    results["screenshots"].append("05_filter_expired.png")
    page.click('#status-chips .chip[data-status="all"]')

    # TC10 服药记录页与依从率图表
    page.click('.nav-item[data-view="records"]')
    page.wait_for_selector("#record-plan .record-item")
    plan_count = page.locator("#record-plan .record-item").count()
    bars = page.locator("#record-chart .bar-col").count()
    record("TC10", "服药计划与近7天图表", plan_count >= 1 and bars == 7, f"计划={plan_count}条, 柱状={bars}")
    page.screenshot(path=str(SHOT / "06_records.png"), full_page=True)
    results["screenshots"].append("06_records.png")

    # TC11 打卡：点击第一个“标记已服”
    before = page.locator("#record-plan .pill-taken").count()
    page.click('#record-plan .check-btn:not(.done)')
    page.wait_for_timeout(300)
    after = page.locator("#record-plan .pill-taken").count()
    stored = page.evaluate("JSON.parse(localStorage.getItem('campus_medicine_data_v1')).checkins")
    record("TC11", "服药打卡并持久化", after == before + 1 and len(stored) > 0, f"已服标签 {before}->{after}")
    page.screenshot(path=str(SHOT / "07_checkin.png"), full_page=True)
    results["screenshots"].append("07_checkin.png")

    # TC12 撤销打卡
    page.click('#record-plan .check-btn.done')
    page.wait_for_timeout(300)
    after_undo = page.locator("#record-plan .pill-taken").count()
    record("TC12", "撤销打卡", after_undo == before, f"撤销后已服标签={after_undo}")

    # 系统说明页
    page.click('.nav-item[data-view="about"]')
    page.wait_for_selector(".about-card")
    page.screenshot(path=str(SHOT / "08_about.png"), full_page=True)
    results["screenshots"].append("08_about.png")

    # TC13 数据持久化：刷新后药品仍在
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#stat-grid .stat-card")
    page.click('.nav-item[data-view="medicine"]')
    page.wait_for_selector("#medicine-tbody tr")
    persist_rows = page.locator("#medicine-tbody tr").count()
    record("TC13", "刷新后 localStorage 数据保留", persist_rows == 9, f"刷新后行数={persist_rows}")

    # 清理测试新增数据，恢复纯净演示状态（便于报告截图与用户首次打开）
    page.evaluate("localStorage.removeItem('campus_medicine_data_v1'); localStorage.removeItem('campus_medicine_seeded_v1');")
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#stat-grid .stat-card")

    browser.close()

results["console_errors"] = [e for e in results["console_errors"] if "favicon" not in e]
results["all_pass"] = all(c["pass"] for c in results["cases"]) and not results["page_errors"]
with open(ROOT / "tests" / "test-results.json", "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)
print("\n==== 测试汇总 ====")
print("全部通过:", results["all_pass"], "| 用例数:", len(results["cases"]), "| 加载耗时(ms):", results["load_ms"])
print("页面JS错误:", results["page_errors"])
print("截图:", results["screenshots"])
