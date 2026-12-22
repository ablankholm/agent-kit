"""Collect scoped channel messages and thread replies using Slack's read APIs."""

import re
from datetime import datetime, timezone
from urllib.parse import urlencode


PAGE_LIMIT = 3
THREAD_LIMIT = 4
TS = re.compile(r"[0-9]{1,10}\.[0-9]{6}")


def timestamp(message):
    value = message.get("ts")
    return value if isinstance(value, str) and TS.fullmatch(value) else None


def pages(method, params, token, request):
    records = []
    cursors = set()
    query = {"limit": 15, **params}
    for _ in range(PAGE_LIMIT):
        try:
            data = request(f"https://slack.com/api/conversations.{method}?{urlencode(query)}", token)
        except (ValueError, OSError):
            return records, "request failed"
        if not isinstance(data, dict) or data.get("ok") is not True or not isinstance(data.get("messages"), list):
            return records, "Slack did not return accessible messages"
        records.extend(m for m in data["messages"] if isinstance(m, dict) and timestamp(m))
        metadata = data.get("response_metadata") or {}
        cursor = metadata.get("next_cursor") if isinstance(metadata, dict) else None
        if data.get("is_limited"):
            return records, "Slack's retention or visibility limit was reached"
        if not cursor and not data.get("has_more"):
            return records, None
        if not isinstance(cursor, str) or not cursor or cursor in cursors:
            return records, "pagination could not continue"
        cursors.add(cursor)
        query["cursor"] = cursor
    return records, "page budget reached"


def collect(config, request, emit, gap, status):
    workspace = config.get("SLACK_WORKSPACE", "").strip().lower()
    token = config.get("SLACK_TOKEN", "")
    channels = list(dict.fromkeys(s.strip() for s in config.get("SLACK_CHANNEL_IDS", "").split(",") if s.strip()))
    terms = [s.strip().casefold() for s in config.get("SEARCH_TERMS", "").splitlines() if s.strip()]
    if not token or not terms or not channels or not re.fullmatch(r"[a-z0-9][a-z0-9-]*\.slack\.com", workspace):
        gap("Slack collection requires a configured workspace, channel allowlist, search terms and credential.")
        return
    if len(channels) > 6:
        gap("Slack channel budget reached. Only the first six configured channels were examined.")

    def relevant(message):
        text = message.get("text")
        return isinstance(text, str) and any(term in text.casefold() for term in terms)

    for channel in channels[:6]:
        if not re.fullmatch(r"[CG][A-Z0-9]{1,32}", channel):
            gap("Skipped an invalid Slack channel ID.")
            continue
        roots, failure = pages("history", {"channel": channel}, token, request)
        if failure:
            gap(f"Slack {channel} history: {failure}. Replies to older unseen roots may be missing.")
        threads = [m for m in roots if m.get("reply_count") and m.get("thread_ts", m["ts"]) == m["ts"]]
        # Prefer relevant roots, then threads with the most recent reply, including off-topic roots.
        threads.sort(key=lambda m: (relevant(m), str(m.get("latest_reply", m["ts"])).zfill(17)), reverse=True)
        if len(threads) > THREAD_LIMIT:
            gap(f"Slack {channel}: some threads exceeded the thread budget.")
        selected = {}
        for root in roots:
            if relevant(root):
                selected[root["ts"]] = (root, "Thread not inspected." if root.get("reply_count") else "No replies advertised.")
        for root in threads[:THREAD_LIMIT]:
            params = {"channel": channel, "ts": root["ts"]}
            thread, issue = pages("replies", params, token, request)
            if issue:
                gap(f"Slack {channel} thread {root['ts']}: {issue}.")
            latest = root.get("latest_reply")
            if isinstance(latest, str) and TS.fullmatch(latest) and not any(m["ts"] == latest for m in thread):
                tail, tail_issue = pages("replies", {**params, "oldest": latest, "inclusive": "true"}, token, request)
                thread.extend(tail)
                if tail_issue or not any(m["ts"] == latest for m in tail):
                    issue = "latest advertised reply unverified"
                    gap(f"Slack {channel} thread {root['ts']}: {issue}.")
            if relevant(root) or any(relevant(m) for m in thread):
                coverage = f"Thread {root['ts']}: " + (issue or "end of accessible reply pagination") + "."
                for m in [root, *thread]:
                    selected[m["ts"]] = (m, coverage)
        status(f"Slack {channel}: read {len(roots)} history messages and examined {min(len(threads), THREAD_LIMIT)} threads.")
        for ts, (message, coverage) in selected.items():
            text = message.get("text")
            if not isinstance(text, str) or not text.strip():
                continue
            if len(text) > 2000:
                gap(f"Slack {channel} message {ts}: passage truncated.")
            edited = message.get("edited")
            rev = timestamp(edited) if isinstance(edited, dict) else None
            rev = rev or ts
            seconds, micros = rev.split(".")
            updated = datetime.fromtimestamp(int(seconds), timezone.utc).replace(microsecond=int(micros))
            permalink = f"https://{workspace}/archives/{channel}/p{ts.replace('.', '')}"
            emit({"id": f"slack-{channel}-{ts}", "provider": "slack", "type": "message",
                  "canonical_id": permalink, "url": permalink, "scope": f"Slack channel {channel}",
                  "revision": rev, "text": text[:2000], "reply_coverage": coverage,
                  "updated_at": updated.isoformat(), "observed_at": datetime.now(timezone.utc).isoformat()})
