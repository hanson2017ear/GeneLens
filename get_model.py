"""Optional download for the small submission package. No package manager needed."""
from pathlib import Path
from hashlib import sha256
from http.client import HTTPException
import urllib.request
import time
import sys

RUNTIME = Path(__file__).resolve().parent / 'runtime'
MODELS = {
    'lite': ('Qwen3 0.6B', 'Qwen/Qwen3-0.6B-GGUF', 'Qwen3-0.6B-Q8_0.gguf', 639446688,
             '9465e63a22add5354d9bb4b99e90117043c7124007664907259bd16d043bb031'),
    'plus': ('Qwen3 4B', 'unsloth/Qwen3-4B-Instruct-2507-GGUF', 'Qwen3-4B-Instruct-2507-Q4_K_M.gguf', 2497281120,
             '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597')
}

def verify(path,expected):
    digest = sha256()
    with path.open('rb') as f:
        while block := f.read(1024*1024):
            digest.update(block)
    return digest.hexdigest()==expected

def download(url,temp,size):
    for attempt in range(3):
        offset = temp.stat().st_size if temp.exists() else 0
        if offset>=size:
            offset = 0
        request = urllib.request.Request(url,headers={'Range':f'bytes={offset}-'} if offset else {})
        try:
            with urllib.request.urlopen(request,timeout=120) as res:
                if res.status==206:
                    expected = f'bytes {offset}-{size-1}/{size}'
                    if res.headers.get('Content-Range')!=expected:
                        raise ValueError('服务器返回的文件范围不匹配。')
                elif res.status==200:
                    offset = 0
                else:
                    raise OSError('下载服务没有正常响应。')
                with temp.open('ab' if offset else 'wb') as f:
                    while block := res.read(1024*1024):
                        if f.tell()+len(block)>size:
                            raise ValueError('文件大小异常')
                        f.write(block)
                        if f.tell()//(10*1024*1024)!=(f.tell()-len(block))//(10*1024*1024):
                            print(f'\r已下载 {f.tell()/1e6:.1f} / {size/1e6:.1f} MB',end='',flush=True)
                    if f.tell()!=size:
                        raise OSError('文件还未下载完整。')
            return
        except (OSError,HTTPException):
            if attempt==2:
                raise
            print('\n网络暂时中断，正在重试…',flush=True)
            time.sleep(3)

def main(mode):
    label,repo,filename,size,expected = MODELS[mode]
    target = RUNTIME / filename
    url = f'https://www.modelscope.cn/models/{repo}/resolve/master/{filename}'
    if target.exists() and verify(target,expected):
        print(label+' 已就绪，校验通过。直接打开“一键启动”即可。')
        return
    temp = target.with_suffix('.part')
    if not temp.exists() or temp.stat().st_size!=size or not verify(temp,expected):
        print(f'正在下载 {label}，共 {size/1e6:.1f} MB。请保持联网。',flush=True)
        download(url,temp,size)
    if not verify(temp,expected):
        raise ValueError('文件校验失败')
    temp.replace(target)
    print('\n下载和校验完成。请刷新已打开的网页，或双击“一键启动”。')

if __name__=='__main__':
    try:
        main('plus' if '--plus' in sys.argv else 'lite')
    except (ValueError,OSError,HTTPException) as e:
        raise SystemExit(f'\n没有完成下载。请检查网络和磁盘空间，再重新运行。{e}')
