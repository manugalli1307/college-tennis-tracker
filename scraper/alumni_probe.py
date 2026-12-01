"""Probe: where does Tennis Explorer's calendar put the prize money for Challengers?"""
import re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from playwright.sync_api import sync_playwright
import te_data as te
import itf_scraper as itf

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    pg = b.new_page(user_agent=itf.USER_AGENT, viewport={"width": 1280, "height": 900})
    soup = te._get(pg, te.CALENDAR.format(year=2026), "tr[data-type]")
    n = 0
    for tr in soup.select("tr[data-type]"):
        if "chall" in tr.get_text(" ", strip=True).lower() and n < 4:
            n += 1
            print("ROW", n, tr.get("data-type"), "TEXT:", tr.get_text(" | ", strip=True)[:300])
            print("HTML:", str(tr)[:1800])
            print("---")
    print("any 'prize' in page:", len(re.findall(r"prize", str(soup), re.I)), "| '$' count:", str(soup).count("$"))
    # an event page header
    try:
        s2 = te._get(pg, "https://www.tennisexplorer.com/monastir-2-challenger/2026/atp-men/", "table.result")
        t = s2.get_text(" ", strip=True)
        for m in re.finditer(r"(prize|\$|USD|Surface|hard|clay)", t, re.I):
            print("EVENTPAGE:", t[max(0, m.start()-60):m.start()+80]); break
        print("EVENT HEAD:", t[:400])
    except Exception as e:
        print("event fail", str(e)[:150])
