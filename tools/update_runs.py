#!/usr/bin/env python3
"""Rewrite data/runs.json from the Garmin Connect Personal API (Fig. 3, "Recently run").

Run every 6 hours by .github/workflows/activity.yml; you can also run it by hand with
GARMIN_API_KEY set in the environment. The key is never printed, logged or saved.

Privacy: only date, miles, pace and note are kept. GPS, start location, heart rate and
everything else the API returns are dropped here and never reach the repo.

If the token or the fetch fails, runs.json is left alone and the script exits non-zero,
so the workflow fails (and GitHub emails) while the site keeps the last good runs.
"""
import json, os, pathlib, re, sys, urllib.parse, urllib.request

API = "https://personal.connectapi.garmin.com"
TOKEN_URL = f"{API}/personalapitoken-service/personal-api/personal-api-key/token"
SEARCH_URL = f"{API}/activitylist-service/activities/search/activities"
FILE = pathlib.Path(__file__).resolve().parent.parent / "data" / "runs.json"
KEEP = 10
METERS_PER_MILE = 1609.344
# activityType=running is a parent type; keep only these subtypes (no virtual, indoor, ultra, ...)
RUN_TYPES = {
    "running": "Running",
    "treadmill_running": "Treadmill Running",
    "trail_running": "Trail Running",
    "track_running": "Track Running",
}
UA = "williamsorg4.github.io (personal site)"


def request(url, headers, method="GET"):
    req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, **headers})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read().decode("utf-8").strip()


def get_token(key):
    """Swap the API key for a 24-hour access token (there are no refresh tokens).
    Garmin answers with the bare token as text/plain; a JSON reply is accepted too."""
    body = request(TOKEN_URL, {"Authorization": f"ApiKey {key}"}, method="POST")
    if body.startswith("{"):
        data = json.loads(body)
        body = next((data[k] for k in ("access_token", "accessToken", "token") if isinstance(data.get(k), str)), "")
    if not re.fullmatch(r"[A-Za-z0-9_\-.+/=]{20,}", body):
        raise ValueError("unexpected token response")
    return body


def is_default_name(name, label, location):
    """Garmin names activities "<Location> <Type>", or just "<Type>"; anything else was renamed."""
    name = (name or "").strip()
    if not name or name == label:
        return True
    if location and name == f"{location} {label}":
        return True
    return bool(re.fullmatch(rf".+ {re.escape(label)}", name))


def to_run(a):
    """Reduce one activity summary to the four public fields, or None if it isn't a usable run."""
    key = (a.get("activityType") or {}).get("typeKey")
    meters = a.get("distance") or 0
    seconds = a.get("movingDuration") or a.get("duration") or 0
    when = a.get("startTimeLocal") or ""
    if key not in RUN_TYPES or meters <= 0 or seconds <= 0 or not re.match(r"\d{4}-\d{2}-\d{2}", when):
        return None
    miles = meters / METERS_PER_MILE
    pace = round(seconds / miles)  # seconds per mile
    name = a.get("activityName")
    return {
        "date": when[:10],
        "miles": round(miles, 1),
        "pace": f"{pace // 60}:{pace % 60:02d}",
        "note": "" if is_default_name(name, RUN_TYPES[key], a.get("locationName")) else name.strip(),
    }


def fetch_runs(token):
    q = urllib.parse.urlencode({"activityType": "running", "limit": 50, "sortOrder": "desc"})
    acts = json.loads(request(f"{SEARCH_URL}?{q}", {"Authorization": f"Bearer {token}", "Accept": "application/json"}))
    if not isinstance(acts, list):
        raise ValueError("unexpected activity list response")
    runs = [r for r in map(to_run, acts) if r]
    runs.sort(key=lambda r: r["date"], reverse=True)  # stable: same-day runs keep API order
    return list(reversed(runs[:KEEP]))  # oldest first


def main():
    key = os.environ.get("GARMIN_API_KEY", "").strip()
    if not key:
        print("GARMIN_API_KEY is not set; leaving runs.json as it is.", file=sys.stderr)
        return 1
    try:
        token = get_token(key)
    except Exception as e:  # messages carry status codes only, never the key or token
        print(f"Couldn't get a Garmin access token ({e}); leaving runs.json as it is.", file=sys.stderr)
        return 1
    try:
        runs = fetch_runs(token)
    except Exception as e:
        print(f"Couldn't fetch Garmin activities ({e}); leaving runs.json as it is.", file=sys.stderr)
        return 1
    if not runs:
        print("No runs in recent Garmin activities; leaving runs.json as it is.")
        return 0
    tmp = FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(runs, indent=2, ensure_ascii=False) + "\n")
    tmp.replace(FILE)
    print(f"Wrote {len(runs)} runs; latest: {runs[-1]['miles']} mi on {runs[-1]['date']}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
