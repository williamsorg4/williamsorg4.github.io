#!/usr/bin/env python3
"""Rewrite data/films.json from the public Letterboxd RSS feed (Fig. 3, "Recently watched").

Run every 6 hours by .github/workflows/activity.yml; you can also run it by hand.
Only diary entries count: films logged with a watched date. If Letterboxd can't be reached,
the existing file is left alone, so the site keeps showing the last good data.
"""
import json, pathlib, sys, urllib.request
import xml.etree.ElementTree as ET

USER = "wsorg"
FEED = f"https://letterboxd.com/{USER}/rss/"
FILE = pathlib.Path(__file__).resolve().parent.parent / "data" / "films.json"
KEEP = 10

def local(tag):  # "{https://letterboxd.com}filmTitle" -> "filmTitle"
    return tag.rsplit("}", 1)[-1]

def parse(xml_bytes):
    films = []
    for item in ET.fromstring(xml_bytes).iter("item"):
        f = {local(c.tag): (c.text or "").strip() for c in item}
        if not f.get("filmTitle") or not f.get("watchedDate"):
            continue  # lists and other non-diary items
        rating = f.get("memberRating")
        films.append({
            "date": f["watchedDate"],
            "title": f["filmTitle"],
            "year": int(f["filmYear"]) if f.get("filmYear", "").isdigit() else None,
            "rating": float(rating) if rating else None,
            "url": f.get("link") or f"https://letterboxd.com/{USER}/",
        })
    films.sort(key=lambda x: x["date"], reverse=True)  # stable: same-day entries keep feed order
    return list(reversed(films[:KEEP]))  # oldest first, like runs.json

def main():
    src = sys.argv[1] if len(sys.argv) > 1 else None  # optional local file, for testing
    try:
        if src:
            data = pathlib.Path(src).read_bytes()
        else:
            req = urllib.request.Request(FEED, headers={"User-Agent": "williamsorg4.github.io (personal site; daily)"})
            data = urllib.request.urlopen(req, timeout=30).read()
        films = parse(data)
    except Exception as e:
        print(f"Couldn't read the Letterboxd feed ({e}); leaving {FILE.name} as it is.")
        return
    if not films:
        print("No diary entries in the feed; leaving films.json as it is.")
        return
    FILE.write_text(json.dumps(films, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {len(films)} films; latest: {films[-1]['title']} ({films[-1]['date']}).")

if __name__ == "__main__":
    main()
