"""Package reviewed game source and tests. Refuse local configuration and generated files."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
files = """
.env.example .gitignore README.md CREDITS.md HANDOFF.md docs/PLANS.md handoff.py
package.json package-lock.json index.html style.css
art.js banter.js brain.js business.js bustle.js civilizations.js commerce.js franchise.js
frontier.js generations.js gossip.js habitats.js inquiry.js lineage.js main.js newspaper.js
nominations.js pond.js portrait.js replay.js riverbugs.js server.js settlements.js sim.js
society.js swindle.js variety.js world.js
tests/watch.mjs
""".split()
files.extend(sorted(str(p.relative_to(root)) for p in (root / "tests").glob("*.test.js")))

if __name__ == "__main__":
    for name in files:
        path = root / name
        if path.resolve() != path or not path.is_file():
            raise ValueError(name)
    suffix = 1
    while True:
        out = root / f"Freebuff-Civilizations-v2-{suffix}.zip"
        if not out.exists():
            break
        suffix += 1
    with ZipFile(out, "x", compression=ZIP_DEFLATED) as archive:
        for name in files:
            archive.write(root / name, "ant-farm-of-madness/" + name)
    print(out, len(files))
