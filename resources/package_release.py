"""Build the two Windows ZIPs locally, or the five GitHub release assets in CI."""
import argparse
import hashlib
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from get_model import MODELS

PREFIX = 'GeneLens作业/'
OFFLINE = 'GeneLens-offline-win64.zip'
PART_SIZE = 1600 * 1024 * 1024
BLOCK = 1024 * 1024
COMMON = (
    '一键启动.cmd', '下载本地模型.cmd', '下载增强模型.cmd', '使用说明与课堂演示.txt',
    'start.py', 'local_chat.py', 'get_model.py', 'GeneLens-TP53查询报告.html', 'GeneLens-双基因对比报告.html',
    'resources/GeneLens-QR.png',
)
FULL = (
    'README.md', 'build_db.py', 'GeneLens.sqlite', 'resources/check.cjs',
    'resources/build_study.py', 'resources/test_study.cjs',
    'resources/test_questions.cjs', 'resources/test_chat.cjs',
    'resources/test_runtime.py', 'resources/human.gz', 'resources/refseq.gz',
    'resources/genes.hg38.tar.gz', 'resources/trans.hg38.tar.gz',
)


def common_files():
    # Do not glob the working tree. Only distribute versioned web and runtime files.
    tree = subprocess.check_output(
        ['git', 'ls-files', '-z', '--', 'GeneLens/dist/', 'runtime/'], cwd=ROOT
    ).decode('utf-8').split('\0')
    paths = [p for p in tree if p and not p.endswith('.gguf')]
    for name in ('GeneLens/dist/genes.gz', 'runtime/llama-server.exe', 'runtime/python/python.exe'):
        if name not in paths:
            raise ValueError(f'Missing tracked file: {name}')
    return [*COMMON, *paths]


def write_member(archive, name, stream, size):
    # Stable timestamp, order and Windows attributes across the two build hosts.
    info = ZipInfo(PREFIX + name, date_time=(2026, 12, 13, 0, 0, 0))
    info.create_system = 0
    info.external_attr = 0x20
    info.compress_type = ZIP_STORED if name.endswith(('.gz', '.png', '.gguf', '.zip')) else ZIP_DEFLATED
    info.file_size = size
    with archive.open(info, 'w') as target:
        shutil.copyfileobj(stream, target, BLOCK)
    if info.file_size != size:
        raise ValueError(f'Unexpected size: {name}')


def digest(stream):
    h = hashlib.sha256()
    while chunk := stream.read(BLOCK):
        h.update(chunk)
    return h.hexdigest()


def build(path, base, full=False, seed=None):
    files = base + list(FULL) if full else base
    models = {'runtime/' + name: (size, sha) for _, _, name, size, sha in MODELS.values()} if full else {}
    with ZipFile(path, 'w') as out:
        for name in files:
            source = ROOT / name
            if source.is_symlink() or not source.resolve().is_relative_to(ROOT):
                raise ValueError(f'Unexpected path: {name}')
            with source.open('rb') as f:
                write_member(out, name, f, source.stat().st_size)
        for name, (size, _) in models.items():
            # Reuse weights only. Never extract files or run code from an older release.
            with seed.open(PREFIX + name) if seed else (ROOT / name).open('rb') as f:
                write_member(out, name, f, size)
    with ZipFile(path) as package:
        if package.namelist() != [PREFIX + name for name in [*files, *models]]:
            raise ValueError('Unexpected ZIP contents')
        # A complete read verifies each member CRC. Check the two GGUF digests independently.
        for name in [*files, *models]:
            with package.open(PREFIX + name) as f:
                if name in models:
                    if digest(f) != models[name][1]:
                        raise ValueError(f'Model SHA-256 mismatch: {name}')
                else:
                    while f.read(BLOCK):
                        pass
    print(f'Verified {path.name}: {path.stat().st_size:,} bytes', flush=True)


def windows_joiner(sha):
    text = f'''@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0" || goto fail
set "archive={OFFLINE}"
set "part=%archive%.%RANDOM%.part"
if exist "%archive%" goto existing
if exist "%part%" goto fail
if not exist "%archive%.001" goto fail
if not exist "%archive%.002" goto fail
echo 正在合并并校验完整离线版，请保留此窗口。
copy /b "%archive%.001"+"%archive%.002" "%part%" >nul || goto fail
certutil -hashfile "%part%" SHA256 | findstr /i /x "{sha}" >nul || goto fail
ren "%part%" "%archive%" || goto fail
goto done
:existing
certutil -hashfile "%archive%" SHA256 | findstr /i /x "{sha}" >nul || goto fail
:done
echo 校验通过。请解压 %archive%，再双击“一键启动.cmd”。
pause
exit /b 0
:fail
echo 合并或校验失败。请核对两份分卷、剩余空间和文件名。已有 ZIP 不会被覆盖。
pause
exit /b 1
'''
    return text.replace('\n', '\r\n').encode('utf-8')


def release_assets(lite, full, dest):
    if not PART_SIZE < full.stat().st_size <= 2 * PART_SIZE:
        raise ValueError('Offline ZIP does not fit two parts')
    lite = lite.replace(dest / 'GeneLens-lite-win64.zip')
    with lite.open('rb') as f:
        hashes = {lite.name: digest(f)}
    combined = hashlib.sha256()
    with full.open('rb') as source:
        for number in (1, 2):
            path = dest / f'{OFFLINE}.{number:03d}'
            h = hashlib.sha256()
            with path.open('wb') as part:
                while part.tell() < PART_SIZE and (chunk := source.read(min(BLOCK, PART_SIZE - part.tell()))):
                    part.write(chunk)
                    combined.update(chunk)
                    h.update(chunk)
            hashes[path.name] = h.hexdigest()
    joiner = dest / 'Join-GeneLens.cmd'
    joiner.write_bytes(windows_joiner(combined.hexdigest()))
    hashes[joiner.name] = hashlib.sha256(joiner.read_bytes()).hexdigest()
    hashes[OFFLINE] = combined.hexdigest()
    (dest / 'SHA256SUMS.txt').write_text(''.join(f'{sha}  {name}\n' for name, sha in hashes.items()), encoding='ascii', newline='\n')


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--seed', type=Path, help='Existing verified ZIP supplying only the two GGUF files')
    cli.add_argument('--release-dir', type=Path, help='Write GitHub assets instead of the local ZIPs')
    args = cli.parse_args()
    dest = args.release_dir or ROOT
    dest.mkdir(exist_ok=True, parents=True)
    base = common_files()
    with TemporaryDirectory(dir=dest) as tmp:
        lite, full = Path(tmp) / 'GeneLens-精简提交版.zip', Path(tmp) / 'GeneLens-完整离线版.zip'
        build(lite, base)
        if args.seed:
            with ZipFile(args.seed) as seed:
                build(full, base, full=True, seed=seed)
        else:
            build(full, base, full=True)
        if args.release_dir:
            release_assets(lite, full, dest)
        else:
            for package in (lite, full):
                package.replace(dest / package.name)


if __name__ == '__main__':
    main()
