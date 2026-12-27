import os, tempfile,sys,ast,asyncio,time
from pathlib import Path
from types import SimpleNamespace
from uuid import uuid4
p=Path('custom_components/speicherkarte')
sys.path.insert(0,str(p))
from scan import scan,readable
tree=ast.parse((p/'__init__.py').read_text())
tree.body=[n for n in tree.body if isinstance(n,(ast.FunctionDef,ast.AsyncFunctionDef))]
for n in tree.body:n.decorator_list=[]
DOMAIN='speicherkarte'
exec(compile(tree,'handlers','exec'))
async def test():
 with tempfile.TemporaryDirectory() as d:
  root=Path(d)
  sub=root/'a'/'b';sub.mkdir(parents=True)
  f=sub/'large';f.write_bytes(b'a'*12345)
  os.link(f,sub/'alias')
  os.symlink(root,sub/'loop')
  assert readable({'config':d,'missing':d+'/none','link':sub/'loop'})==['config']
  s=scan(d)
  assert len(s['nodes'])==4 and s['skipped']==2 and all(n['size']==f.stat().st_blocks*512 for n in s['nodes'])
  assert scan(d,limit=1)['partial']
  for i in range(4050):(root/str(i)).touch()
  state={'active':True,'lock':asyncio.Lock()}
  hass=SimpleNamespace(config=SimpleNamespace(config_dir=d),data={DOMAIN:state},async_add_executor_job=asyncio.to_thread)
  replies=[];errors=[]
  conn=SimpleNamespace(send_result=lambda i,r:replies.append(r),send_error=lambda i,e,t:errors.append(e))
  msg=dict(id=1,root='config',offset=0,refresh=False)
  await snapshot(hass,conn,msg)
  a=replies[-1]
  assert a['count']==4054 and len(a['nodes'])==4000
  await snapshot(hass,conn,dict(msg,offset=4000,token=a['token']))
  assert len(replies[-1]['nodes'])==54
  await snapshot(hass,conn,dict(msg,offset=4000,token='wrong'))
  state['active']=False
  await snapshot(hass,conn,msg)
  assert errors==['expired','inactive']
  print('metadata, partial scan, hardlinks, symlinks, chunking, cache and unload passed')
asyncio.run(test())
