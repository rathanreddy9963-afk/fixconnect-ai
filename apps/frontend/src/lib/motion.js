(function(){
var $=function(s){return[].slice.call(document.querySelectorAll(s))};
$('.split').forEach(function(e){var i=0;e.innerHTML=e.innerHTML.split('<br>').map(function(l){return l.trim().split(' ').map(function(w){return'<span class="w"><span style="--i:'+(i++)+'">'+w+'</span></span>'}).join(' ')}).join('<br>')});
var io=new IntersectionObserver(function(en){en.forEach(function(e){if(e.intersectionRatio>=.15){e.target.classList.add('in')}else if(e.intersectionRatio===0){e.target.classList.remove('in')}})},{threshold:[0,.15]});
$('.rv,.clip,.split').forEach(function(e){io.observe(e)});
setTimeout(function(){$('.hero .split').forEach(function(e){e.classList.add('in')})},150);
var nav=document.getElementById('nav'),bar=document.getElementById('bar'),ps=$('[data-s]');
if(!matchMedia('(prefers-reduced-motion:reduce)').matches)(function tick(){
nav.classList.toggle('s',scrollY>40);
bar.style.transform='scaleX('+(scrollY/Math.max(1,document.body.scrollHeight-innerHeight))+')';
ps.forEach(function(e){var r=e.parentElement.getBoundingClientRect();if(r.bottom<-200||r.top>innerHeight+200)return;e.style.translate='0 '+((r.top+r.height/2-innerHeight/2)*(+e.dataset.s)).toFixed(1)+'px'});
requestAnimationFrame(tick)})();
})();
