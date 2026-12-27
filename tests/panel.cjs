const assert=require('node:assert')
class Element{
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
 console.log(width,'passed')
}
test(390).then(()=>test(1200))
