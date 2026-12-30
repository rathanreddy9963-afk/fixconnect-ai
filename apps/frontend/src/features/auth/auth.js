/* Hero: video <-> login frame (customer / technician) */
(function(){
var mz=document.getElementById('mz'),lg=document.getElementById('lg'),hv=mz&&mz.querySelector('.hv');if(!mz||!lg||!hv)return;
var $=function(i){return document.getElementById(i)};
/* keep the hero video playing (muted autoplay can be skipped by browsers) */
hv.muted=true;hv.defaultMuted=true;hv.loop=true;hv.setAttribute('playsinline','');
function kick(){if(mz.classList.contains('login'))return;var p=hv.play();if(p&&p.catch)p.catch(function(){})}
kick();['loadeddata','canplay','canplaythrough'].forEach(function(ev){hv.addEventListener(ev,kick)});
window.addEventListener('load',kick);document.addEventListener('visibilitychange',function(){if(!document.hidden)kick()});
['pointerdown','touchstart','keydown','scroll'].forEach(function(ev){window.addEventListener(ev,function f(){kick();if(!hv.paused)window.removeEventListener(ev,f)},{passive:true})});
if('IntersectionObserver'in window)new IntersectionObserver(function(e){if(e[0].isIntersecting)kick()},{threshold:.2}).observe(hv);
var cfg={
 customer:{h:'Welcome<br>back',p:'Track your repairs, rebook trusted technicians and get emergency help faster.',l:'Email or phone',ph:'you@example.com',b:'Login as Customer',f:'New here? <a href="signup.html" data-go="signup">Create an account</a>',n:'Customer',
  sh:'Join<br>us',sp:'Create your account to book trusted technicians and get emergency help in minutes.',sb:'Create Customer account'},
 technician:{h:'Ready<br>for jobs?',p:'See nearby requests, manage your schedule and grow your ratings.',l:'Technician ID or email',ph:'TECH-1024 or you@example.com',b:'Login as Technician',f:'Want to join us? <a href="signup.html" data-go="signup">Register as a technician</a>',n:'Technician',
  sh:'Grow<br>with us',sp:'Register to receive nearby jobs, manage your schedule and build your ratings.',sb:'Register as Technician'}
};
var role='customer',lgP=$('lg'),sgP=$('sg'),tabs=[].slice.call(mz.querySelectorAll('[role=tab]'));
function setRole(r){role=r;var c=cfg[r];
 tabs.forEach(function(t){t.setAttribute('aria-selected',t.dataset.role===r?'true':'false')});
 $('lgH').innerHTML=c.h;$('lgP').textContent=c.p;$('lgIdL').textContent=c.l;$('lgId').placeholder=c.ph;$('lgGo').textContent=c.b;$('lgFoot').innerHTML=c.f;$('lgMsg').textContent='';
 $('sgH').innerHTML=c.sh;$('sgP').textContent=c.sp;$('sgGo').textContent=c.sb;$('sgGrid').classList.toggle('tech',r==='technician');$('sgMsg').textContent=''}
tabs.forEach(function(t){t.addEventListener('click',function(){setRole(t.dataset.role)})});
function show(name,scroll){mz.classList.add('login');try{hv.pause()}catch(x){}
 lgP.classList.toggle('on',name==='login');sgP.classList.toggle('on',name==='signup');
 if(scroll)window.scrollTo({top:0,behavior:'smooth'});
 setTimeout(function(){$(name==='login'?'lgId':'sgName').focus({preventScroll:true})},700)}
function closeF(){mz.classList.remove('login');lgP.classList.remove('on');sgP.classList.remove('on');kick()}
function nav(name){return function(e){e.preventDefault();show(name,true)}}
[].slice.call(document.querySelectorAll('nav a[href="login.html"]')).forEach(function(a){a.addEventListener('click',nav('login'))});
[].slice.call(document.querySelectorAll('nav a[href="signup.html"]')).forEach(function(a){a.addEventListener('click',nav('signup'))});
mz.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[data-go]');if(a){e.preventDefault();show(a.dataset.go,false)}});
$('lgX').addEventListener('click',closeF);$('sgX').addEventListener('click',closeF);
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&mz.classList.contains('login'))closeF()});
$('lgShow').addEventListener('click',function(){var p=$('lgPw'),h=p.type==='password';p.type=h?'text':'password';this.textContent=h?'Hide':'Show'});
$('lgF').addEventListener('submit',function(e){e.preventDefault();var id=$('lgId').value.trim(),pw=$('lgPw').value,m=$('lgMsg');
 if(!id||!pw){m.textContent='Please enter your '+(role==='customer'?'email or phone':'technician ID')+' and password.';return}
 m.textContent='Signing you in as '+cfg[role].n+'…';
 /* hook your backend here */
 document.dispatchEvent(new CustomEvent('fixconnect:login',{detail:{role:role,id:id}}))});
$('sgF').addEventListener('submit',function(e){e.preventDefault();var m=$('sgMsg'),n=$('sgName').value.trim(),ph=$('sgPhone').value.trim(),em=$('sgEmail').value.trim(),pw=$('sgPw').value,pw2=$('sgPw2').value;
 if(!n||!ph||!em||!pw||!pw2){m.textContent='Please fill in all the fields.';return}
 if(!/^\S+@\S+\.\S+$/.test(em)){m.textContent='Please enter a valid email address.';return}
 if(ph.replace(/\D/g,'').length<7){m.textContent='Please enter a valid phone number.';return}
 if(pw.length<6){m.textContent='Password must be at least 6 characters.';return}
 if(pw!==pw2){m.textContent='Passwords do not match.';return}
 if(!$('sgTerms').checked){m.textContent='Please accept the Terms & Privacy to continue.';return}
 m.textContent='Creating your '+cfg[role].n+' account…';
 /* hook your backend here */
 document.dispatchEvent(new CustomEvent('fixconnect:signup',{detail:{role:role,name:n,phone:ph,email:em,skill:role==='technician'?$('sgSkill').value:null}}))});
})();
