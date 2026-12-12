"""Build the browser's human crosswalk and GEO example from public tables only."""
import argparse
import csv
import gzip
import hashlib
import json
import math
from pathlib import Path
import re
import statistics
from urllib.parse import urlencode
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
MATRIX = "GSE61989_series_matrix.txt.gz"
PLATFORM = "GPL6244.annot.gz"
UNIPROT = "uniprot-repeat.tsv.gz"
URL = {
    MATRIX: "https://ftp.ncbi.nlm.nih.gov/geo/series/GSE61nnn/GSE61989/matrix/" + MATRIX,
    PLATFORM: "https://ftp.ncbi.nlm.nih.gov/geo/platforms/GPL6nnn/GPL6244/annot/" + PLATFORM,
    UNIPROT: "https://rest.uniprot.org/uniprotkb/stream?" + urlencode(dict(
        query="(reviewed:true) AND (organism_id:9606)", format="tsv",
        fields="accession,gene_primary,xref_geneid,length,ft_domain,xref_pdb,ft_repeat,ec",
        compressed="true")),
}


def expression(folder):
    annotation = {}
    with gzip.open(folder / PLATFORM, "rt", encoding="utf8") as f:
        for line in f:
            if line.startswith("ID\t"):
                assert line.split("\t")[2:4] == ["Gene symbol", "Gene ID"]
                break
        for line in f:
            if line.startswith("!"):
                break
            k, _, symbol, gid, *_ = line.split("\t")
            ids = sorted({int(v) for v in gid.split("///") if v.strip().isdigit()})
            assert k not in annotation
            annotation[k] = (symbol, ids)
    rows = []
    with gzip.open(folder / MATRIX, "rt", encoding="utf8") as f:
        reader = csv.reader(f, delimiter="\t")
        for line in reader:
            if not line:
                continue
            if line[0] == "!Sample_title":
                titles = line[1:]
            if line[0] == "!Sample_platform_id":
                assert line[1:] == ["GPL6244"] * 12
            if line[0] == "ID_REF":
                samples = line[1:]
                break
        assert samples == [f"GSM{i}" for i in range(1517967, 1517979)]
        groups = ["RISC-free control", "siYAP RNA #1", "siYAP RNA #2"]
        assert all(t.startswith(groups[i // 4] + " transfected,") for i, t in enumerate(titles))
        for key, *cells in reader:
            if key.startswith("!"):
                break
            values = list(map(float, cells))
            assert len(values) == len(samples) and all(map(math.isfinite, values))
            symbol, gids = annotation.get(key, ("", []))
            rows.append([key, symbol, gids, values])
    assert len(rows) == len(set(r[0] for r in rows)) == 28549
    assert [r[0] for r in rows if 332 in r[2]] == ["8010260", "8018860"]
    return dict(rows=rows, samples=samples, medians=[statistics.median(v) for v in zip(*(r[3] for r in rows))])


def crosswalk(folder):
    ref, uni = {}, {}
    with gzip.open(ROOT / "resources/refseq.gz", "rt", encoding="utf8") as f:
        for line in f:
            r = line.split("\t")
            if r[6].isdigit() and r[4].startswith(("NM_", "NR_")):
                ref.setdefault(int(r[6]), set()).add((r[4], r[5]))
    with gzip.open(folder / UNIPROT, "rt", encoding="utf8") as f:
        assert f.readline().startswith("Entry\tGene Names (primary)\tGeneID\tLength")
        for line in f:
            acc, _, genes, length, domains, pdb, repeats, _ = line.rstrip("\r\n").split("\t")
            features = [[int(a), int(b), label] for a, b, label in
                        re.findall(r'(?:DOMAIN|REPEAT) (\d+)\.\.(\d+); /note="([^"]+)"', domains + " " + repeats)]
            item = [acc, int(length), sorted(features), pdb.strip(";").split(";") if pdb else []]
            for gid in set(genes.split(";")):
                if gid.isdigit():
                    uni.setdefault(int(gid), []).append(item)
    assert len(uni) > 18000 and uni[332][0][0] == "O15392"
    return dict(ref={k: sorted(v) for k, v in ref.items()}, uni=uni)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--folder", type=Path, default=ROOT / ".genelens-publication")
    ap.add_argument("--download", action="store_true")
    ap.add_argument("--release", help="UniProt release of already downloaded TSV")
    args = ap.parse_args()
    folder, release = args.folder, args.release
    if args.download:
        folder.mkdir(exist_ok=True)
        for name, url in URL.items():
            with urlopen(url, timeout=150) as response:
                raw = response.read()
                if name == UNIPROT:
                    release = response.headers["X-UniProt-Release"]
                gzip.decompress(raw)
                (folder / name).write_bytes(raw)
    if not release:
        ap.error("Provide --release for a cached UniProt input, or use --download")
    data = dict(**expression(folder), **crosswalk(folder), release=release, urls=URL)
    data["sha256"] = {f.name: hashlib.sha256(f.read_bytes()).hexdigest()
                      for f in [*(folder / n for n in URL), ROOT / "resources/refseq.gz"]}
    raw = json.dumps(data, separators=(",", ":"), sort_keys=True).encode()
    out = ROOT / "GeneLens/dist/study-data.gz"
    out.write_bytes(gzip.compress(raw, mtime=0))
    print(out.name, out.stat().st_size, len(data["ref"]), len(data["uni"]), data["medians"])


if __name__ == "__main__":
    main()
