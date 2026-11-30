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
assert chunks, "No local pack"
artifact = Path(sys.argv[1])
with ZipFile(artifact) as z:
    entries = z.infolist()
    bundles = [i for i in entries if i.filename.endswith(("/main.jsbundle", "/index.android.bundle"))]
    assert len(bundles) == 1 and revision in z.read(bundles[0]), "Incorrect or missing Italian course"
    actual = {sha256(z.read(i)).digest() for i in entries if i.file_size in chunks.values()}
    assert chunks.keys() <= actual, "Incomplete recordings or player"
print(f"{artifact.suffix}: correct course revision and all {len(chunks)} private data chunks")
