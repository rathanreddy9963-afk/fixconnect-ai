(function(){
var Q=function(s){return document.querySelector(s)},QA=function(s){return[].slice.call(document.querySelectorAll(s))};
window.Q=Q;
window.tag=function(t,c){return'<span class="tag '+(c||'')+'">'+t+'</span>'};
window.K=function(l,v,bg,i,s){return'<div class="k rv" style="background:var(--'+bg+')"><i>'+i+'</i><b>'+v+'</b><span>'+l+(s?' · '+s:'')+'</span></div>'};
window.P=function(t,b,x){return'<div class="pn rv"><h3>'+t+(x?'<small>'+x+'</small>':'')+'</h3>'+b+'</div>'};
window.T=function(c,r){return'<div class="tw"><table><thead><tr>'+c.map(function(x){return'<th>'+x+'</th>'}).join('')+'</tr></thead><tbody>'+r.map(function(x){return'<tr>'+x.map(function(y){return'<td>'+y+'</td>'}).join('')+'</tr>'}).join('')+'</tbody></table></div>'};
window.bars=function(v,l){var m=Math.max.apply(0,v);return'<div class="bars">'+v.map(function(x,i){return'<div><u style="height:'+Math.round(x/m*100)+'%;transition-delay:'+i*70+'ms" title="'+x+'"></u>'+l[i]+'</div>'}).join('')+'</div>'};
window.tg=function(on,a,d){return'<button class="tg'+(on?' on':'')+'" role="switch" aria-checked="'+!!on+'" data-a="'+a+'" data-d="'+(d||'')+'"></button>'};
window.fm=function(f){return'<div class="fm">'+f.map(function(x){var t=x[1],id='f'+Math.random().toString(36).slice(2,7),el=t==='area'?'<textarea id="'+id+'">'+(x[2]||'')+'</textarea>':Array.isArray(t)?'<select id="'+id+'">'+t.map(function(o){return'<option'+(o===x[2]?' selected':'')+'>'+o+'</option>'}).join('')+'</select>':'<input id="'+id+'" type="'+t+'" value="'+(x[2]||'')+'"'+(x[3]?' placeholder="'+x[3]+'"':'')+'>';return'<div'+(t==='area'?' class="full"':'')+'><label for="'+id+'">'+x[0]+'</label>'+el+'</div>'}).join('')+'</div>'};
window.tabs=function(l,cur,a){return'<div class="tabs" role="tablist">'+l.map(function(x){return'<button role="tab" class="'+(x===cur?'on':'')+'" data-a="'+a+'" data-d="'+x+'">'+x+'</button>'}).join('')+'</div>'};
window.stp=function(l,n,a,d){return'<div class="stp">'+l.map(function(x,i){return'<button class="'+(i<n?'d':i===n?'c':'')+'" data-a="'+a+'" data-d="'+i+'">'+(i<n?'✓ ':'')+x+'</button>'}).join('')+'</div>'};
window.toast=function(m){var t=Q('.toast');t.textContent=m;t.classList.add('on');clearTimeout(t._t);t._t=setTimeout(function(){t.classList.remove('on')},2400)};
window.modal=function(h){var d=document.createElement('div');d.className='dr';d.innerHTML='<div role="dialog">'+h+'<button class="b2 o" data-a="x">Close</button></div>';d.addEventListener('click',function(e){if(e.target===d||e.target.dataset.a==='x')d.remove()});document.body.appendChild(d)};
window.mount=function(C){
 var S=C.state;window.S=S;
 document.title=C.title;
 document.body.insertAdjacentHTML('afterbegin','<div id="bar"></div><header class="tb" id="tb"><button class="ib" id="bg" aria-label="Menu">☰</button><a href="index.html" class="logo"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8 12 24v28h40V24L32 8Zm-1 12h2v12h-2V20Zm0 16h2v2h-2v-2Z"/></svg><span class="hide">FixConnect AI</span></a><span class="role">'+C.role+'</span><span class="sp"></span><button class="ib" data-go="'+C.bell+'" aria-label="Notifications">🔔<b>'+C.badge+'</b></button><div class="av" title="'+C.user+'">'+C.user.slice(0,2).toUpperCase()+'</div><a href="index.html" class="btn o hide" style="padding:8px 20px" id="out">Logout</a></header><nav class="sb" id="sb" aria-label="'+C.role+' navigation"></nav><main class="mn" id="mn"></main><div class="toast" role="status" aria-live="polite"></div>');
 var h='',sb=Q('#sb');
 C.nav.forEach(function(n){if(n.length===1)h+='<small>'+n[0]+'</small>';else h+='<a href="#'+n[0]+'" data-go="'+n[0]+'"><i>'+n[1]+'</i>'+n[2]+(n[3]?'<em>'+n[3]+'</em>':'')+'</a>'});
 sb.innerHTML=h;
 function go(id,nav){if(!C.views[id])id=C.nav.filter(function(n){return n.length>1})[0][0];S.v=id;
  var n=C.nav.filter(function(x){return x[0]===id})[0];
  QA('.sb a').forEach(function(a){a.classList.toggle('on',a.dataset.go===id)});
  var m=Q('#mn'),v=C.views[id]();
  if(nav&&v.pg&&v.pg===S._pg){var el=Q(v.sc);if(el)el.scrollIntoView({behavior:'smooth',block:'start'});history.replaceState(0,'','#'+id);sb.classList.remove('open');return}
  S._pg=v.pg||null;
  m.innerHTML=(v.nt?'':'<h2 class="h2 split">'+n[2]+'</h2><p class="sub rv">'+(v.s||'')+'</p>')+v.h;
  var i=0;m.querySelectorAll('.split').forEach(function(e){e.innerHTML=e.textContent.split(' ').map(function(w){return'<span class="w"><span style="--i:'+(i++)+'">'+w+'</span></span>'}).join(' ');e.classList.add('in')});
  m.querySelectorAll('.rv').forEach(function(e,k){e.style.setProperty('--d',Math.min(k*.06,.6)+'s');requestAnimationFrame(function(){requestAnimationFrame(function(){e.classList.add('in')})})});
  if(location.hash!=='#'+id)history.replaceState(0,'','#'+id);sb.classList.remove('open');var e2=v.sc&&Q(v.sc);if(e2)e2.scrollIntoView({block:'start'});else scrollTo(0,0)}
 window.go=go;
 var A=C.actions;A.tab=function(t){S[t.dataset.k||'tab']=t.dataset.d;go(S.v)};
 A.tgl=function(t){var k=t.dataset.d.split('.');if(k.length===1)S[k[0]]=!S[k[0]];else S[k[0]][k[1]]=!S[k[0]][k[1]];t.classList.toggle('on');if(C.tgl)C.tgl(k)};A.sday=function(t){t.classList.toggle('on');toast('Updated')};
 document.addEventListener('click',function(e){var t=e.target.closest('[data-a]');if(t&&A[t.dataset.a]){e.preventDefault();A[t.dataset.a](t,e);return}
  t=e.target.closest('[data-go]');if(t){e.preventDefault();go(t.dataset.go,1);return}
  if(e.target.closest('#bg'))sb.classList.toggle('open');
  t=e.target.closest('.tabs button[data-k]');if(t){S[t.dataset.k]=t.dataset.d;go(S.v)}
  t=e.target.closest('.chip[data-c]');if(t){t.classList.toggle('on');if(C.chip)C.chip(t)}});
 var tb=Q('#tb'),bar=Q('#bar');addEventListener('scroll',function(){tb.classList.toggle('s',scrollY>10);bar.style.transform='scaleX('+scrollY/Math.max(1,document.body.scrollHeight-innerHeight)+')';if(S._pg){var cu=null;QA('[data-sec]').forEach(function(s){if(s.getBoundingClientRect().top<=150)cu=s.dataset.sec});if(cu&&cu!==S.v){S.v=cu;QA('.sb a').forEach(function(x){x.classList.toggle('on',x.dataset.go===cu)});history.replaceState(0,'','#'+cu)}}},{passive:true});
 addEventListener('keydown',function(e){if(e.key==='Escape'){var d=Q('.dr');if(d)d.remove()}});
 /* demo access gate: real access control MUST be enforced by your backend */
 var ok=false;try{ok=sessionStorage.getItem('fc_role')===C.key}catch(x){}
 function boot(){var g=Q('.gate');if(g)g.remove();go(location.hash.slice(1))}
 if(ok)boot();else{document.body.insertAdjacentHTML('beforeend','<div class="gate"><div><h1 class="h2" style="font-weight:200;text-transform:uppercase">'+C.role+'<br>access only</h1><p>'+C.gate+'</p><a class="btn or" href="#" id="dm">Preview demo session</a> <a class="btn o" href="index.html">Back to home</a><div class="lock">🔒 Demo gate only. Role checks must be enforced on the server for every request.</div></div></div>');
  Q('#dm').addEventListener('click',function(e){e.preventDefault();try{sessionStorage.setItem('fc_role',C.key)}catch(x){}boot()})}
 document.addEventListener('fixconnect:login',function(e){if(e.detail.role===C.key){try{sessionStorage.setItem('fc_role',C.key)}catch(x){}boot()}});
};
})();

