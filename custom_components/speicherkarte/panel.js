const fmt=n=>{const i=Math.min(5,Math.floor(Math.log(Math.max(1,n))/Math.log(1024)));return (n/1024**i).toLocaleString('de-DE',{maximumFractionDigits:2})+' '+['B','KiB','MiB','GiB','TiB','PiB'][i]};
const colors=['#12685f','#235a92','#674698','#995224','#176782','#903f61','#526734','#474f91'];
// Split at the closest balanced sum, always along the longer edge.
function layout(items,x,y,w,h,draw){
 if(!items.length)return;
 if(items.length===1)return draw(items[0],x,y,w,h);
 const sum=items.reduce((s,n)=>s+n.size,0);
 let k=1,a=items[0].size;
 while(k<items.length-1 && Math.abs(sum/2-a-items[k].size)<Math.abs(sum/2-a))a+=items[k++].size;
 const dx=w>=h?w*a/sum:0,dy=w<h?h*a/sum:0;
 layout(items.slice(0,k),x,y,dx||w,dy||h,draw);
 layout(items.slice(k),x+dx,y+dy,w-dx,h-dy,draw);
}
class StoragePanel extends HTMLElement{
 set hass(h){this.api=h;if(this.isConnected&&!this.started)this.load()}
 connectedCallback(){
 if(this.shadowRoot){this.observer.observe(this.map);if(this.api&&!this.started)this.load();return}
 const root=this.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{display:block;height:100%;overflow:auto;background:var(--primary-background-color,#f3f6fa);color:var(--primary-text-color,#182c40);font:15px system-ui}
 *{box-sizing:border-box}main{max-width:1280px;margin:auto;padding:16px clamp(12px,3vw,38px) 40px}
 header,nav,.line,footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 header{margin-bottom:20px}h2{font-size:20px;margin:0 auto 0 0}
 button,select,input{font:inherit;border:1px solid var(--divider-color,#d2dbe4);border-radius:9px;color:inherit;background:var(--card-background-color,white);padding:9px;min-height:40px}
 button,select{cursor:pointer}button:disabled{opacity:.45}button:hover{filter:brightness(.93)}
 #reload{background:#12685f;color:white;border:0;padding-inline:16px}
 nav{margin-bottom:10px}nav button{background:none;border:0;padding:4px;overflow-wrap:anywhere}
 strong{font-size:29px;letter-spacing:-.7px}small,#hint{font-size:13px;opacity:.8}
 .line,footer{justify-content:space-between;margin:9px 0}
 #map{height:clamp(310px,49vh,720px);position:relative;border-radius:14px;overflow:hidden;background:var(--divider-color,#dce4ec)}
 #map button{position:absolute;border:0;border-radius:4px;min-height:0;padding:0;box-shadow:inset 0 0 0 1px #ffffff77;color:white;text-align:left;overflow:hidden;touch-action:manipulation}
 #map button:hover,#map button:focus,#map button.active{box-shadow:inset 0 0 0 3px #ffd584;z-index:2;filter:brightness(1.09)}
 b,span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 #map b,#map span{margin:4px 10px}#map b{font-size:clamp(14px,1.5vw,21px)}
 #detail{overflow-wrap:anywhere;flex:1}footer{min-height:48px}
 #rows button{width:100%;display:grid;grid-template-columns:12px minmax(0,1fr) auto 60px;align-items:center;gap:9px;text-align:left;border:0;border-radius:0;border-bottom:1px solid var(--divider-color,#dfe6ee);padding:12px 6px}
 i{height:12px;border-radius:4px}em{text-align:right;font-style:normal;font-size:13px;opacity:.8}
 #search{width:45%}#warn{color:var(--warning-color,#994500);margin-bottom:8px}
 @media(max-width:550px){header{gap:5px}h2{font-size:17px}select,#reload{font-size:13px;padding:5px}#reload{padding-inline:7px}strong{font-size:24px}#rows button{font-size:13px;gap:5px}}
 #groups{display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap}
 #groups button{flex:1;min-width:0;text-align:left;padding:10px}
 #groups span{font-size:clamp(11px,2.7vw,14px);margin-bottom:4px;opacity:.85}
 #groups button[aria-expanded=true]{border-color:#168d82}
 #hits button{display:block;width:100%;text-align:left;overflow-wrap:anywhere;margin:4px 0}
 #hits:not(:empty){margin-bottom:16px}
 #map:empty{height:60px}
 </style><main><header><button id="menu" aria-label="Menü">☰</button><h2>Speicherkarte</h2>
 <select aria-label="Bereich">${['config','media','share','backup','ssl'].map(x=>'<option value="'+x+'">/'+x+'</option>').join('')}</select><button id="reload">Neu scannen</button></header>
 <div id="groups"></div><div id="hits"></div><nav></nav><div class="line"><strong></strong><small></small></div><div id="warn" role="status"></div>
 <div id="map"></div><footer><div id="detail"></div><button id="open" hidden>Öffnen ›</button></footer>
 <div class="line"><b id="count"></b><input type="search" id="search" placeholder="Liste durchsuchen" aria-label="Liste durchsuchen"></div><div id="rows"></div><button id="more" hidden>Weitere anzeigen</button></main>`;
 this.q=s=>root.querySelector(s);this.map=this.q('#map');
 this.q('#menu').onclick=()=>this.dispatchEvent(new CustomEvent('hass-toggle-menu',{bubbles:true,composed:true}));
 this.q('select').onchange=()=>this.load();this.q('#reload').onclick=()=>this.load(true);
 this.q('#open').onclick=()=>this.go(this.selected.id);
 this.q('#search').oninput=()=>this.list();this.q('#more').onclick=()=>this.list(this.limit+100);
 this.observer=new ResizeObserver(()=>this.paint());this.observer.observe(this.map);
 if(this.api)this.load();
 }
 disconnectedCallback(){this.observer.disconnect()}
 async load(refresh=false){
 if(this.busy)return;
 this.busy=true;
 this.started=true;const q=this.q;
 const path=refresh?this.path.slice(1).map(n=>n.name):[];
 q('select').disabled=q('#reload').disabled=true;
 this.items=[];this.path=[];this.nodes=[];q('#groups').replaceChildren();q('#hits').replaceChildren();q('#search').disabled=true;this.map.replaceChildren();
 for(const s of ['nav','strong','small','#detail','#count','#rows'])q(s).replaceChildren();
 q('#open').hidden=q('#more').hidden=true;q('#warn').textContent='Speicher wird analysiert …';
 try{
 const box=q('select'),old=box.value;
 const roots=await this.api.callWS({type:'speicherkarte/areas'});
 if(!roots.length)throw Error('Kein lesbares Verzeichnis gefunden.');
 box.replaceChildren();
 for(const key of roots){
 const opt=document.createElement('option');opt.value=key;opt.textContent='/'+key;box.append(opt)
 }
 box.value=roots.includes(old)?old:roots[0];
 if(old&&old!==box.value)path.length=0;
 const request={type:'speicherkarte/scan',root:box.value};
 const d=await this.api.callWS({...request,refresh});
 while(d.nodes.length<d.count){
 q('#warn').textContent=d.nodes.length.toLocaleString('de-DE')+' von '+d.count.toLocaleString('de-DE')+' Einträgen geladen …';
 const page=await this.api.callWS({...request,offset:d.nodes.length,token:d.token});
 if(!page.nodes.length)throw Error('Unvollständige Übertragung. Bitte neu scannen.');
 d.nodes.push(...page.nodes);
 }
 q('#search').disabled=false;
 this.nodes=d.nodes.map((n,id)=>({...n,id,children:[]}));
 for(const n of this.nodes)if(n.parent>=0)this.nodes[n.parent].children.push(n);
 q('small').textContent='Stand '+new Date(d.timestamp*1000).toLocaleTimeString('de-DE');
 q('#warn').textContent=[d.partial?'Teilergebnis · Scanlimit erreicht':'',d.errors?d.errors+' Lesefehler':'',d.skipped?d.skipped+' übersprungen (Links, andere Dateisysteme oder Sonderdateien)':''].filter(Boolean).join(' · ');
 let cur=this.nodes[0];for(const name of path){const next=cur.children.find(n=>n.dir&&n.name===name);if(!next)break;cur=next}
 this.groups();this.go(cur.id);
 }catch(e){q('#warn').textContent=e.message||'Scan fehlgeschlagen'}
 finally{this.busy=false;q('select').disabled=q('#reload').disabled=false}
 }
 groups(){
 const q=this.q;
 const groups=[['Datenbanken',[]],['Protokolle',[]],['Integrationen',[]]];
 for(const n of this.nodes){
 if(!n.dir&&/\.(?:db|sqlite|sqlite3)(?:-(?:wal|shm|journal))?$/i.test(n.name))groups[0][1].push(n);
 if(!n.dir&&/\.log(?:[.-].+)?$/i.test(n.name))groups[1][1].push(n);
 if(n.dir&&n.name!=='__pycache__'&&this.nodes[n.parent]?.name==='custom_components'&&this.nodes[n.parent].parent===0)groups[2][1].push(n)
 }
 const hits=q('#hits');
 for(const [name,items] of groups){
 if(!items.length)continue;
 const b=document.createElement('button');b.innerHTML='<span></span><b></b>';
 b.children[0].textContent=name+' ›';b.children[1].textContent=fmt(items.reduce((a,n)=>a+n.size,0));
 b.onclick=()=>{
 const close=b.getAttribute('aria-expanded')==='true';
 for(const other of q('#groups').children)other.setAttribute('aria-expanded','false');
 hits.replaceChildren();if(close)return;
 b.setAttribute('aria-expanded','true');
 const title=document.createElement('small');title.textContent='Größte Treffer im gesamten Bereich · Zum Öffnen auswählen';hits.append(title);
 for(const n of items.sort((a,b)=>b.size-a.size).slice(0,10)){
 const row=document.createElement('button'),parts=[];
 for(let cur=n;cur;cur=this.nodes[cur.parent])parts.unshift(cur.name);
 row.textContent=parts.join('/')+' · '+fmt(n.size);
 row.onclick=()=>{b.onclick();this.go(n.dir?n.id:n.parent);if(!n.dir)this.select(n)};
 hits.append(row)
 }
 };
 q('#groups').append(b)
 }
 }
 go(id){
 const q=this.q,cur=this.nodes[id];this.path=[];this.last=null;
 for(let n=cur;n;n=this.nodes[n.parent])this.path.unshift(n);
 const nav=q('nav');nav.replaceChildren();
 const up=document.createElement('button');up.textContent='↑ Zurück';up.disabled=id===0;up.onclick=()=>this.go(cur.parent);nav.append(up);
 for(const n of this.path){const b=document.createElement('button');b.textContent=n.name;b.onclick=()=>this.go(n.id);nav.append('›',b)}
 this.total=cur.size;q('strong').textContent=fmt(cur.size);this.map.scrollTop=0;
 this.items=cur.children.sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name));
 this.items.forEach((n,i)=>n.color=colors[i%colors.length]);
 q('#search').value='';this.select(null);this.paint();this.list();
 }
 pct(n){return (this.total?100*n.size/this.total:0).toLocaleString('de-DE',{maximumFractionDigits:1})+' %'}
 select(n){
 this.selected=n;this.q('#open').hidden=!n?.dir;
 this.q('#detail').textContent=n?n.name+' · '+fmt(n.size)+' · '+this.pct(n):this.total?'Doppelklick oder Doppeltipp öffnet einen Ordner.':this.items.length?'Keine belegten Dateiblöcke.':'Ordner ist leer.';
 for(const b of this.map.children)b.classList.toggle('active',b.item===n)
 }
 bind(b,n){
 b.item=n;b.title=(n.dir?'Ordner · ':'Datei · ')+n.name+' · '+fmt(n.size)+' · '+this.pct(n);
 b.setAttribute('aria-label',b.title);b.onclick=e=>{
 const now=performance.now();
 if(n.dir&&(e.detail===0||(this.last?.n===n&&now-this.last.time<520))){this.go(n.id);return}
 this.last={n,time:now};this.select(n);
 };
 }
 paint(){
 if(!this.items)return;
 this.map.replaceChildren();
 const positive=this.items.filter(n=>n.size>0),tiles=positive.slice(0,500);
 if(positive.length>500)tiles.push({name:'Weitere Einträge',size:positive.slice(500).reduce((a,n)=>a+n.size,0),color:'#536175'});
 layout(tiles,0,0,this.map.clientWidth,this.map.clientHeight,(n,x,y,w,h)=>{
 const b=document.createElement('button');this.bind(b,n);
 b.style.cssText='left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;background:'+n.color;
 if(n===this.selected)b.className='active';
 if(w>48&&h>28){const label=document.createElement('b');label.textContent=(n.dir?'▸ ':'')+n.name;b.append(label);
 if(h>60){const sub=document.createElement('span');sub.textContent=fmt(n.size)+(w>154?'  ·  '+this.pct(n):'');b.append(sub)}}
 this.map.append(b)
 })
 }
 list(limit=100){
 this.limit=limit;const q=this.q,term=q('#search').value.toLowerCase(),rows=q('#rows');rows.replaceChildren();
 const items=this.items.filter(n=>n.name.toLowerCase().includes(term));
 q('#count').textContent=items.length+' Einträge';q('#more').hidden=items.length<=limit;
 for(const n of items.slice(0,limit)){
 const b=document.createElement('button');this.bind(b,n);
 b.innerHTML='<i></i><span></span><span></span><em></em>';b.children[0].style.background=n.color;
 b.children[1].textContent=(n.dir?'▸ ':'')+n.name;b.children[2].textContent=fmt(n.size);b.children[3].textContent=this.pct(n);rows.append(b)
 }
 }
}
if(!customElements.get('ha-speicherkarte'))customElements.define('ha-speicherkarte',StoragePanel);
