"""Build the reproducible, read-only baseline. Browser edits are stored separately."""
import collections
import gzip
import hashlib
import json
import re
import shutil
import sqlite3
import tarfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / 'resources'
OUT = ROOT / 'GeneLens' / 'dist'
BRIEFS = {
    'TP53': 'TP53 编码肿瘤抑制蛋白 p53。当细胞受到 DNA 损伤等压力时，p53 会调节下游基因的表达，使细胞暂停分裂、修复 DNA，或在损伤严重时启动细胞凋亡。',
    'BRCA1': 'BRCA1 编码一种抑癌蛋白，参与修复 DNA 双链断裂。它与其他修复蛋白协作，帮助细胞在分裂时维持基因组稳定。',
    'BRCA2': 'BRCA2 参与同源重组修复，帮助细胞利用完整的 DNA 模板修复断裂的 DNA，维持基因组稳定。',
    'MYC': 'MYC 编码一种转录因子。它与 MAX 蛋白结合，调节与细胞生长、细胞周期和凋亡相关的基因表达。',
    'EGFR': 'EGFR 编码表皮生长因子受体。它位于细胞膜上，结合生长因子后将信号传入细胞，调节细胞生长和分裂。',
    'KRAS': 'KRAS 编码一种小型 GTP 酶。它像分子开关一样传递细胞内信号，调控生长和分裂。',
    'GAPDH': 'GAPDH 编码甘油醛-3-磷酸脱氢酶，催化糖酵解中的一个关键步骤，帮助细胞从葡萄糖中获取能量。',
    'METTL3': 'METTL3 编码 RNA 甲基转移酶复合体的催化亚基，参与在 RNA 的腺苷上形成 m⁶A 修饰。这里的位点统计只描述 METTL3 自身的 RNA。',
    'ACTB': 'ACTB 编码 β-肌动蛋白，是细胞骨架的重要组成部分，参与维持细胞形态、细胞运动和信号传递。',
    'MALAT1': 'MALAT1 产生一条长链非编码 RNA。成熟的 MALAT1 依靠末端的三链结构保持稳定，主要定位于细胞核，参与调节基因表达和 RNA 加工。',
    'APOE': 'APOE 编码载脂蛋白 E，帮助富含甘油三酯的脂蛋白与细胞受体结合，参与脂质运输和清除。',
    'HBB': 'HBB 编码成人血红蛋白的 β 链。它与 α 链一起组成血红蛋白，帮助红细胞运输氧气。',
    'ESR1': 'ESR1 编码雌激素受体 α。它与雌激素结合后可调节靶基因的转录，使细胞响应激素信号。',
    'PTEN': 'PTEN 编码一种具有脂质磷酸酶活性的抑癌蛋白。它降低细胞内 PIP3 水平，限制促进生长和存活的信号。',
    'TNF': 'TNF 编码肿瘤坏死因子，主要由巨噬细胞等分泌，可通过细胞表面的受体调节炎症反应和细胞存活。',
    'IL6': 'IL6 编码细胞因子白细胞介素 6，参与炎症反应、免疫调节和 B 细胞成熟。',
    'BCL2': 'BCL2 编码一种主要位于线粒体外膜的蛋白，可抑制部分细胞的凋亡，帮助这些细胞存活。',
    'CDKN1A': 'CDKN1A 编码 p21 蛋白，可抑制细胞周期依赖性激酶的活性，调控细胞周期进程。',
    'VEGFA': 'VEGFA 编码血管内皮生长因子 A，可促进血管内皮细胞增殖和迁移，参与新血管形成。',
    'STAT3': 'STAT3 编码一种信号转导及转录激活蛋白。它响应细胞因子等信号，进入细胞核后调节靶基因表达。',
    'INS': 'INS 编码胰岛素前体。前体经过加工形成胰岛素，参与调节血糖、糖类代谢和脂质代谢。',
    'CDKN2A': 'CDKN2A 通过不同转录本产生多种蛋白，参与限制细胞周期进程和抑制异常增殖。',
    'ERBB2': 'ERBB2 编码受体酪氨酸激酶 HER2。它能与其他表皮生长因子受体家族成员配对，促进信号传递。',
    'XIST': 'XIST 产生长链非编码 RNA，在一条 X 染色体上积累并参与该染色体的转录沉默，帮助平衡基因表达剂量。'
}

def rows(name):
    with gzip.open(SRC / name, 'rt', encoding='utf-8') as f:
        for line in f:
            if not line.startswith('#'):
                yield line.rstrip('\n').split('\t')

def records(kind):
    with tarfile.open(SRC / f'{kind}.hg38.tar.gz', 'r|gz') as archive:
        entry = archive.next()
        assert entry.isfile() and entry.size < 500_000_000
        for line in archive.extractfile(entry):
            if not line.startswith((b'ENSG', b'ENST')):
                continue
            r = line.decode('utf-8').rstrip().split('\t')
            assert len(r) == 22
            counts = tuple(map(int, r[5:21:2]))
            assert min(counts) >= 0 and sum(counts) == int(r[21])
            yield r, counts