window.XS=(function(){
var CATS=[["AC Repair", "\u2744\ufe0f", "Cooling faults, gas refilling, servicing and installation checks."], ["Refrigerator Repair", "\ud83e\uddca", "Compressor, cooling and leakage fixes for all fridge types."], ["Washing Machine Repair", "\ud83e\uddfa", "Drum, drain, motor and spin issues diagnosed and fixed."], ["TV Repair", "\ud83d\udcfa", "Display, sound and power problems for LED, LCD and smart TVs."], ["Mobile Repair", "\ud83d\udcf1", "Screen, battery, charging port and software repairs."], ["Laptop & Computer Repair", "\ud83d\udcbb", "Hardware faults, OS issues, upgrades and virus removal."], ["Electrical Services", "\ud83d\udca1", "Wiring, switches, fault detection and safe power restoration."], ["Plumbing", "\ud83d\udeb0", "Leaks, pipe fittings, blockages and bathroom fixtures."], ["Home Appliance Repair", "\ud83c\udfe0", "Microwave, geyser, mixer, chimney and kitchen appliances."], ["Vehicle Services", "\ud83d\ude97", "Bike and car breakdown help, servicing and minor repairs."], ["Installation Services", "\ud83d\udd27", "Fitting of ACs, TVs, fans, lights and appliances."], ["Cleaning & Maintenance", "\ud83e\uddf9", "Deep cleaning, sanitization and routine home upkeep."], ["Other Services", "\u2728", "Anything else \u2014 describe it and we will find the right expert."]],TC=[["Electrical", "\u26a1", "Wiring, fittings, fault finding and power repairs."], ["Plumbing", "\ud83d\udeb0", "Pipes, taps, drainage and water systems."], ["AC & Refrigeration", "\u2744\ufe0f", "Air conditioners, fridges, coolers and gas work."], ["Appliance Repair", "\ud83c\udfe0", "Washers, microwaves, geysers and home appliances."], ["Electronics Repair", "\ud83d\udcfa", "TVs, audio systems and circuit-level repair."], ["Computer & Laptop Repair", "\ud83d\udcbb", "Hardware, software, networking and data recovery."], ["Mobile Repair", "\ud83d\udcf1", "Screens, batteries, boards and software."], ["Vehicle Services", "\ud83d\ude97", "Two-wheeler and car diagnostics and repairs."], ["Installation", "\ud83d\udd27", "Setup of appliances, fixtures and devices."], ["Maintenance", "\ud83d\udee0\ufe0f", "Scheduled servicing and preventive upkeep."], ["Cleaning", "\ud83e\uddf9", "Deep cleaning, sanitization and upkeep."], ["Other Services", "\u2728", "Specialised or miscellaneous repair work."]],BG=["var(--blue)", "var(--peach)", "var(--lilac)", "var(--card)"];
var KW=[['Home Appliance Repair','geyser|heater|hot water|water.*heat','Appliance technician','Faulty heating element or thermostat, or a tripped safety cut-off.'],
['AC Repair','cooler','AC & Refrigeration specialist','Dry or clogged cooling pads, a weak water pump or a tired fan motor.'],
['Home Appliance Repair','kitchen|mixer|grinder|blender|chimney|built-in|home appliance|iron|microwave|oven','Appliance technician','Worn motor, loose wiring or a blown fuse inside the appliance.'],
['Plumbing','pump|no water|water supply','Plumber','Air lock, worn impeller or a burnt motor winding.'],
['Installation Services','solar|inverter','Installation technician','Panel shading, loose connectors or an inverter fault.'],
['Mobile Repair','mobile accessor|charger|earphone|power bank','Mobile repair technician','Damaged cable, worn charging port or a faulty adapter.'],
['Other Services','^accessories$','General repair expert','A technician will inspect the item and advise on site.'],
['Mobile Repair','phone|mobile|battery|charging|touch','Mobile repair technician','Worn battery, damaged charging port or a cracked display.'],
['Electrical Services','wire|stabiliz|stabilis|fan|light|bulb|voltage|switch|spark|short|electric|power|fuse','Licensed electrician','Loose connection, overloaded circuit or a worn capacitor or regulator.'],
['AC Repair','\\bac\\b|air condition|cooling|cool','AC & Refrigeration specialist','Low refrigerant, a clogged filter or a faulty capacitor.'],
['Refrigerator Repair','fridge|refrigerator|freez|compressor','AC & Refrigeration specialist','Failing compressor, blocked vent or a faulty thermostat.'],
['Washing Machine Repair','wash|drum|spin|laundry','Appliance technician','Worn belt, clogged drain pump or an unbalanced drum.'],
['TV Repair','\\btv\\b|television|display|no picture','Electronics technician','Faulty power board, backlight or main board.'],
['Laptop & Computer Repair','laptop|computer|\\bpc\\b|wifi|slow|virus|keyboard','Computer & laptop technician','Overheating, failing storage or an OS/software fault.'],
['Plumbing','leak|pipe|tap|drain|water|toilet|flush|block','Plumber','Worn washer or seal, a loose joint or a blocked line.'],
['Vehicle Services','\\bcar\\b|bike|vehicle|engine|tyre|scooter|brake','Vehicle mechanic','Battery, spark plug or brake wear is the usual cause.'],
['Installation Services','install|fit|mount|setup','Installation technician','Best handled by a certified installer with the right fittings.'],
['Cleaning & Maintenance','clean|dust|sanitiz|maintenance','Cleaning professional','Routine deep cleaning or scheduled upkeep.']];
var NAMES=['Ravi Kumar','Imran Sheikh','Suresh Reddy','Anil Verma','Priya Nair','Mohammed Irfan','Kiran Patel','Sunita Rao','Vikram Singh','Arjun Mehta','Farhan Ali','Lakshmi Devi','Rahul Sharma','Deepak Joshi','Naveen Goud','Pooja Reddy','Sanjay Kulkarni','Harish Babu','Zubair Khan','Meena Iyer','Ganesh Rao','Sameer Qureshi','Ramesh Naidu','Teja Varma'];

function match(t){t=t.toLowerCase().trim();for(var i=0;i<KW.length;i++)if(new RegExp(KW[i][1]).test(t))return KW[i];return['Other Services','','General repair expert','A technician will inspect and diagnose it on site.']}
function cnt(i){return 3+(i*7)%19}
function techs(i){var n=cnt(i),a=[];for(var j=0;j<n;j++){var d=+(0.8+j*0.45+(i%3)*0.2).toFixed(1);
 a.push({name:NAMES[(i*5+j*7)%24],r:(4.3+((i+j*3)%8)/10).toFixed(1),y:2+((i*3+j*5)%12),d:d,eta:10+Math.round(d*6),jobs:40+((i+2)*(j+3)*17)%460,p:250+((i*70+j*40)%450),free:j%4!==3})}
 return a}
function ini(n){return n.split(' ').map(function(w){return w[0]}).join('').slice(0,2)}
return{CATS:CATS,TC:TC,BG:BG,match:match,cnt:cnt,techs:techs,ini:ini};
})();
