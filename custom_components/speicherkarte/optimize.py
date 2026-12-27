"""Local metadata audit. Only source-backed Python bytecode is removable."""
import os
import re
import stat
import time
from uuid import uuid4

from .scan import FLAGS, scan

DAY = 86400
CACHE = re.compile(r"([a-zA-Z_][a-zA-Z_0-9]*)\.cpython-\d{2,4}(?:\.opt-[12])?\.pyc")
ROTATED = re.compile(r"home-assistant\.log\.\d+(?:\.gz)?")


def fingerprint(info):
    return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns,
            info.st_ctime_ns, info.st_blocks)


def eligible(parts, info, now):
    return (len(parts) >= 4 and parts[0] == "custom_components"
            and parts[-2] == "__pycache__" and CACHE.fullmatch(parts[-1])
            and stat.S_ISREG(info.st_mode) and info.st_nlink == 1
            and info.st_blocks and now - info.st_mtime >= 30 * DAY)


def access(root, parts, expected, remove=False):
    """Reopen from a fixed root, never follow links or accept client paths."""
    if any(p in ("", ".", "..") or "/" in p for p in parts):
        return False
    fd = os.open(root, FLAGS)
    try:
        device = os.fstat(fd).st_dev
        for part in parts[:-1]:
            child = os.open(part, FLAGS, dir_fd=fd)
            os.close(fd)
            fd = child
            if os.fstat(fd).st_dev != device:
                return False
        match = CACHE.fullmatch(parts[-1])
        if not match:
            return False
        source = os.stat("../" + match[1] + ".py", dir_fd=fd, follow_symlinks=False)
        if not stat.S_ISREG(source.st_mode) or source.st_dev != device:
            return False
        current = os.stat(parts[-1], dir_fd=fd, follow_symlinks=False)
        if fingerprint(current) != expected or not eligible(parts, current, time.time()):
            return False
        if remove:
            os.unlink(parts[-1], dir_fd=fd)
        return True
    finally:
        os.close(fd)


def audit(root):
    now = time.time()
    items, choices, seen = [], {}, {}
    skipped = 0

    def inspect(nodes, parent, name, info, fd):
        nonlocal skipped
        age = int((now - info.st_mtime) // DAY)
        if not info.st_blocks or age < 30 or info.st_nlink != 1:
            return
        parts = [name]
        while parent:
            parts.append(nodes[parent]["name"])
            parent = nodes[parent]["parent"]
        parts.reverse()
        if any(p.startswith(".") for p in parts):
            return
        size = info.st_blocks * 512
        kind = None
        if eligible(parts, info, now):
            try:
                if access(root, parts, fingerprint(info)):
                    kind = "cache"
            except OSError:
                skipped += 1
        elif len(parts) == 1 and ROTATED.fullmatch(name):
            kind = "log"
        elif name.lower().endswith((".tmp", ".part", ".crdownload")):
            kind = "temp"
        elif name.lower().endswith((".zip", ".tar", ".tar.gz", ".bak", ".old")):
            kind = "archive"
        elif size >= 10 * 1024**2 and name.lower().endswith(
                (".mp4", ".jpg", ".jpeg", ".png", ".wav", ".mp3", ".webp")):
            key = (name.casefold(), info.st_size)
            if key not in seen:
                seen[key] = (parts, size, age)
                return
            if seen[key]:
                add(*seen[key], "similar")
                seen[key] = None
            kind = "similar"
        if kind:
            add(parts, size, age, kind, info)

    def add(parts, size, age, kind, info=None):
        row = dict(path="/config/" + "/".join(parts), size=size, age=age, kind=kind)
        if kind == "cache":
            row["id"] = uuid4().hex
            choices[row["id"]] = (parts, fingerprint(info))
        items.append(row)

    data = scan(root, inspect_file=inspect)
    items.sort(key=lambda i: -i["size"])
    visible = ([i for i in items if i["kind"] == "cache"][:250]
               + [i for i in items if i["kind"] != "cache"][:100])
    keys = {i["id"] for i in visible if "id" in i}
    return (dict(items=visible, count=len(items), partial=data["partial"],
                 errors=data["errors"] + skipped, skipped=data["skipped"]),
            {k: choices[k] for k in keys})


def discard(root, selected):
    removed = 0
    for parts, expected in selected:
        try:
            if access(root, parts, expected, True):
                removed += 1
        except OSError:
            continue
    return dict(removed=removed, skipped=len(selected) - removed)
