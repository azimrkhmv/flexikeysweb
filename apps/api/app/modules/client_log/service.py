"""The browser's reports: how many one address may send, and a path without ids."""

import re

PER_IP_PER_MINUTE = 10
AN_ID = re.compile(r"[^/]*[0-9][^/]{7,}|[^/]{25,}")  # a uuid, a token, a key: never a page's own name


def clean_path(raw: str) -> str:
    """The path with every id as [id], without a query, and only plain characters (no line breaks into the log)."""
    path = re.split(r"[?#]", raw, maxsplit=1)[0]
    parts = ("[id]" if AN_ID.fullmatch(p) else re.sub(r"[^A-Za-z0-9_\[\]-]", "", p) for p in path.split("/"))
    return "/".join(parts)[:120]
