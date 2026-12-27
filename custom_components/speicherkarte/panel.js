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
 *{box-sizing:border-box}main{width:100%;margin:auto;padding:16px clamp(12px,3vw,38px) 40px}
 header,nav,.line,footer{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
 header{margin-bottom:20px}h2{font-size:20px;margin:0 auto 0 0}
 button,select,input{font:inherit;border:1px solid var(--divider-color,#d2dbe4);border-radius:9px;color:inherit;background:var(--card-background-color,white);padding:9px;min-height:40px}
 button,select{cursor:pointer}button:disabled{opacity:.45}button:hover{filter:brightness(.93)}
 #reload{background:#12685f;color:white;border:0;padding-inline:16px}
 nav{margin-bottom:10px}nav button{background:none;border:0;padding:4px;overflow-wrap:anywhere}
 strong{font-size:29px;letter-spacing:-.7px}small,#hint{font-size:13px;opacity:.8}
 .line,footer{justify-content:space-between;margin:9px 0}
 #canvas{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;padding-top:8px}
 #canvas:has(#map.idle){min-height:0}
 #trail{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 16px;margin-bottom:8px}
 #trail nav{margin:0;min-width:0}#trail .line{margin:0;gap:14px}
 #trail nav button{max-width:100%}
 #warn:empty{display:none}
 #map{flex:1 0 260px;position:relative;border-radius:14px;overflow:hidden;background:var(--divider-color,#dce4ec)}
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
 #map.idle{flex:0 0 60px}

 section{background:var(--card-background-color,white);border:1px solid var(--divider-color,#dce4ec);border-radius:16px;padding:16px;margin-bottom:20px}
 h3{margin:0 0 12px;font-size:16px}
 .metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;font-size:13px}
 .metrics b{font-size:clamp(15px,4vw,25px);margin-top:4px}
 .metrics div:last-child{color:var(--success-color,#13875c)}
 .bar{display:flex;height:17px;border-radius:6px;overflow:hidden;margin:16px 0}
 .legend{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:9px 24px;font-size:14px}
 .legend div,details div{display:flex;align-items:center;gap:8px}
 .legend i{width:12px;flex:none}
 .legend b,details b{margin-left:auto;flex:none}
 details{margin-top:14px;border-top:1px solid var(--divider-color,#dde4ee)}
 summary{cursor:pointer;padding:12px 0;font-weight:600}
 details div{padding:6px 0}details span{white-space:normal;overflow-wrap:anywhere}
 #diskStatus{display:block;font-size:13px;opacity:.8;margin-top:8px}
 dialog{max-width:min(90%,560px);color:inherit;background:var(--card-background-color,white);border:0;border-radius:16px;padding:22px;overflow-wrap:anywhere}
 dialog::backdrop{background:#10203088}
 #rows button{touch-action:manipulation}
 #opt{width:min(95vw,800px);max-width:95vw;max-height:90dvh;padding:0}
 #opt header,#opt #actions{position:sticky;background:var(--card-background-color,white);padding:14px 18px;z-index:1;margin:0}
 #opt header{top:0;border-bottom:1px solid var(--divider-color,#ddd)}
 #actions:not([hidden]){display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;bottom:0;border-top:1px solid var(--divider-color,#ddd)}
 #opt article,#progress,#findings>label{display:block;margin:16px 18px}
 #opt article{padding:14px;border:1px solid var(--divider-color,#ddd);border-radius:12px}
 #opt p{margin:6px 0 12px;font-size:14px}#opt h3{margin:0}#opt small{display:block;margin-top:3px}
 #opt a{color:var(--primary-color,#14746c);font-weight:600}
 .finding{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--divider-color,#ddd);font-size:14px}
 .finding div{flex:1;min-width:0}#opt input{width:18px;height:18px;accent-color:#14746c;vertical-align:middle}
 #opt label{cursor:pointer}#remove{background:#a82c35;color:white}#optimize{border-color:#168177}
 </style><main><header><button id="menu" aria-label="Menü">☰</button><h2>Speicherkarte</h2><button id="optimize">Speicher optimieren</button><button id="jump">Zur Karte ↓</button>
 <select aria-label="Bereich"><option value="disk">Gesamtes Laufwerk</option>${['config','media','share','backup','ssl'].map(x=>'<option value="'+x+'">/'+x+'</option>').join('')}</select><button id="reload">Neu scannen</button></header>
 <section><h3>Lokales Datenlaufwerk</h3><div id="disk"></div><div id="diskStatus" role="status"></div></section>
 <dialog aria-label="Dateidetails"><h3 id="modalTitle">Dateidetails</h3><p id="filePath"></p><p id="fileSize"></p><form method="dialog"><button>Schließen</button></form></dialog>
 <dialog id="opt" aria-label="Speicher optimieren"><header><h2>Speicher optimieren</h2><button id="again">Erneut prüfen</button><form method="dialog"><button>Schließen</button></form></header>
 <p id="progress" role="status"></p><div id="findings"></div><div id="actions" hidden><b id="chosen"></b><button id="remove" disabled>Auswahl löschen</button></div></dialog>
 <h3 id="scope"></h3>
 <div id="groups"></div><div id="hits"></div><div id="canvas"><div id="trail"><nav></nav><div class="line"><strong></strong><small></small></div></div><div id="warn" role="status"></div>
 <div id="map" class="idle"></div><footer><div id="detail"></div><button id="open" hidden>Öffnen ›</button></footer></div>
 <div class="line"><b id="count"></b><input type="search" id="search" placeholder="Liste durchsuchen" aria-label="Liste durchsuchen"></div><div id="rows"></div><button id="more" hidden>Weitere anzeigen</button></main>`;
 this.q=s=>root.querySelector(s);this.map=this.q('#map');
 this.q('#optimize').onclick=this.q('#again').onclick=()=>{if(!this.q('#again').disabled)this.optimize()};
 this.q('#jump').onclick=()=>this.q('#canvas').scrollIntoView({block:'start'});
 this.q('#menu').onclick=()=>this.dispatchEvent(new CustomEvent('hass-toggle-menu',{bubbles:true,composed:true}));
 this.q('select').onchange=()=>this.load();this.q('#reload').onclick=()=>this.load(true);
 this.q('#open').onclick=()=>this.selected.dir?this.go(this.selected.id):this.inspect(this.selected);
 this.q('#search').oninput=()=>this.list();this.q('#more').onclick=()=>this.list(this.limit+100);
 this.observer=new ResizeObserver(()=>this.paint());this.observer.observe(this.map);
 if(this.api)this.load();
 }
 disconnectedCallback(){this.observer.disconnect()}
 driveTree(total,parts,names){
 const nodes=[{parent:-1,dir:true,name:'Gesamtes Laufwerk',size:total,drive:true}];
 const add=(parent,name,size,meta={})=>{
 const id=nodes.length;
 nodes.push({parent,name,size,drive:true,dir:false,...meta});
 nodes[parent].dir=true;
 return id;
 };
 const split=(parent,entries,apps=false)=>{
 const size=nodes[parent].size;
 const sum=entries.reduce((s,n)=>s+n.used_bytes,0);
 if(!entries.length||sum>size||entries.some(n=>!Number.isFinite(n.used_bytes)||n.used_bytes<0))return false;
 for(const entry of entries){
 const raw=entry.label||entry.id;
 const short=apps?String(raw).replace(/^(?:[a-f0-9]{8}|core)_/i,'').replaceAll('_',' '):raw;
 const name=apps?(new Map([['esp screen manager','Tessera · ESP Screen Manager'],['esphome','ESPHome Builder'],['music assistant','Music Assistant']]).get(short)||short):raw;
 const id=add(parent,name,entry.used_bytes,{note:(apps?raw+' · ':'')+'Keine weiteren Unterordner gemeldet. Die Größe kann direkt enthaltene Dateien umfassen.'});
 split(id,entry.children||[]);
 }
 if(sum<size)add(parent,'Direkte Dateien und übrige Daten',size-sum,{note:'Differenz zur Summe der gemeldeten Unterordner. Der Supervisor nennt keine einzelnen Dateien.'});
 return true;
 };
 for(const part of parts){
 const [name,tint]=names[part.id]||[part.label||part.id,part.id==='free'?'#22aa79':'#637694'];
 const root=part.id==='homeassistant'?'config':part.id;
 const target=this.roots.includes(root)?root:null;
 const note=part.id==='free'?'Noch verfügbarer Platz auf dem lokalen Datenlaufwerk.':
 part.id==='system'?'Belegt minus aller vom Supervisor erfassten Bereiche. Enthält auch reservierten Platz. Keine getrennten Werte für Systemdateien, Container oder Reserven verfügbar.':
 'Keine weitere Aufschlüsselung durch den Supervisor verfügbar.';
 const id=add(0,name,part.used_bytes,{tint,target,dir:!!target,note});
 if(part.id==='system'&&this.reserve>0.2&&this.reserve*2**30<part.used_bytes){
 const reserved=Math.round(this.reserve*2**30);
 add(id,'Reservierter Platz (ca.)',reserved,{note:'Schätzung aus den gerundeten Host-Werten für Gesamt, Belegt und Frei. Kein löschbarer Ordner.'});
 add(id,'Übriges System (ca.)',part.used_bytes-reserved,{note:'Rest nach Abzug der geschätzten Reserve. Der Supervisor zeigt keine einzelnen Systemdateien oder Containergrößen.'});
 }else if(!target)split(id,part.children||[],part.id==='apps_data');
 }
 return {nodes,timestamp:this.diskTime};
 }
 switchTo(key){
 if(this.busy)return;
 this.q('select').value=key;
 return this.load();
 }
 async optimize(message=''){
 const q=this.q,dialog=q('#opt'),body=q('#findings'),status=q('#progress');
 if(!dialog.open)dialog.showModal();
 body.replaceChildren();q('#actions').hidden=true;q('#again').disabled=true;
 status.textContent=message+' Prüfe /config …';
 const el=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;return e};
 const section=(title,desc)=>{const box=el('article','');box.append(el('h3',title),el('p',desc));body.append(box);return box};
 try{
 const report=await this.api.callWS({type:'speicherkarte/analyze'});
 const {items,token}=report;
 status.textContent=message+' '+report.count+' Funde in /config · ab 30 Tagen'+
 (report.count>items.length?' · '+items.length+' größte je Kategorie angezeigt':'')+
 (report.partial||report.errors?' · Unvollständige Prüfung, '+report.errors+' Lesefehler':'')+
 (report.skipped?' · '+report.skipped+' Einträge übersprungen':'');
 const apps=section('App-Daten prüfen','Belegter Platz laut letzter Laufwerksmessung. Die Apps zeigen selbst, welche Build-Dateien sie entfernen können. Während eines Builds nicht bereinigen.');
 for(const a of this.drive?.parts.find(p=>p.id==='apps_data')?.children||[]){
 const slug=[a.id,a.label].find(v=>/^(?:[a-f0-9]{8}|core)_(?:esp_screen_manager|esphome|music_assistant)$/.test(v));
 if(!slug)continue;
 const [name,hint]=slug.endsWith('_esphome')?['ESPHome Builder','Gerätemenü → Clean Build Files. Beim nächsten Build wird neu kompiliert.']:
 slug.endsWith('_music_assistant')?['Music Assistant','Cache-Einstellungen prüfen. Musikbibliothek und Datenbank beibehalten.']:
 ['Tessera','Builds → Clean up build folders. Die nächste Kompilierung dauert länger.'];
 const line=el('div','','finding'),info=el('div',''),link=el('a',name+' ↗');
 link.href='/'+slug;link.target='_blank';link.rel='noopener';
 info.append(link,el('small',hint));
 const walk=(nodes,path,depth)=>{if(depth>4)return;for(const child of nodes||[]){
 const part=String(child.label||child.id);
 if(/^(?:builds?|\.build|\.platformio|\.cache|cache|ccache|downloads|esp-idf)$/i.test(part))info.append(el('small',path+part+' · '+fmt(child.used_bytes)));
 else walk(child.children,path+part+'/',depth+1)
 }};
 walk(a.children,'',1);line.append(info,el('b',fmt(a.used_bytes)));apps.append(line)
 }
 if(apps.children.length===2)apps.append(el('small','Keine passenden App-Größen verfügbar.'));
 const caches=items.filter(i=>i.kind==='cache'),sum=arr=>arr.reduce((s,i)=>s+i.size,0);
 const cache=section('Regenerierbare Caches · '+fmt(sum(caches)),caches.length?'Python erzeugt diese Dateien bei Bedarf neu. Die nächste Ausführung kann länger dauern. Auswahl gilt zehn Minuten.':'Keine passenden Python-Caches mit vorhandener Quelldatei gefunden.');
 const chosen=new Set(),remove=q('#remove'),pick=el('input',''),total=q('#chosen');
 const update=()=>{total.textContent=chosen.size+' ausgewählt · '+fmt(sum([...chosen]));remove.disabled=!chosen.size;pick.checked=chosen.size===caches.length;pick.indeterminate=chosen.size>0&&!pick.checked};
 pick.type='checkbox';const boxes=[];
 if(caches.length){
 const label=el('label','');label.append(pick,' Alle angezeigten Caches auswählen');cache.append(label);
 pick.onchange=()=>{const flag=pick.checked;for(const [box,item] of boxes){box.checked=flag;flag?chosen.add(item):chosen.delete(item)}update()};
 }
 const review=section('Manuell prüfen','Diese Dateien bleiben erhalten. Alter, Dateiname und Größe allein belegen nicht, dass eine Datei entbehrlich ist.');
 const reasons={temp:'Temporäre Datei · Download oder Schreibvorgang prüfen',archive:'Archiv oder Sicherung · Wiederherstellbarkeit prüfen',log:'Altes Protokoll · für Fehlerdiagnosen eventuell noch wichtig',similar:'Mögliche Kopie · gleicher Name und gleiche Länge, Inhalt ungeprüft'};
 for(const item of items){
 const selectable=item.kind==='cache',row=el(selectable?'label':'div','','finding'),info=el('div',item.path);
 info.append(el('small',item.age+' Tage seit Änderung · '+(reasons[item.kind]||'Python-Cache')));
 if(selectable){
 const box=el('input','');box.type='checkbox';boxes.push([box,item]);row.append(box);
 box.onchange=()=>{box.checked?chosen.add(item):chosen.delete(item);update()}
 }
 row.append(info,el('b',fmt(item.size)));(selectable?cache:review).append(row)
 }
 if(!items.some(i=>i.kind!=='cache'))review.append(el('small','Keine weiteren Hinweise.'));
 section('Geschützt','Datenbanken, Konfigurationen, Sicherungen, Medien, System und App-Daten werden hier nie gelöscht. Die Auswahl zeigt belegte Blöcke. Der tatsächlich freie Platz kann abweichen.');
 const week=el('input',''),label=el('label','');week.type='checkbox';week.checked=report.weekly;
 label.append(week,' /config wöchentlich prüfen und bei Funden in Home Assistant benachrichtigen');body.append(label);
 week.onchange=async()=>{week.disabled=true;try{await this.api.callWS({type:'speicherkarte/schedule',enabled:week.checked})}catch{week.checked=!week.checked;status.textContent='Wochenprüfung konnte nicht gespeichert werden.'}finally{week.disabled=false}};
 q('#actions').hidden=!caches.length;update();
 remove.onclick=async()=>{
 if(!chosen.size||!window.confirm(chosen.size+' ausgewählte Python-Caches ('+fmt(sum([...chosen]))+') endgültig löschen? Die Quelldateien bleiben erhalten.'))return;
 remove.disabled=q('#again').disabled=true;
 try{
 const result=await this.api.callWS({type:'speicherkarte/clean',ids:[...chosen].map(i=>i.id),token,confirm:true});
 const notice=result.removed+' gelöscht · '+result.skipped+' übersprungen.';
 status.textContent=notice;body.replaceChildren();q('#actions').hidden=true;
 await this.load(true);if(dialog.open)await this.optimize(notice)
 }catch(e){status.textContent=e.message||'Auswahl abgelaufen. Bitte erneut prüfen.'}
 finally{q('#again').disabled=false}
 };
 }catch(e){status.textContent=message+' Prüfung nicht möglich. '+(e.message||'Integration und Version prüfen.')}
 finally{q('#again').disabled=false}
 }
 async capacity(){
 if(this.probing)return;
 this.probing=true;this.drive=null;this.reserve=null;
 const status=this.q('#diskStatus');
 status.textContent='Laufwerk wird analysiert …';
 const get=(endpoint,extra={})=>this.api.callWS({type:'supervisor/api',method:'get',endpoint,...extra});
 try{
 const usage=depth=>get('/host/disks/default/usage',{params:{max_depth:depth},timeout:120});
 const [d,host]=await Promise.all([usage(4).catch(()=>usage(2)),get('/host/info').catch(()=>null)]);
 // Host info rounds to tenths of a GiB. Keep estimates separate from measured totals.
 const unit=2**30;
 this.reserve=host&&Math.abs(host.disk_total-d.total_bytes/unit)<0.06&&
 Math.abs(host.disk_free-(d.total_bytes-d.used_bytes)/unit)<0.06?
 Math.round((host.disk_total-host.disk_free-host.disk_used)*10)/10:null;
 this.showDisk(d);
 }catch{
 try{
 const h=await get('/host/info');
 this.showDisk({total_bytes:h.disk_total*2**30,used_bytes:(h.disk_total-h.disk_free)*2**30});
 }catch{
 this.q('#disk').replaceChildren();
 status.textContent='Keine Laufwerksdaten vom Supervisor verfügbar. Die Ordneranalyse läuft separat.';
 }
 }finally{this.probing=false}
 }
 showDisk({total_bytes:total,used_bytes:used,children=[]}){
 if(!Number.isFinite(total)||!Number.isFinite(used)||total<=0||used<0||used>total)throw Error('Laufwerksdaten fehlen');
 const el=(tag,value='')=>{const node=document.createElement(tag);node.textContent=value;return node};
 const disk=this.q('#disk'),metrics=el('div'),bar=el('div'),legend=el('div');
 metrics.className='metrics';bar.className='bar';legend.className='legend';
 const percent=n=>Math.round(100*n/total)+' %';
 for(const [label,value] of [['Gesamt',total],['Belegt · '+percent(used),used],['Frei',total-used]]){
 const cell=el('div');cell.append(el('span',label),el('b',fmt(value)));metrics.append(cell)
 }
 const names={
 apps_data:['App-Daten','#7656b5'],apps_config:['App-Konfiguration','#b373df'],
 homeassistant:['Home Assistant · /config','#337ad0'],system:['System','#748295'],
 media:['Medien','#df9238'],backup:['Backups','#c76231'],share:['Freigabe','#419bb7'],ssl:['SSL','#ad637c']
 };
 const parts=children.map(n=>({...n,id:String(n.id).replace(/^addons_/,'apps_')}));
 const sum=parts.reduce((s,n)=>s+n.used_bytes,0);
 if(parts.some(n=>!Number.isFinite(n.used_bytes)||n.used_bytes<0)||sum>used)parts.length=0;
 if(!parts.length||sum<used)parts.push({id:'other',label:parts.length?'Sonstiges':'Belegt',used_bytes:parts.length?used-sum:used});
 parts.sort((a,b)=>b.used_bytes-a.used_bytes);
 parts.push({id:'free',label:'Frei',used_bytes:total-used});
 this.diskTime=Date.now()/1000;
 this.drive={total,parts,names};
 const apps=el('details');
 for(const part of parts){
 const [label,color]=names[part.id]||[part.label||part.id,part.id==='free'?'#22aa79':'#637694'];
 const value=part.used_bytes;
 const segment=el('div');segment.style.width=100*value/total+'%';segment.style.background=color;
 segment.title=label+' · '+fmt(value);bar.append(segment);
 const row=el('div'),dot=el('i');dot.style.background=color;
 row.append(dot,el('span',label),el('b',fmt(value)));legend.append(row);
 if(part.id==='apps_data'){
 const entries=[...(part.children||[])].sort((a,b)=>b.used_bytes-a.used_bytes);
 apps.append(el('summary','App-Daten aufschlüsseln · '+fmt(value)));
 for(const entry of entries){
 const line=el('div');line.append(el('span',entry.label||entry.id),el('b',fmt(entry.used_bytes)));apps.append(line)
 }
 const rest=value-entries.reduce((s,n)=>s+n.used_bytes,0);
 if(!entries.length)apps.append(el('p','Der Supervisor liefert keine einzelnen App-Verzeichnisse.'));
 else if(rest>0)apps.append(el('p','Außerhalb der gelisteten Ordner · '+fmt(rest)));
 }
 }
 disk.replaceChildren();disk.append(metrics,bar,legend);
 if(apps.children.length)disk.append(apps);
 this.q('#diskStatus').textContent=parts.length===2?'Keine Kategorien verfügbar.':'System umfasst den verbleibenden belegten Speicher einschließlich Reserven. Externe Laufwerke sind ausgeschlossen.';
 }
 inspect(n){
 const modal=this.q('dialog');
 this.q('#modalTitle').textContent=n.drive?'Speicherdetails':'Dateidetails';
 modal.setAttribute('aria-label',this.q('#modalTitle').textContent);
 this.q('#filePath').textContent=[...this.path,n].map(x=>x.name).join('/');
 this.q('#fileSize').textContent=fmt(n.size)+' · '+this.pct(n)+(n.drive?' der Ansicht. '+n.note:' des aktuellen Ordners');
 if(!modal.open)modal.showModal();
 }
 async load(refresh=false){
 if(this.busy)return;
 this.busy=true;
 const probe=(!this.started||refresh)?this.capacity():null;
 this.started=true;const q=this.q;
 const path=refresh?this.path.slice(1).map(n=>n.name):[];
 q('select').disabled=q('#reload').disabled=true;
 this.items=[];this.path=[];this.nodes=[];q('#groups').replaceChildren();q('#hits').replaceChildren();q('#search').disabled=true;this.map.replaceChildren();this.map.classList.toggle("idle",!this.items?.some(n=>n.size>0));
 for(const s of ['nav','strong','#trail small','#detail','#count','#rows'])q(s).replaceChildren();
 q('#open').hidden=q('#more').hidden=true;q('#warn').textContent='Speicher wird analysiert …';
 try{
 const box=q('select'),old=box.value;
 const [available]=await Promise.all([this.api.callWS({type:'speicherkarte/areas'}).catch(()=>[]),probe]);
 this.roots=available;
 const roots=this.drive?['disk',...available]:available;
 if(!roots.length)throw Error('Kein lesbares Verzeichnis gefunden.');
 box.replaceChildren();
 for(const key of roots){
 const opt=document.createElement('option');opt.value=key;opt.textContent=key==='disk'?'Gesamtes Laufwerk':'/'+key;box.append(opt)
 }
 box.value=roots.includes(old)?old:roots[0];
 if(old&&old!==box.value)path.length=0;
 const drive=box.value==='disk';
 q('#scope').textContent=drive?'Gesamtes Laufwerk · inklusive freiem Platz':'Ordneranalyse · belegte Dateiblöcke im gewählten Ordner';
 const request={type:'speicherkarte/scan',root:box.value};
 const d=drive?this.driveTree(this.drive.total,this.drive.parts,this.drive.names):await this.api.callWS({...request,refresh});
 while(d.nodes.length<d.count){
 q('#warn').textContent=d.nodes.length.toLocaleString('de-DE')+' von '+d.count.toLocaleString('de-DE')+' Einträgen geladen …';
 const page=await this.api.callWS({...request,offset:d.nodes.length,token:d.token});
 if(!page.nodes.length)throw Error('Unvollständige Übertragung. Bitte neu scannen.');
 d.nodes.push(...page.nodes);
 }
 q('#search').disabled=false;
 this.nodes=d.nodes.map((n,id)=>({...n,id,children:[]}));
 for(const n of this.nodes)if(n.parent>=0)this.nodes[n.parent].children.push(n);
 q('#trail small').textContent='Stand '+new Date(d.timestamp*1000).toLocaleTimeString('de-DE');
 q('#warn').textContent=[d.partial?'Teilergebnis · Scanlimit erreicht':'',d.errors?d.errors+' Lesefehler':'',d.skipped?d.skipped+' übersprungen (Links, andere Dateisysteme oder Sonderdateien)':''].filter(Boolean).join(' · ');
 let cur=this.nodes[0];for(const name of path){const next=cur.children.find(n=>n.dir&&n.name===name);if(!next)break;cur=next}
 if(!drive)this.groups();this.go(cur.id);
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
 row.onclick=()=>{b.onclick();this.go(n.dir?n.id:n.parent);if(!n.dir){this.select(n);this.inspect(n)}};
 hits.append(row)
 }
 };
 q('#groups').append(b)
 }
 }
 go(id){
 const q=this.q,cur=this.nodes[id];
 if(cur.target)return this.switchTo(cur.target);
 this.path=[];this.last=null;
 if(cur.drive)q('#scope').textContent=id===0?'Gesamtes Laufwerk · inklusive freiem Platz':'Anteile in '+cur.name;
 for(let n=cur;n;n=this.nodes[n.parent])this.path.unshift(n);
 const nav=q('nav');nav.replaceChildren();
 const up=document.createElement('button');up.textContent='↑ Zurück';const backToDisk=id===0&&!cur.drive&&this.drive;
 up.disabled=id===0&&!backToDisk;
 if(backToDisk)up.textContent='↑ Gesamtes Laufwerk';
 up.onclick=()=>backToDisk?this.switchTo('disk'):this.go(cur.parent);nav.append(up);
 for(const n of this.path){const b=document.createElement('button');b.textContent=n.name;b.onclick=()=>this.go(n.id);nav.append('›',b)}
 this.total=cur.size;q('strong').textContent=fmt(cur.size);this.map.scrollTop=0;
 this.items=cur.children.sort((a,b)=>b.size-a.size||a.name.localeCompare(b.name));
 this.items.forEach((n,i)=>n.color=n.tint||colors[i%colors.length]);
 q('#search').value='';this.select(null);this.paint();this.list();
 }
 pct(n){return (this.total?100*n.size/this.total:0).toLocaleString('de-DE',{maximumFractionDigits:1})+' %'}
 select(n){
 this.selected=n;this.q('#open').hidden=!n||n.id===undefined;this.q('#open').textContent=n?.dir?'Öffnen ›':'Details ›';
 this.q('#detail').textContent=n?n.name+' · '+fmt(n.size)+' · '+this.pct(n):this.total?'Doppelklick oder Doppeltipp öffnet Bereiche, Ordner oder Details.':this.items.length?'Keine belegten Dateiblöcke.':'Ordner ist leer.';
 for(const b of this.map.children)b.classList.toggle('active',b.item===n)
 }
 bind(b,n){
 b.item=n;b.title=(n.drive?'Bereich · ':n.dir?'Ordner · ':'Datei · ')+n.name+' · '+fmt(n.size)+' · '+this.pct(n);
 b.setAttribute('aria-label',b.title);b.onclick=e=>{
 const now=performance.now();
 const repeat=this.last?.n===n&&now-this.last.time<550;
 this.select(n);
 if(n.id===undefined){this.q('#search').focus();return}
 if(e.detail===0||e.detail>=2||repeat){
 this.last=null;
 if(n.dir)this.go(n.id);else this.inspect(n);
 }else this.last={n,time:now};
 };
 b.ondblclick=e=>{
 e.preventDefault();
 if(!b.isConnected||n.id===undefined)return;
 if(n.dir)this.go(n.id);else this.inspect(n);
 };
 }
 paint(){
 if(!this.items)return;
 this.map.replaceChildren();this.map.classList.toggle("idle",!this.items?.some(n=>n.size>0));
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
