/* Edge energy lines: cursor-reactive, purple / violet / light blue */
(function(){
var hero=document.querySelector('.hero');if(!hero)return;
var cv=document.createElement('canvas');cv.className='flow';cv.setAttribute('aria-hidden','true');hero.appendChild(cv);
var ctx=cv.getContext('2d'),W=0,H=0,paths=[],vis=true,run=false;
var reduce=matchMedia('(prefers-reduced-motion:reduce)').matches;
var fine=matchMedia('(pointer:fine)').matches&&matchMedia('(hover:hover)').matches&&!reduce;
var mx=-1e4,my=-1e4,sx=0,sy=0,inten=0,was=false,R=230;
function nrm(u,w){var x=w[0]-u[0],y=w[1]-u[1],l=Math.hypot(x,y)||1;return[-y/l,x/l]}
function off(p,d){return p.map(function(v,i){var a=p[i-1],b=p[i+1],n1,n2;
 if(!a){n1=nrm(v,b);return[v[0]+n1[0]*d,v[1]+n1[1]*d]}
 if(!b){n2=nrm(a,v);return[v[0]+n2[0]*d,v[1]+n2[1]*d]}
 n1=nrm(a,v);n2=nrm(v,b);var k=1+n1[0]*n2[0]+n1[1]*n2[1];
 return[v[0]+(n1[0]+n2[0])*d/k,v[1]+(n1[1]+n2[1])*d/k]})}
function round(p,r){var o=[p[0]];for(var i=1;i<p.length-1;i++){var a=p[i-1],v=p[i],b=p[i+1],
 l1=Math.hypot(v[0]-a[0],v[1]-a[1]),l2=Math.hypot(b[0]-v[0],b[1]-v[1]),rr=Math.min(r,l1/2,l2/2),
 s=[v[0]+(a[0]-v[0])*rr/l1,v[1]+(a[1]-v[1])*rr/l1],e=[v[0]+(b[0]-v[0])*rr/l2,v[1]+(b[1]-v[1])*rr/l2];
 for(var t=0;t<=8;t++){var u=t/8,q=1-u;o.push([q*q*s[0]+2*q*u*v[0]+u*u*e[0],q*q*s[1]+2*q*u*v[1]+u*u*e[1]])}}
 o.push(p[p.length-1]);return o}
function dense(p,st){var o=[p[0]];for(var i=1;i<p.length;i++){var a=p[i-1],b=p[i],n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/st));for(var k=1;k<=n;k++)o.push([a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n])}return o}
function build(){
 var L=W>1320?(W-1320)/2+28:28,ix=Math.max(6,L-26);
 var G=[
  [[ix+40,-30],[ix+40,90],[ix,130],[ix,H*.34],[-40,H*.34+ix+40]],
  [[W+30,H*.22],[W-ix+30,H*.22],[W-ix,H*.22-30],[W-ix,-30]],
  [[-30,H*.58],[ix-40,H*.58],[ix,H*.58+40],[ix,H+40]],
  [[W-ix,H+30],[W-ix,H*.8],[W-ix+40,H*.8-40],[W+30,H*.8-40]],
  [[W*.34,H+30],[W*.34,H-46],[W*.34-46,H-92],[-30,H-92]]
 ];
 paths=[];
 G.forEach(function(g,gi){
 if(gi==0||gi==2||gi==4)g=g.map(function(q){return q[0]>0?[q[0]+22,q[1]]:q});
 [-14,0,14].forEach(function(d,li){
  var pts=dense(round(off(g,d),28),9),len=0;
  for(var i=1;i<pts.length;i++)len+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);
  var n=pts.length;
  paths.push({p:pts,len:len,ph:gi*173+li*22,x:pts.map(function(q){return q[0]}),y:pts.map(function(q){return q[1]}),dx:new Float32Array(n),dy:new Float32Array(n),f:new Float32Array(n),sp:60+gi*7})
 })})
}
function size(){
 var r=hero.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
 W=Math.round(document.documentElement.clientWidth);H=Math.round(r.height+100);
 cv.width=W*dpr;cv.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);build();if(!run)frame(0)
}
function frame(t){
 ctx.clearRect(0,0,W,H);
 var cx=0,cy=0,live=false;
 if(fine){var rc=cv.getBoundingClientRect();cx=mx-rc.left;cy=my-rc.top;live=cx>=0&&cx<=W&&cy>=0&&cy<=rc.height;
  if(live&&!was){sx=cx;sy=cy}was=live;
  if(live){sx+=(cx-sx)*.09;sy+=(cy-sy)*.09}
  inten+=((live?1:0)-inten)*.06}
 if(inten>.01){var g=ctx.createRadialGradient(sx,sy,0,sx,sy,300);
  g.addColorStop(0,'rgba(125,211,252,'+.13*inten+')');g.addColorStop(.45,'rgba(139,92,246,'+.07*inten+')');g.addColorStop(1,'rgba(168,85,247,0)');
  ctx.fillStyle=g;ctx.fillRect(sx-300,sy-300,600,600)}
 ctx.lineCap='round';ctx.lineJoin='round';
 paths.forEach(function(P){
  var n=P.x.length,i,any=false;
  for(i=0;i<n;i++){var tx=0,ty=0,tf=0;
   if(inten>.01){var ax=sx-P.x[i],ay=sy-P.y[i],d=Math.hypot(ax,ay);
    if(d<R){var k=1-d/R;k*=k;var pull=k*20*inten;tx=ax/(d||1)*pull;ty=ay/(d||1)*pull;tf=k*inten}}
   P.dx[i]+=(tx-P.dx[i])*.07;P.dy[i]+=(ty-P.dy[i])*.07;P.f[i]+=(tf-P.f[i])*.09;if(P.f[i]>.02)any=true}
  var g=ctx.createLinearGradient(P.x[0],P.y[0],P.x[n-1],P.y[n-1]);
  g.addColorStop(0,'#7dd3fc');g.addColorStop(.5,'#8b5cf6');g.addColorStop(1,'#a855f7');
  ctx.strokeStyle=g;ctx.shadowBlur=0;ctx.setLineDash([]);
  ctx.beginPath();ctx.moveTo(P.x[0]+P.dx[0],P.y[0]+P.dy[0]);
  for(i=1;i<n;i++)ctx.lineTo(P.x[i]+P.dx[i],P.y[i]+P.dy[i]);
  ctx.globalAlpha=.2;ctx.lineWidth=1;ctx.stroke();
  if(any){ctx.lineWidth=1.4;for(i=1;i<n;i++){var f=(P.f[i]+P.f[i-1])/2;if(f>.02){ctx.globalAlpha=Math.min(.7,f*.9);ctx.beginPath();ctx.moveTo(P.x[i-1]+P.dx[i-1],P.y[i-1]+P.dy[i-1]);ctx.lineTo(P.x[i]+P.dx[i],P.y[i]+P.dy[i]);ctx.stroke()}}
   ctx.beginPath();ctx.moveTo(P.x[0]+P.dx[0],P.y[0]+P.dy[0]);for(i=1;i<n;i++)ctx.lineTo(P.x[i]+P.dx[i],P.y[i]+P.dy[i])}
  if(!reduce){
   var gap=P.len*.7,per=150+gap,o=(t/1000*P.sp+P.ph)%per;
   ctx.shadowColor='rgba(139,92,246,.75)';ctx.shadowBlur=10;
   ctx.setLineDash([150,gap]);ctx.lineDashOffset=-o;ctx.globalAlpha=.35;ctx.lineWidth=1;ctx.stroke();
   ctx.setLineDash([80,gap+70]);ctx.lineDashOffset=-(o+70);ctx.globalAlpha=.95;ctx.lineWidth=1.5;ctx.stroke()}
 });
 ctx.globalAlpha=1;ctx.setLineDash([]);ctx.shadowBlur=0;
}
function loop(t){if(!vis||document.hidden){run=false;return}frame(t);requestAnimationFrame(loop)}
function start(){if(!run&&!reduce){run=true;requestAnimationFrame(loop)}}
if('IntersectionObserver'in window)new IntersectionObserver(function(e){vis=e[0].isIntersecting;if(vis)start()},{rootMargin:'100px'}).observe(hero);
document.addEventListener('visibilitychange',function(){if(!document.hidden)start()});
if(fine)addEventListener('pointermove',function(e){if(e.pointerType==='mouse'){mx=e.clientX;my=e.clientY}},{passive:true});
if('ResizeObserver'in window)new ResizeObserver(size).observe(hero);
addEventListener('resize',size);
size();start();
})();
