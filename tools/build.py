#!/usr/bin/env python3
"""更新快取清單：改過 units.*.js 或 img/ 之後執行一次。
- units 檔依內容重新命名（units.<hash>.js），index.html 的引用跟著改
- sw.js 的 ASSETS 清單與 CACHE 版本跟著更新，學生端下次開啟就會抓新檔"""
import os,re,hashlib,json
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
h=lambda b:hashlib.sha1(b).hexdigest()[:8]
idx=open(f"{R}/index.html",encoding="utf-8").read()
uf=[f for f in os.listdir(R) if re.match(r"units\.[0-9a-f]{8}\.js$",f)]
assert len(uf)==1,uf
data=open(f"{R}/{uf[0]}","rb").read(); new=f"units.{h(data)}.js"
if new!=uf[0]:
    os.rename(f"{R}/{uf[0]}",f"{R}/{new}"); idx=idx.replace(uf[0],new)
    open(f"{R}/index.html","w",encoding="utf-8").write(idx)
assets=["./"+new]+sorted("./img/"+d+"/"+f for d in ("aero","zb") for f in os.listdir(f"{R}/img/{d}"))
sw=open(f"{R}/sw.js",encoding="utf-8").read()
ver=h(("".join(assets)).encode())
sw=re.sub(r'const CACHE = "[^"]*";',f'const CACHE = "aero-{ver}";',sw)
sw=re.sub(r"const ASSETS = \[.*?\];",f"const ASSETS = {json.dumps(assets)};",sw,flags=re.S)
open(f"{R}/sw.js","w",encoding="utf-8").write(sw)
print(new,len(assets),"assets, cache",ver)
