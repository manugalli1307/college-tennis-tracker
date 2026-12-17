#!/usr/bin/env python3
"""Sends the optional emails: follow updates and the weekly Headlines.

Reads the site data in data/, and the accounts in Supabase (service key, kept in GitHub secrets).
Environment: SUPABASE_URL, SUPABASE_SERVICE_KEY, RESEND_API_KEY, SITE_URL, MODE (alerts | weekly | both),
FORCE_WEEKLY (1 = send the weekly email even if it is not Monday), DRY_RUN (1 = print, do not send or record).
"""
import datetime as dt
import html
import json
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = os.environ.get("SUPABASE_URL", "").rstrip("/")
KEY = "".join(os.environ.get("SUPABASE_SERVICE_KEY", "").split())
RESEND = "".join(os.environ.get("RESEND_API_KEY", "").split())
SITE = os.environ.get("SITE_URL", "https://collegetennisontour.com").rstrip("/")
MODE = os.environ.get("MODE", "both")
DRY = os.environ.get("DRY_RUN", "") == "1"
FORCE_WEEKLY = os.environ.get("FORCE_WEEKLY", "") == "1"
FROM = "College Tennis on Tour <updates@collegetennisontour.com>"
REPLY_TO = "collegetennisontour@gmail.com"
ET = ZoneInfo("America/New_York")


