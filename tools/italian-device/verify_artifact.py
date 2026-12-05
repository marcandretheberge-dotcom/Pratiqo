"""Check the downloaded internal IPA/APK against the locally verified Italian pack."""
from hashlib import sha256
from pathlib import Path
import re
import sys
from zipfile import ZipFile

root = Path(__file__).resolve().parents[2]
prepared = root / "apps/mobile/src/offline/italian/prepared"
revision = re.search(rb'"revision":"([a-f0-9]{64})"', (prepared / "index.js").read_bytes())[1]
chunks = {sha256(p.read_bytes()).digest(): p.stat().st_size for p in prepared.glob("course*.db")}
revisions = [revision]
if "--courses" in sys.argv:
    for language in ["anglais","espagnol","francais-quebec","allemand","portugais-bresil","japonais","mandarin"]:
        folder = prepared.parents[1] / "courses" / "prepared" / language
        manifest = (folder / "index.js").read_bytes()
        revisions.append(re.search(rb'"revision":"([a-f0-9]{64})"', manifest)[1])
        names = re.findall(rb'require\("\./(course\d+\.db)"\)', manifest)
        assert names, language
        for name in names:
            chunk = (folder / name.decode()).read_bytes()
            chunks[sha256(chunk).digest()] = len(chunk)
assert chunks, "No local pack"
artifact = Path(sys.argv[1])
with ZipFile(artifact) as z:
    entries = z.infolist()
    bundles = [i for i in entries if i.filename.endswith(("/main.jsbundle", "/index.android.bundle"))]
    assert len(bundles) == 1
    bundle = z.read(bundles[0])
    assert all(rev in bundle for rev in revisions), "Missing course"
    assert b"PratiqoMobile/1.0" not in bundle, "Contains the online shell"
    actual = {sha256(z.read(i)).digest() for i in entries if i.file_size in chunks.values()}
    assert chunks.keys() <= actual, "Incomplete recordings or player"
print(f"{artifact.suffix}: {len(revisions)} correct course revisions and all {len(chunks)} private data chunks")
