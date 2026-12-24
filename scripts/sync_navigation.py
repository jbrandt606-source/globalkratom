"""After editing the two shared blocks in index.html, run python3 scripts/sync_navigation.py.
Use --check to detect drift without writing. Unmarked files and local article links stay intact.
"""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BLOCKS = ('header', 'footer')


def block(text, name):
    start = f'<!-- gkpr:{name} -->'
    end = f'<!-- /gkpr:{name} -->'
    if text.count(start) != 1 or text.count(end) != 1:
        raise ValueError(f'Expected one pair of {name} markers')
    i = text.index(start)
    return text[i:text.index(end, i) + len(end)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    args = parser.parse_args()
    home = (ROOT / 'index.html').read_bytes().decode()
    shared = {key: block(home, key) for key in BLOCKS}
    changes = []
    for path in sorted(ROOT.rglob('*.html')):
        if path.is_symlink() or any(p.startswith('.') for p in path.relative_to(ROOT).parts):
            continue
        original = path.read_bytes().decode()
        if '<!-- gkpr:' not in original:
            continue
        updated = original
        for key, markup in shared.items():
            updated = updated.replace(block(updated, key), markup)
        if updated != original:
            changes.append((path, updated))
    for path, updated in changes:
        print(path.relative_to(ROOT))
        if not args.check:
            path.write_bytes(updated.encode())
    return int(args.check and bool(changes))


if __name__ == '__main__':
    raise SystemExit(main())
