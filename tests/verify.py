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

import types, importlib
pkg = types.ModuleType("storage_fixture")
pkg.__path__ = [str(p)]
sys.modules[pkg.__name__] = pkg
opt = importlib.import_module("storage_fixture.optimize")
audit, discard = opt.audit, opt.discard


async def test_optimize():
    with tempfile.TemporaryDirectory() as d:
        root = Path(d)
        folder = root / 'custom_components' / 'demo'
        cache = folder / '__pycache__'
        cache.mkdir(parents=True)
        old = time.time() - 31 * 86400

        def write(path):
            path.write_text('fixture')
            os.utime(path, (old, old))
            return path

        source = write(folder / 'demo.py')
        f = write(cache / 'demo.cpython-314.pyc')
        write(cache / 'unknown.cpython-314.pyc')
        write(root / 'home-assistant.log.1')
        write(root / 'x.tmp')
        write(root / 'old.zip')
        write(root / 'home-assistant_v2.db')
        (root / '.storage').mkdir()
        write(root / '.storage' / 'private.old')
        os.symlink(source, cache / 'demo.cpython-311.pyc')
        report, choices = audit(d)
        assert sorted(i['kind'] for i in report['items']) == ['archive','cache','log','temp']
        assert len(choices) == 1
        selection = list(choices.values())
        f.write_text('changed')
        assert discard(d, selection)['skipped'] == 1
        assert not audit(d)[1]
        write(f)
        os.link(f, folder / 'alias')
        assert not audit(d)[1]
        (folder / 'alias').unlink()
        selection = list(audit(d)[1].values())
        cache.rename(folder / 'real')
        cache.symlink_to(folder / 'real')
        assert discard(d, selection)['skipped'] == 1
        cache.unlink()
        (folder / 'real').rename(cache)
        source.unlink()
        assert discard(d, selection)['skipped'] == 1
        write(source)
        entry = SimpleNamespace(data={})
        state = dict(active=True, lock=asyncio.Lock(), entry=entry)
        hass = SimpleNamespace(config=SimpleNamespace(config_dir=d), data={DOMAIN:state},
            config_entries=SimpleNamespace(async_update_entry=lambda e,data:setattr(e,'data',data)),
            async_add_executor_job=asyncio.to_thread)
        results, errors = [], []
        conn = SimpleNamespace(user=SimpleNamespace(id='a'),send_result=lambda i,r:results.append(r),
                               send_error=lambda i,e,t:errors.append(e))
        await analyze(hass,conn,dict(id=1))
        msg = dict(id=2,ids=list(state['review'][3]),token=results[-1]['token'],confirm=True)
        await clean(hass,conn,dict(msg,ids=['/config/home-assistant_v2.db']))
        await clean(hass,conn,dict(msg,confirm=False))
        conn.user.id='b'
        await clean(hass,conn,msg)
        conn.user.id='a'
        saved=state['review']
        state['review']=(*saved[:2],time.monotonic()-601,saved[3])
        await clean(hass,conn,msg)
        assert f.exists() and len(errors)==4
        state['review']=saved
        await clean(hass,conn,msg)
        assert results[-1]==dict(removed=1,skipped=0)
        await clean(hass,conn,msg)
        assert len(errors)==5 and not f.exists() and source.exists()
        assert (root/'home-assistant_v2.db').exists()
        global persistent_notification
        notices=[]
        persistent_notification=SimpleNamespace(async_create=lambda *a,**kw:notices.append(kw))
        await schedule(hass,conn,dict(id=3,enabled=True))
        entry.data['last_check']=0
        await weekly(hass,state,entry)
        await weekly(hass,state,entry)
        assert len(notices)==1 and (root/'x.tmp').exists()
        print('audit, protected files, links, stale selection, user binding, confirmation and weekly check passed')


asyncio.run(test_optimize())
