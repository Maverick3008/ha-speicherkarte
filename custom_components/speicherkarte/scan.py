"""Read metadata only. Caller supplies a trusted, fixed local root."""
import os
import stat
import time

FLAGS = os.O_DIRECTORY | os.O_NOFOLLOW | os.O_RDONLY


def readable(roots):
    result = []
    for key, path in roots.items():
        try:
            fd = os.open(path, FLAGS)
            os.close(fd)
        except OSError:
            continue
        result.append(key)
    return result


def scan(root, limit=200000, seconds=45, inspect_file=None):
    start = time.monotonic()
    nodes = [{"name": root, "size": 0, "parent": -1, "dir": True}]
    errors = skipped = visited = 0
    partial = False
    seen = set()

    def walk(fd, parent, depth):
        nonlocal errors, skipped, visited, partial
        with os.scandir(fd) as entries:
            for e in entries:
                if visited >= limit or time.monotonic() - start > seconds:
                    partial = True
                    return
                visited += 1
                try:
                    info = e.stat(follow_symlinks=False)
                    folder = stat.S_ISDIR(info.st_mode)
                    if info.st_dev != device or not (folder or stat.S_ISREG(info.st_mode)):
                        skipped += 1
                        continue
                    if not folder and info.st_nlink > 1:
                        if info.st_ino in seen:
                            skipped += 1
                            continue
                        seen.add(info.st_ino)
                    if inspect_file and not folder:
                        inspect_file(nodes, parent, e.name, info, fd)
                    idx = len(nodes)
                    nodes.append(dict(name=e.name.encode(errors="replace").decode(),
                                      parent=parent, dir=folder,
                                      size=0 if folder else info.st_blocks * 512))
                    if folder:
                        if depth >= 96:
                            errors += 1
                            continue
                        child = os.open(e.name, FLAGS, dir_fd=fd)
                        try:
                            actual = os.fstat(child)
                            if (actual.st_dev, actual.st_ino) != (device, info.st_ino):
                                errors += 1
                                continue
                            walk(child, idx, depth + 1)
                            if partial:
                                return
                        finally:
                            os.close(child)
                except OSError:
                    errors += 1

    fd = os.open(root, FLAGS)
    try:
        device = os.fstat(fd).st_dev
        walk(fd, 0, 0)
    finally:
        os.close(fd)
    for i in range(len(nodes)-1, 0, -1):
        node = nodes[i]
        nodes[node["parent"]]["size"] += node["size"]
    return dict(nodes=nodes, errors=errors, skipped=skipped, partial=partial,
                timestamp=int(time.time()))
