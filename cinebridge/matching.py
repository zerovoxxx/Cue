"""Work identity and release evidence are independent. Never infer a release's season from its parent."""

import re
import unicodedata
from pathlib import PurePosixPath

from .connectors import (
    _extract_seasons,
    _is_single_episode,
    _strip_season_words,
    normalize,
    version_rank,
)
from .resource_site import SiteError

_EXTRA = re.compile(
    r"预告|花絮|特典|样片|片头|片尾|仅字幕|字幕包|(?<![a-z])(?:sample|trailer|extra[s]?|op|ed|sp)\d*(?![a-z])",
    re.I,
)
_VIDEO = {".mp4", ".mkv", ".avi", ".ts", ".mov", ".m4v", ".webm", ".m2ts", ".flv", ".rmvb", ".wmv"}
_RANGE = re.compile(r"(?i)(?:E[P]?|第)?(?<!\d)(\d{1,3})\s*[-~至到]\s*E?(\d{1,3})(?!\d)")
_EP = re.compile(r"(?i)(?:S\d{1,2})?E[P]?\s*(\d{1,3})(?!\d)|第?\s*(\d{1,3})\s*[集话]")


def alternate_title(title):
    # Only drop a series number immediately before an explicit subtitle separator.
    return re.sub(r"(?<=[\u4e00-\u9fff])\s*\d{1,2}\s*(?=[:：]\s*\S)", "", title)


def identify(site, item):
    subject = item.get("subject_id") or ""
    title, year = item["title"], item.get("year")
    page = site.search(subject or title)
    if not page["items"]:
        return None
    if page["pages"] != 1 or (subject and len(page["items"]) != 1):
        raise SiteError("存在多个作品，请手动选择")
    targets = _extract_seasons(title)
    names = {normalize(_strip_season_words(x)) for x in (title, alternate_title(title))}
    matches = []
    for work in page["items"]:
        aliases = [work["title"], *re.split(r"[/|、]", work.get("name", "")), work.get("ename", "")]
        if not names.intersection(normalize(_strip_season_words(alias)) for alias in aliases if alias):
            continue
        if year and work["year"] and year != work["year"]:
            continue
        if item.get("category") and work["category"] != item["category"]:
            continue
        seasons = _extract_seasons(work["title"] + " " + work.get("name", ""))
        if len(seasons) > 1 or len(targets) > 1 or (seasons and targets and seasons != targets):
            continue
        if not subject and (
            not work["year"]
            or (not year and len(page["items"]) != 1)
            or (seasons and not targets and len(page["items"]) != 1)
        ):
            continue
        if targets and work["category"] == "mv":
            continue
        if work.get("subject_id") and subject and work["subject_id"] != subject:
            continue
        if not year or not work["year"] or (targets and not seasons):
            if subject:
                if site.details(work)["subject_id"] != subject:
                    continue
            elif targets and not seasons:
                continue
        matches.append(dict(work, season=next(iter(targets or seasons), None), subject_id=subject))
    if len(matches) != 1:
        raise SiteError("片名、年份或季数无法唯一确认，请手动选择")
    return matches[0]


def _episode_range(name):
    for match in _RANGE.finditer(name):
        a, b = int(match[1]), int(match[2])
        if 0 < a < b and not name[: match.start()].lower().endswith("s"):
            return a, b
    return None


def release_grade(work, name):
    if _EXTRA.search(name):
        return None
    series = work.get("category") in {"ac", "tv"}
    seasons = _extract_seasons(name)
    target = work.get("season")
    if seasons and ((target and target not in seasons) or (not target and seasons != {1}) or not series):
        return None
    if target and target > 1 and not seasons:
        return None
    years = {int(s) for s in re.findall(r"(?<!\d)((?:19|20)\d{2})(?!\d)", name) if s not in work["title"]}
    if work.get("year") and years and work["year"] not in years and len(seasons) < 2:
        return None
    if series and re.search(r"剧场版|电影版", name) and not re.search(r"剧场版|电影版", work["title"]):
        return None
    if not series:
        return None if _is_single_episode(name) else 1
    span = _episode_range(name)
    if not span and _is_single_episode(name):
        return None
    total = work.get("episodes")
    updated = re.search(r"(?:更(?:新)?至|连载至)\s*(\d+)", name)
    complete = re.search(r"(?:全\s*(\d+)\s*[话集]|(\d+)\s*[话集]全)", name)
    if updated and int(updated[1]) == 1:
        return None
    if updated and (not total or int(updated[1]) < total):
        return 0
    if span and (span[0] > 1 or (total and span[1] < total)):
        return 0
    if complete and total and int(complete[1] or complete[2]) < total:
        return 0
    if (
        complete
        or re.search(r"全集|完结|complete|全季", name, re.I)
        or (span and total and span == (1, total))
        or (updated and int(updated[1]) == total)
    ):
        return 2 if len(seasons) > 1 else 3
    return 1


def ranked(work, shares):
    scored = []
    for row in shares:
        grade = release_grade(work, row["name"])
        if grade is not None:
            scored.append((grade, version_rank(row, work.get("year")), row))
    return [r for _, _, r in sorted(scored, key=lambda x: x[:2], reverse=True)]


def verify_media(work, entries, root):
    """Only count distinct episode numbers in the requested season."""
    files, episodes = [], set()
    total = work.get("episodes")
    season = work.get("season")
    series = work.get("category") in {"tv", "ac"}
    uncertain = False
    for entry in entries:
        p = PurePosixPath(entry["path"])
        if (
            not p.is_relative_to(root)
            or ".." in p.parts
            or p.suffix.lower() not in _VIDEO
            or int(entry.get("size", 0)) <= 0
        ):
            continue
        raw = unicodedata.normalize("NFKC", str(p.relative_to(root)))
        if _EXTRA.search(raw):
            continue
        seasons = _extract_seasons(p.stem)
        if not seasons:
            for part in reversed(p.relative_to(root).parts[:-1]):
                seasons = _extract_seasons(part)
                if seasons:
                    break
        if seasons and seasons != {season or 1}:
            continue
        if not series and (_is_single_episode(p.stem) or release_grade(work, p.stem) is None):
            continue
        files.append(str(p))
        if not series:
            continue
        match = _EP.search(p.stem)
        span = _episode_range(p.stem)
        plain = re.fullmatch(r"[\[【]?(\d{1,3})[\]】]?", p.stem)
        if span:
            nums = set(range(span[0], span[1] + 1))
        elif match:
            nums = {int(match[1] or match[2])}
        elif plain:
            nums = {int(plain[1])}
        else:
            nums = set()
        if not nums or min(nums) < 1 or (total and max(nums) > total):
            uncertain = True
            continue
        episodes.update(nums)
    media = {"count": len(files)}
    if series:
        known = bool(total and not uncertain and episodes)
        missing = sorted(set(range(1, total + 1)) - episodes) if known else None
        media.update(total=total, episodes=sorted(episodes), missing=missing)
        if known:
            label = f"{len(episodes)}/{total} 集" + (
                " · 缺第 " + "、".join(map(str, missing)) + " 集" if missing else " · 全集"
            )
        else:
            label = f"已识别 {len(episodes)} 集 · 集数待核对"
    else:
        label = "已找到正片"
    return files, media, label
