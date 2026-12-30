(function(){
var $=function(s){return[].slice.call(document.querySelectorAll(s))};
var steps=[['Describe Problem','Share a quick complaint, photos, or service need in seconds.'],['AI Analyzes','Our system identifies the issue and prepares the right repair plan.'],['Find Technician','Match with nearby verified professionals based on skill and zone.'],['Book Service','Schedule quickly and track the service without the usual hassle.']];
var acc=document.getElementById('acc');
steps.forEach(function(s,i){var d=document.createElement('div');d.className='st'+(i===0?' on':'');d.tabIndex=0;d.setAttribute('role','button');
d.innerHTML='<div class="v"><span>O</span><span>P</span><span>E</span><span>N</span></div><div class="c"><span class="num">'+(i+1)+'</span><h3>'+s[0]+'</h3><p>'+s[1]+'</p></div>';
function open(){$('.st').forEach(function(x){x.classList.remove('on')});d.classList.add('on')}
d.addEventListener('click',open);d.addEventListener('mouseenter',function(){if(matchMedia('(hover:hover)').matches)open()});
d.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();open()}});acc.appendChild(d)});
})();