def http(method, url, headers=None, body=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            raw = r.read().decode()
            return r.status, (json.loads(raw) if raw else None)
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()[:400]


def auth_headers():
    # New-style secret keys (sb_secret_...) go in the apikey header only; old JWT keys also go in Authorization.
    h = {"apikey": KEY}
    if not KEY.startswith("sb_"):
        h["Authorization"] = "Bearer " + KEY
    return h


def sb(method, path, body=None, prefer=None):
    h = dict(auth_headers(), **{"Content-Type": "application/json"})
    if prefer:
        h["Prefer"] = prefer
    return http(method, URL + path, h, body)


def sb_all(table, select="*", extra=""):
    out, start = [], 0
    while True:
        h = dict(auth_headers(), Range="%d-%d" % (start, start + 999))
        s, d = http("GET", "%s/rest/v1/%s?select=%s%s" % (URL, table, select, extra), h)
        if s not in (200, 206) or not isinstance(d, list):
            sys.exit("Could not read %s: %s %s" % (table, s, d))
        out += d
        if len(d) < 1000:
            return out
        start += 1000


def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return json.load(f)


def plain(s):
    s = unicodedata.normalize("NFD", str(s or ""))
    s = "".join(c for c in s if not unicodedata.combining(c)).lower()
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def slug(s):
    return plain(s).replace(" ", "-")


def e(s):
    return html.escape(str(s or ""), quote=True)


def score(m, side=1):
    """Games from the point of view of the given side (1 = player listed first)."""
    sets = [x for x in (m.get("sets") or []) if len(x) == 2 and (x[0] or x[1])]
    return " ".join(("%s-%s" % (x[0], x[1])) if side == 1 else ("%s-%s" % (x[1], x[0])) for x in sets)


def mkey(m):
    return "|".join([m["tournament"], m.get("draw", ""), m["round"], plain(m["p1"]["name"]), plain(m["p2"]["name"])])


def wrap(title, intro, body_html, footer_note):
    return (
        '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#16202c">'
        '<div style="background:#0c1422;color:#e8eef6;padding:16px 20px;border-radius:6px 6px 0 0">'
        '<span style="color:#d4f04a;font-weight:700">&#9679;</span> <strong>COLLEGE TENNIS ON TOUR</strong></div>'
        '<div style="padding:20px;border:1px solid #dfe5ea;border-top:0;border-radius:0 0 6px 6px">'
        '<h2 style="margin:0 0 6px;font-size:20px">%s</h2><p style="margin:0 0 16px;color:#52606d">%s</p>%s'
        '<p style="margin:22px 0 0"><a href="%s/" style="background:#0c1422;color:#fff;padding:9px 14px;border-radius:4px;text-decoration:none;font-weight:700">Open the site</a></p>'
        '<hr style="border:0;border-top:1px solid #dfe5ea;margin:22px 0 12px">'
        '<p style="font-size:12px;color:#6b7785;margin:0">%s <a href="%s/#/account">Manage your emails or unsubscribe</a>. '
        'You can also reply to this email.</p></div></div>'
    ) % (e(title), e(intro), body_html, SITE, footer_note, SITE)


def send(msgs):
    """msgs: list of dicts {to, subject, html}"""
    if DRY:
        for m in msgs:
            print("DRY RUN email to %s | %s" % (m["to"], m["subject"]))
            print(re.sub(r"<[^>]+>", " ", m["html"])[:600].strip(), "\n")
        return set(m["to"] for m in msgs)
    ok = set()
    for i in range(0, len(msgs), 100):
        chunk = msgs[i:i + 100]
        payload = [{"from": FROM, "to": [m["to"]], "subject": m["subject"], "html": m["html"], "reply_to": REPLY_TO} for m in chunk]
        s, d = http("POST", "https://api.resend.com/emails/batch", {"Authorization": "Bearer " + RESEND, "Content-Type": "application/json", "User-Agent": "ctot-notify/1.0"}, payload)
        if s == 200:
            ok.update(m["to"] for m in chunk)
        else:
            print("Resend error", s, d)
        time.sleep(0.7)
    return ok


def main():
    if not URL or not KEY:
        sys.exit("Missing SUPABASE_URL or SUPABASE_SERVICE_KEY")
    if not RESEND and not DRY:
        sys.exit("Missing RESEND_API_KEY")
    players = {p["id"]: p for p in load("players.json")}
    tours = {t["id"]: t for t in load("tournaments.json")}
    matches = load("matches.json")

    # accounts (confirmed emails only), through a database function that only the secret key may call
    s, d = sb("POST", "/rest/v1/rpc/notify_users", {})
    if s != 200 or not isinstance(d, list):
        sys.exit("Could not list users: %s %s (key type: %s)" % (s, d, KEY[:10]))
    emails = {u["id"]: u["email"] for u in d}
    prefs = {r["user_id"]: r for r in sb_all("email_prefs", "user_id,weekly,alerts")}

    # ---------- follow updates ----------
    if MODE in ("alerts", "both"):
        finished = [m for m in matches if m.get("winner") in (1, 2) and m["tournament"] in tours]
        cur = {mkey(m): m for m in finished}
        seen = set(r["key"] for r in sb_all("seen_matches", "key"))
        if not seen:
            print("First run: recording %d existing results as already seen, no emails." % len(cur))
            new = {}
        else:
            new = {k: m for k, m in cur.items() if k not in seen}
        keys = [k for k in cur if k not in seen]
        if keys and not DRY:
            for i in range(0, len(keys), 500):
                sb("POST", "/rest/v1/seen_matches?on_conflict=key", [{"key": k} for k in keys[i:i + 500]], "resolution=ignore-duplicates")
        print("New results: %d" % len(new))
        if new:
            follows = {}
            for r in sb_all("follows", "user_id,kind,item"):
                follows.setdefault(r["user_id"], {"player": set(), "team": set()})[r["kind"]].add(r["item"])
            todo = []
            for uid, em in emails.items():
                if not prefs.get(uid, {}).get("alerts"):
                    continue
                f = follows.get(uid)
                if not f:
                    continue
                lines = []
                for k, m in new.items():
                    t = tours[m["tournament"]]
                    for side in (1, 2):
                        me, opp = m["p%d" % side], m["p%d" % (3 - side)]
                        for pid in me.get("roster", []):
                            p = players.get(pid)
                            if not p:
                                continue
                            team_follow = (not pid.startswith("alumni-")) and slug(p["school"]) in f["team"]
                            if pid in f["player"] or team_follow:
                                won = m["winner"] == side
                                lines.append((won, p, me, opp, m, t, side))
                if not lines:
                    continue
                rows = ""
                for won, p, me, opp, m, t, side in lines[:25]:
                    sc = score(m, side)
                    rows += (
                        '<p style="margin:0 0 12px"><a href="%s/#/player/%s" style="color:#0c1422;font-weight:700">%s</a> '
                        '<span style="color:%s;font-weight:700">%s</span> %s (%s)<br>'
                        '<span style="color:#52606d;font-size:13px">%s, %s%s</span></p>'
                    ) % (SITE, e(p["id"]), e(p["name"]), "#1f7a4d" if won else "#b3261e", "won" if won else "lost", "vs " + e(opp["name"]), e(sc or "score pending"), e(t["name"]), e(m["round"]), "")
                n = len(lines)
                subject = "%s: %s" % (lines[0][1]["name"], ("won" if lines[0][0] else "lost") + (" and %d more" % (n - 1) if n > 1 else ""))
                todo.append({"to": em, "subject": subject, "html": wrap("New results for players you follow", "%d new result%s since the last update." % (n, "" if n == 1 else "s"), rows, "You are getting this because you follow these players or teams.")})
            print("Follow-update emails to send: %d" % len(todo))
            if todo:
                send(todo)

    # ---------- weekly Headlines ----------
    if MODE in ("weekly", "both"):
        today = dt.datetime.now(ET).date()
        if today.weekday() != 0 and not FORCE_WEEKLY:
            print("Not Monday, skipping the weekly email.")
            return
        end = today - dt.timedelta(days=today.weekday() + 1)  # last Sunday
        start = end - dt.timedelta(days=6)

        def week_end(t):
            d = dt.date.fromisoformat(t["end"])
            return d - dt.timedelta(days=1) if d.weekday() == 0 else d

        wk = [t for t in tours.values() if t["status"] == "past" and start <= week_end(t) <= end]
        champs, finals = [], []
        for t in wk:
            for m in matches:
                if m["tournament"] != t["id"] or m["round"] != "Final" or m.get("winner") not in (1, 2):
                    continue
                for side in (1, 2):
                    for pid in m["p%d" % side].get("roster", []):
                        p = players.get(pid)
                        if not p:
                            continue
                        (champs if m["winner"] == side else finals).append((p, m["p%d" % (3 - side)], t, m))
        if not champs and not finals:
            print("No titles or finals for college players that week, skipping.")
            return

        def line(p, opp, t, m, won):
            lvl = t.get("category", "")
            tag = " (former player)" if p["id"].startswith("alumni-") else ""
            return ('<p style="margin:0 0 12px"><a href="%s/#/player/%s" style="color:#0c1422;font-weight:700">%s</a> %s %s%s %s<br>'
                    '<span style="color:#52606d;font-size:13px">%s, %s</span></p>') % (
                SITE, e(p["id"]), e(p["name"]), "won" if won else "lost the final of", e(t["name"]), e(tag), ("over " + e(opp["name"])) if won else ("to " + e(opp["name"])), e(p["school"]), e(lvl))
        body = ""
        if champs:
            body += '<h3 style="margin:18px 0 8px;font-size:15px">Champions</h3>' + "".join(line(p, o, t, m, True) for p, o, t, m in champs[:20])
        if finals:
            body += '<h3 style="margin:18px 0 8px;font-size:15px">Finalists</h3>' + "".join(line(p, o, t, m, False) for p, o, t, m in finals[:20])
        rng = "%s to %s" % (start.strftime("%b %-d"), end.strftime("%b %-d"))
        wk_key = start.isoformat()
        sent = set((r["user_id"]) for r in sb_all("email_log", "user_id", "&kind=eq.weekly&key=eq." + wk_key))
        todo, uids = [], {}
        for uid, em in emails.items():
            if prefs.get(uid, {}).get("weekly") and uid not in sent:
                todo.append({"to": em, "subject": "College tennis headlines: %s" % rng, "html": wrap("College tennis headlines", rng, body + '<p style="margin-top:16px"><a href="%s/#/">Read the full weekly Headlines on the site</a></p>' % SITE, "You are getting this weekly email because you turned it on.")})
                uids[em] = uid
        print("Weekly emails to send: %d" % len(todo))
        if todo:
            ok = send(todo)
            if not DRY:
                sb("POST", "/rest/v1/email_log", [{"user_id": uids[em], "kind": "weekly", "key": wk_key} for em in ok], "resolution=ignore-duplicates")


if __name__ == "__main__":
    main()