def build():
    summaries = {}
    for r in rows('refseq.gz'):
        if r[17]:
            summaries.setdefault(r[6], r[17].strip())
    genes, owners = [], collections.defaultdict(list)
    for r in rows('human.gz'):
        if r[0] != '9606' or r[9] == 'biological-region':
            continue
        gid = int(r[1])
        ids = re.findall(r'Ensembl:(ENSG\d+)', r[5])
        ensg = ids[0] if len(ids) == 1 else ''
        if ensg:
            owners[ensg].append(gid)
        genes.append((gid, r[2], r[8], '' if r[4]=='-' else r[4], r[9],
                      r[7] if r[7]!='-' else r[6], ensg, summaries.get(r[1], ''),
                      BRIEFS.get(r[2], ''), ''))
    mapped = {e:v[0] for e,v in owners.items() if len(v)==1}
    tmp = SRC / 'working.sqlite'
    db = sqlite3.connect(tmp)
    db.executescript("""
        DROP TABLE IF EXISTS genes;
        DROP TABLE IF EXISTS mods;
        DROP TABLE IF EXISTS evidence;
        CREATE TABLE genes(id INTEGER PRIMARY KEY, symbol TEXT COLLATE NOCASE, name TEXT,
          aliases TEXT, kind TEXT, locus TEXT, ensg TEXT COLLATE NOCASE, summary TEXT, zh TEXT, synced TEXT);
        CREATE TABLE mods(gid INTEGER REFERENCES genes(id), acc TEXT COLLATE NOCASE,
          m6a INTEGER, m1a INTEGER, m5c INTEGER, m7g INTEGER, psi INTEGER, nm INTEGER,
          editing INTEGER, other INTEGER, source TEXT, changed TEXT);
        CREATE TABLE evidence(gid INTEGER PRIMARY KEY REFERENCES genes(id), sites TEXT);
    """)
    db.executemany('INSERT INTO genes VALUES (?,?,?,?,?,?,?,?,?,?)', genes)
    included = set()
    transcripts = collections.defaultdict(set)
    for kind in ('genes','trans'):
        for r,counts in records(kind):
            gene_row = kind=='genes'
            key = r[0 if gene_row else 1].split('.')[0]
            if key not in mapped or (not gene_row and key not in included):
                continue
            gid = mapped[key]
            groups = []
            for n,raw in zip(counts, r[6:21:2]):
                ids = [int(s.rsplit('_',1)[1]) for s in raw.split(',')] if n else []
                assert len(set(ids)) == n
                groups.append(ids)
            if not gene_row:
                # A transcript occurs once per annotated region. Deduplicate by type and modID.
                transcripts[gid,r[0]].update(n*8+i for i,ids in enumerate(groups) for n in ids)
                continue
            included.add(key)
            db.execute('INSERT INTO evidence VALUES (?,?)', (gid,json.dumps(groups,separators=(',',':'))))
            db.execute("INSERT INTO mods VALUES (?,?,?,?,?,?,?,?,?,?,'','')", (gid,r[0],*counts))
    for (gid,acc),sites in sorted(transcripts.items()):
        counts = [0]*8
        for site in sites:
            counts[site%8] += 1
        db.execute("INSERT INTO mods VALUES (?,?,?,?,?,?,?,?,?,?,'','')", (gid,acc,*counts))
    transcripts.clear()
    db.executescript("""
        CREATE INDEX symbol_idx ON genes(symbol);
        CREATE INDEX ensg_idx ON genes(ensg) WHERE ensg!='';
        CREATE INDEX parent_idx ON mods(gid);
        CREATE UNIQUE INDEX access_idx ON mods(acc);
        ANALYZE;
        VACUUM;
    """)
    assert db.execute("PRAGMA integrity_check").fetchone()[0]=='ok'
    assert db.execute("SELECT m6a,m1a,m5c,editing FROM mods WHERE gid=7157 AND acc LIKE 'ENSG%'").fetchone()==(49,2,3,8)
    print('genes, summaries, gene profiles, transcript profiles, records')
    print(len(genes), sum(bool(g[7]) for g in genes), len(included),
          db.execute("SELECT count(*) FROM mods WHERE acc LIKE 'ENST%'").fetchone()[0],
          db.execute("SELECT sum(m6a+m1a+m5c+m7g+psi+nm+editing+other) FROM mods WHERE acc LIKE 'ENSG%'").fetchone()[0])
    print(db.execute("SELECT * FROM mods WHERE gid=7157 LIMIT 4").fetchall())
    db.close()
    target = ROOT / 'GeneLens.sqlite'
    tmp.replace(target)
    with target.open('rb') as raw, gzip.open(OUT/'genes.gz','wb',compresslevel=6) as out:
        shutil.copyfileobj(raw,out)
    for path in [target, OUT/'genes.gz', *[SRC/n for n in ['human.gz','refseq.gz','genes.hg38.tar.gz','trans.hg38.tar.gz']]]:
        print(path.name,path.stat().st_size,hashlib.sha256(path.read_bytes()).hexdigest())

if __name__ == '__main__':
    build()
