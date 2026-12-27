const assert=require('node:assert')
class Element{
 showModal(){this.open=true}
getAttribute(k){return this[k]} setAttribute(k,v){this[k]=v}
 constructor(){this.style={};this.children=[];this.value='';this.classList={toggle(){}}}
 set innerHTML(str){if(str.startsWith('<span>')||str.startsWith('<i>'))this.children=Array.from({length:4},()=>new Element())}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(){this.children=[]}
 attachShadow(){const els={};return this.shadowRoot={querySelector:s=>els[s]??=new Element()}}
}
global.document={createElement:()=>new Element()}
global.HTMLElement=Element
global.ResizeObserver=class{observe(){}}
global.customElements={get:()=>false,define:(s,c)=>global.Panel=c}
require('../custom_components/speicherkarte/panel.js')
const nodes=JSON.parse(require('fs').readFileSync('docs/demo.html','utf8').match(/nodes:(\[.*\]),timestamp/)[1])
async function test(width){
 const p=new Panel();p.connectedCallback();p.map.clientWidth=width;p.map.clientHeight=400
 p.api={callWS:async req=>req.type.endsWith('areas')?['config']:({nodes,timestamp:12345})}
 await p.load()
console.log(p.q('#warn').textContent)
 const tile=p.map.children[0]
 const area=b=>b.style.cssText.match(/(?:width|height):[\d.]+/g).reduce((a,v)=>a*Number(v.split(':')[1]),1)
 assert(Math.abs(area(tile)/(width*400)-6/16)<0.00001)
 assert(Math.abs(p.map.children.reduce((a,b)=>a+area(b),0)-width*400)<.01)
 const twice=b=>{b.onclick({detail:1});b.onclick({detail:1})}
 twice(tile);assert.equal(p.total,6*2**30)
 twice(p.map.children[0]);assert.equal(p.total,4*2**30)
 p.q('nav').children[0].onclick();assert.equal(p.total,6*2**30)
 await p.load(true);assert.equal(p.total,6*2**30)
 p.go(0);p.q('#search').value='leer';p.list();twice(p.q('#rows').children[0]);assert.equal(p.total,0)
 await p.load();assert.equal(p.q('#groups').children.length,3);p.q('#groups').children[0].onclick();p.q('#hits').children[1].onclick();assert.equal(p.selected.name,'home-assistant_v2.db');p.q('#groups').children[2].onclick();p.q('#hits').children[1].onclick();assert.equal(p.path.at(-1).name,'hacs')
 assert(p.q('dialog').open)
 p.q('dialog').open=false
 p.go(0)
 const file=p.map.children.find(b=>b.item.name==='home-assistant_v2.db')
 file.onclick({detail:2})
 assert(p.q('dialog').open)
 assert.equal(p.q('#filePath').textContent,'/config/home-assistant_v2.db')
 tile.isConnected=true
 tile.ondblclick({preventDefault(){}})
 assert.equal(p.total,6*2**30)
 for(const id of ['apps_data','addons_data']){
  p.api.callWS=async req=>{
   assert.equal(req.params.max_depth,4)
   return {total_bytes:100,used_bytes:80,children:[{id,used_bytes:40,children:[{label:'small',used_bytes:10},{label:'big',used_bytes:30}]}]}
  }
  await p.capacity()
  const [metrics,bar,legend,apps]=p.q('#disk').children
  assert.equal(metrics.children[2].children[1].textContent,'20 B')
  assert.equal(bar.children.map(n=>parseFloat(n.style.width)).reduce((a,b)=>a+b),100)
  assert.equal(apps.children[1].children[0].textContent,'big')
 }
 p.api.callWS=async req=>{if(req.endpoint==='/host/info')return {disk_total:80,disk_free:12};throw Error()}
 await p.capacity()
 assert.equal(p.q('#disk').children[0].children[2].children[1].textContent,'12 GiB')
 p.api.callWS=async()=>{throw Error()}
 await p.capacity()
 assert.equal(p.q('#disk').children.length,0)
 const drive=new Panel()
 drive.connectedCallback()
 drive.map.clientWidth=width;drive.map.clientHeight=400
 const unit=2**30
 drive.api={callWS:async req=>{
  if(req.type.endsWith('areas'))return ['config']
  if(req.type.endsWith('scan'))return {nodes,timestamp:12345}
  if(req.endpoint==='/host/info')return {disk_total:100,disk_used:75,disk_free:20}
  return {total_bytes:100*unit,used_bytes:80*unit,children:[
   {id:'system',used_bytes:24*unit},
   {id:'homeassistant',used_bytes:16*unit},
   {id:'addons_data',used_bytes:40*unit,children:[
    {label:'app',used_bytes:40*unit,children:[{label:'build',used_bytes:31*unit}]}
   ]}
  ]}
 }}
 await drive.load()
 assert.equal(drive.q('select').value,'disk')
 assert.equal(drive.total,100*unit)
 for(const n of drive.nodes)if(n.children.length)assert.equal(n.children.reduce((sum,c)=>sum+c.size,0),n.size)
 assert.equal(drive.items.find(n=>n.name==='Frei').size,20*unit)
 assert.equal(drive.items.find(n=>n.name==='System').children[0].size,5*unit)
 twice(drive.map.children[0]);twice(drive.map.children[0])
 assert.equal(drive.items[0].name,'build')
 assert.equal(drive.items[1].size,9*unit)
 drive.go(0)
 await drive.go(drive.items.find(n=>n.target==='config').id)
 assert.equal(drive.total,16*unit)
 await drive.q('nav').children[0].onclick()
 assert.equal(drive.total,100*unit)
 const actions=[]
 drive.api.callWS=async req=>{
    actions.push(req.type)
    if(req.type.endsWith('analyze'))return {token:'test',weekly:false,count:2,items:[
      {path:'/config/demo.tmp',age:90,size:2048,kind:'temp'},
      {path:'/config/demo.pyc',age:60,size:1024,id:'one',kind:'cache'}]}
    if(req.type.endsWith('clean')){
      assert.deepEqual(req.ids,['one']);assert.equal(req.confirm,true)
      return {removed:1,skipped:0}
    }
 }
 await drive.optimize()
 const remove=drive.q('#remove')
 assert.equal(remove.disabled,true)
 const box=drive.q('#findings').children[1].children[3].children[0]
 box.checked=true;box.onchange()
 assert.equal(remove.disabled,false)
 global.window={confirm:()=>false}
 await remove.onclick()
 assert.deepEqual(actions,['speicherkarte/analyze'])
 window.confirm=()=>true
 drive.load=async()=>{}
 await remove.onclick()
 assert.deepEqual(actions,['speicherkarte/analyze','speicherkarte/clean','speicherkarte/analyze'])
 console.log(width,'passed')
}
test(390).then(()=>test(1200))
