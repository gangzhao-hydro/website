// Painted scenery stays still. All coordinates below are in the original artwork.
(function () {
  "use strict";
  const portrait = document.querySelector(".portrait-toggle");
  if (portrait) {
    const illustration = portrait.querySelector(".portrait-reverse");
    const photo = portrait.querySelector("img:not(.portrait-reverse)");
    function checkPortrait() {
      if (illustration.complete && !illustration.naturalWidth) {
        portrait.setAttribute("aria-pressed", "false");
      }
      portrait.disabled = !illustration.naturalWidth || !photo.naturalWidth;
    }
    for (const face of [illustration, photo]) {
      face.addEventListener("load", checkPortrait, {once: true});
      face.addEventListener("error", checkPortrait, {once: true});
    }
    checkPortrait();
    portrait.addEventListener("click", () => {
      portrait.setAttribute("aria-pressed", String(portrait.getAttribute("aria-pressed") !== "true"));
    });
  }

  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const frames = new Map();
  const tau = Math.PI * 2;
  const wrap = n => n - Math.floor(n);
  const noise = n => wrap(Math.sin(n * 93.17 + 4.93) * 43758.545);
  const shape = (c, color, path) => { c.fillStyle = color; c.fill(new Path2D(path)); };
  function stroke(c, color, w, d) {
    c.strokeStyle = color; c.lineWidth = w; c.stroke(new Path2D(d));
  }

  // Sample cubic streamlines, following each bend without moving the banks.
  const currents = {
    "river-valley": [
      [440,482, 381,498, 678,503, 621,537, 5, 8],
      [621,537, 550,573, 242,572, 154,642, 16, 15],
      [154,642, 86,692, 405,700, 694,803, 32, 22],
      [210,733, 411,770, 574,804, 772,918, 17, 19],
      [537,463, 580,458, 466,478, 440,482, 2, 6]
    ],
    "river-flood": [
      [377,82, 554,89, 571,99, 327,118, 3, 6],
      [327,118, 147,137, 160,162, 319,185, 10, 10],
      [319,185, 523,214, 738,224, 476,285, 17, 15]
    ],
    "flash-flood": [
      [459,168, 450,185, 432,188, 425,208, 6, 15],
      [418,202, 410,222, 480,208, 506,249, 13, 25],
      [380,219, 363,223, 378,251, 392,264, 7, 26],
      [514,239, 542,256, 505,275, 449,284, 21, 29]
    ],
    fieldwork: [
      [711,148, 947,161, 1020,186, 840,221, 9, 13],
      [982,187, 1138,207, 964,234, 826,256, 19, 18],
      [1116,225, 1080,233, 1020,269, 925,276, 15, 21]
    ],
    study: [[591,117, 652,134, 774,127, 739,157, 4, 7]]
  };
  function stream(c, key, t) {
    (currents[key] || []).forEach(([ax,ay,bx,by,cx,cy,dx,dy,spread,speed],index) => {
      const length = Math.hypot(ax-bx,ay-by)+Math.hypot(bx-cx,by-cy)+Math.hypot(cx-dx,cy-dy);
      const count = Math.ceil(length*.17 + spread*.9);
      for (let i=0; i<count; i++) {
        const k=i+index*137;
        const u=wrap(noise(k+7)+t*speed*(.7+noise(k+81)*.7)/length), v=1-u;
        const x=v*v*v*ax+3*v*v*u*bx+3*v*u*u*cx+u*u*u*dx;
        const y=v*v*v*ay+3*v*v*u*by+3*v*u*u*cy+u*u*u*dy;
        const angle=Math.atan2(v*v*(by-ay)+2*u*v*(cy-by)+u*u*(dy-cy),v*v*(bx-ax)+2*u*v*(cx-bx)+u*u*(dx-cx));
        const scale=.38+Math.min(1,spread/15)*noise(k+20);
        const shift=(noise(k+30)*2-1)*spread;
        const pulse=(1+Math.sin(t*1.9+k*17+u*14))*.5;
        c.save(); c.translate(x,y); c.rotate(angle); c.translate(0,shift);
        c.scale(scale*(.65+pulse*.6),scale);
        c.globalAlpha=Math.sin(Math.PI*u)*(.24+.65*pulse);
        c.lineWidth=1.15+noise(k+51)*1.45;
        c.strokeStyle=i%4 ? '#f3ffff' : '#057788';
        c.beginPath(); c.moveTo(-7,0); c.quadraticCurveTo(-1,1.8,6,0); c.stroke();
        if(i%3===0) c.fillRect(8,0,3,1.5);
        c.restore();
      }
    });
  }

  // Individually shaded banks of low mist drift at different depths.
  const skies = {
    "river-valley":[[258,34,420,21,1.25],[382,225,228,23,.67],[618,247,205,27,.83],[541,135,175,15,.81]],
    "river-flood":[[269,10,132,12,1.45],[478,22,147,12,1.05]],
    "flash-flood":[[326,75,141,17,.7],[403,92,122,15,1.05]],
    "urban-flood":[[328,41,118,19,1.55],[391,27,119,18,1.3]],
    fieldwork:[[515,35,151,13,1.23],[684,52,123,16,.82]],
    study:[[543,40,152,18,1.15]], mail:[[661,36,178,18,1.4]]
  };
  function clouds(c,key,t) {
    (skies[key] || []).forEach(([x,y,w,h,s],j)=>{
      const drift=wrap(t*s/(w*1.12)+.22+j*.23);
      c.save(); c.translate(x+w*(drift-.5)*1.12,y+Math.sin(t*.08+j)*2);
      c.globalAlpha=.74*Math.sin(drift*Math.PI);
      for(let i=0;i<19;i++){
        const v=noise(i+30*j), r=(.18+noise(i+44)*.38)*w;
        c.save(); c.translate((v-.5)*w, h*(noise(i+22)-.7)); c.scale(r,h*(.34+noise(i+56)));
        const g=c.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,'rgba(255,254,246,.54)'); g.addColorStop(1,'rgba(249,255,255,0)');
        c.fillStyle=g; c.fillRect(-1,-1,2,2); c.restore();
      }
      c.restore();
    });
  }

  // Only the canvas backdrop changes. Leave the original painting in place
  // for visitors who prefer reduced motion or have scripting disabled.
  function clearSky(c,img) {
    // Sunlight fades vertically. Blend adjacent sky at the same height
    // across the bird silhouettes, feathering the edges into the paper.
    const patch=document.createElement('canvas');
    patch.width=patch.height=42;
    const pen=patch.getContext('2d');
    const mask=pen.createRadialGradient(21,21,11,21,21,20);
    mask.addColorStop(0,'#fff'); mask.addColorStop(1,'rgba(255,255,255,0)');
    for (const [x,y,sx] of [[966,70,928],[1017,99,1033],[1054,88,1078]]) {
      pen.clearRect(0,0,42,42);
      pen.drawImage(img,sx-3,y-21,6,42,0,0,42,42);
      pen.globalCompositeOperation='destination-in';
      pen.fillStyle=mask; pen.fillRect(0,0,42,42);
      pen.globalCompositeOperation='source-over';
      c.drawImage(patch,x-21,y-21);
    }
  }

  // Long, tapered wings alternate between gliding and short bursts of flapping.
  function swallows(c,t) {
    const u=wrap(.706+t/27);
    const birds=[[0,0,1],[50,27,.82],[88,16,.78]];
    birds.forEach(([dx,dy,size],i)=>{
      const x=430+u*760+dx+Math.sin(.61*t+i)*3;
      const y=74+dy+Math.sin(u*tau*1.7+i*.13)*6-16*Math.sin(Math.PI*u)+3*Math.sin(.97*t+i);
      if(x>1175)return;
      const beat=wrap(t/5.8+i*.16);
      const power=beat<.34 ? Math.pow(Math.sin(Math.PI*beat/.34),2) : 0;
      const sweep=.87+.06*Math.sin(1.9*t+i)+power*(.62*Math.cos(beat*57)-.38);
      c.save();c.translate(x,y);c.rotate(.09*Math.cos(u*tau*1.7)+.06*Math.sin(i+t));
      c.scale(size,size);c.globalAlpha=.93*Math.min(1,u*9);
      for(const side of [-1,1]){
        c.save();c.scale(1,side*sweep);
        shape(c,'#233847','M-4 0Q-3 -5 -13 -15Q0 -10 4 -1L3 1Z');
        shape(c,'#65777b','M-2 -2L-8 -10Q0 -5 2 -1Z');
        c.restore();
      }
      shape(c,'#192f40','M12 -1L8 -2Q6 -5 1 -3L-6 -1L-15 -4L-8 0L-15 4L-6 1Q4 5 8 1Z');
      shape(c,'#fff5db','M-5 0Q3 0 6 1Q3 3 -5 0');
      c.restore();
    });
  }

  // A small white butterfly alights on the wildflowers between flights.
  function meadow(c,t) {
    const u=wrap(t/24+.1);
    const lift=Math.pow(Math.max(0,Math.sin(tau*u-.3)),1.3);
    const x=216+lift*(39+Math.sin(t*.94)*23);
    const y=246-lift*(59+11*Math.cos(t*1.4));
    c.save();c.translate(x,y);c.rotate(-.35+.28*Math.sin(t*1.6));
    const wings=.64+.1*Math.sin(3*t)+.26*lift*Math.sin(17*t);
    c.scale(wings,1);
    shape(c,'#fcf9df','M0 2Q-10 5 -8 -5Q-7 -10 0 0Q8 -10 9 -4Q10 5 0 2');
    stroke(c,'#825527',1.3,'M0 -2L0 4');
    c.restore();
  }

  function paddyLight(c,t){
    // Small glints on the flooded rice paddies. The bank stays still.
    for(const [x,y,span] of [[575,130,47],[649,147,57],[719,157,49],[686,181,63]]){
      for(let i=0;i<5;i++){
        const f=wrap(t*.21+noise(i+span));
        c.fillStyle='rgba(255,251,209,'+(.67*Math.pow(Math.sin(f*Math.PI),6))+')';
        c.fillRect(x+noise(i+5)*span+f*6,y+noise(i+21)*5,3+noise(i)*9,1.4);
      }
    }
  }

  // The painted train occupies a narrow opening. Rebuild the far bank behind it,
  // then layer the moving carriages between that bank and the front trusses.
  function bridgeBackdrop(c,img) {
    c.drawImage(img,324,109,321,12,324,120,321,26);
    for(let x=327;x<645;x+=3){
      const y=126+noise(x)*9+4*Math.sin(x*.06);
      c.fillStyle=['#365d50','#45745f','#5a8e6c','#789c59'][Math.floor(noise(x+17)*4)];
      c.fillRect(x,y,4,146-y);
    }
    c.drawImage(img,324,141,321,7,324,143,321,6);
  }
  function train(c,t) {
    const x=-120+wrap(t/34+.57)*935;
    c.save(); c.clip(new Path2D('M206 115H702L662 147H235Z'));
    c.translate(x,118+(x-250)*.006); c.transform(1,.006,0,1,0,0);
    for(let i=0;i<4;i++){
      c.save(); c.translate(i*90,0);
      c.fillStyle='#2d3f42'; c.fillRect(0,5,91,19);
      shape(c,'#ea812d','M1 23V6Q1 2 6 2H82Q88 2 88 8V23Z');
      shape(c,'#fae2ab','M1 5Q3 0 8 0H82Q87 1 88 5Z');
      c.fillStyle='#ffbd65'; c.fillRect(1,6,87,2);
      c.fillStyle='#af4e26'; c.fillRect(1,21,87,2);
      for(let j=0;j<9;j++){
        const a=4+j*9;
        c.fillStyle=j%3===0?'#214557':'#285363'; c.fillRect(a,8,7,8);
        c.fillStyle='#91c5ca'; c.fillRect(a,8,7,2);
        c.fillStyle='#f6d594'; c.fillRect(a+1,14,3,1);
        if(j===2||j===6){c.strokeStyle='#a6582a';c.lineWidth=.85;c.strokeRect(a-1,6,9,16);}
      }
      c.fillStyle='#fff6be'; c.fillRect(84,17,4,2); c.restore();
    }
    c.restore();
    for(let i=0;i<5;i++){
      const a=303+i*84.5;
      for(const b of [a-36,a,a+35]){
        c.beginPath();c.moveTo(a,103+i*1.4);c.lineTo(b,148);
        c.strokeStyle='#153e3e';c.lineWidth=5;c.stroke();
        c.strokeStyle='#568776';c.lineWidth=1.4;c.stroke();
      }
    }
    stroke(c,'#173e3e',3,'M248 144L669 147');
    stroke(c,'#8aa379',1,'M248 143L669 146');
    c.save();
    for(let i=0;i<58;i++){
      const px=x+noise(i)*355+Math.sin(i+t)*3;
      if(px<282||px>663)continue;
      c.fillStyle='rgba(255,155,64,.38)';
      c.fillRect(px,191+noise(i+71)*62+Math.sin(t*1.4+i)*1.6,4+noise(i+7)*14,1.5);
    }
    c.restore();
  }
  function reflections(c,key,t) {
    const canal=key==='urban-flood';
    for(let i=0;i<105;i++){
      const u=noise(i+83);
      const x=canal ? 322+110*u+noise(i+30)*410 : 690+noise(i+30)*255;
      const y=canal ? 198+u*77 : 119+u*22;
      const phase=t*(.8+noise(i+1)) + i*5;
      c.fillStyle=i%4?'#f5ffff':'#087386';
      c.globalAlpha=.12+.48*Math.pow(Math.cos(phase),4);
      c.fillRect(x+Math.sin(phase)*5,y+1.5*Math.sin(phase*.6),4+noise(i+41)*16,1.5);
    }
    c.globalAlpha=1;
  }
  function leaves(c,key,t) {
    const blossom=key==='mail';
    for(let i=0;i<16;i++){
      const u=wrap(noise(i+47)+t/(10+noise(i+51)*9));
      const x=noise(i+4)*1280-58+u*98+Math.sin(t*.9+i)*24;
      const y=u*321-10;
      c.save();c.translate(x,y);c.rotate(Math.sin(i+t*1.5)*1.3+u);
      c.scale(.8+noise(i)*.5,.25+.8*Math.abs(Math.cos(i+t)));
      c.globalAlpha=.94*Math.min(1,(1-u)*8);
      shape(c,blossom?'#ffe1e9':'#ffcb3e',blossom?'M0 4Q-10-3-3-6L0-4 2-6Q7-4 0 4Z':'M0 5L-7-3Q-1-8 0-4Q3-8 7-3Z');
      c.restore();
    }
  }
  function steam(c,t) {
    for(let i=0;i<3;i++){
      const f=wrap(i/3+t/6.8);
      c.globalAlpha=Math.sin(f*Math.PI)*.68;
      const x=613+i*10+6*Math.sin(t*.9+i),y=172-f*57;
      stroke(c,'#fff6df',2.2,'M'+x+' '+y+'q-6-7 0-12t-1-13');
    }
    c.globalAlpha=1;
  }

  if(!window.ResizeObserver||!window.IntersectionObserver)return;
  const observer=new IntersectionObserver(entries=>{
    entries.forEach(e=>{frames.get(e.target).visible=e.isIntersecting;});
    start();
  });
  const resize=new ResizeObserver(entries=>entries.forEach(e=>{
    const item=frames.get(e.target);
    const {width,height}=e.contentRect;
    if(!width||!height)return;
    const scale=Math.min(2,window.devicePixelRatio||1,item.w/width,item.h/height);
    item.canvas.width=Math.round(width*scale);
    item.canvas.height=Math.round(height*scale);
    const zoom=Math.max(item.canvas.width/item.w,item.canvas.height/item.h);
    const pos=getComputedStyle(item.img).objectPosition.split(' ').map(v=>parseFloat(v)/100);
    item.ctx.setTransform(zoom,0,0,zoom,(item.canvas.width-item.w*zoom)*pos[0],(item.canvas.height-item.h*zoom)*pos[1]);
    item.ctx.lineCap='round';
    start();
  }));
  function mount(img) {
    if(!img.naturalWidth)return;
    const key=img.src.split('/').pop().split('.')[0];
    let frame=img.parentElement;
    if(!frame.matches('.profile-intro__art,.research-overview__icon')){
      const box=document.createElement('div');frame.insertBefore(box,img);box.appendChild(img);frame=box;
    }
    frame.classList.add('motion-frame');
    const canvas=document.createElement('canvas');
    canvas.setAttribute('aria-hidden','true');
    img.after(canvas);
    const w=img.naturalWidth,h=img.naturalHeight;
    let bg=img;
    if(key==='urban-flood'||key==='river-valley'){
      bg=document.createElement('canvas');bg.width=w;bg.height=h;
      const b=bg.getContext('2d');b.drawImage(img,0,0);
      if(key==='urban-flood')bridgeBackdrop(b,img);
      else clearSky(b,img);
    }
    frames.set(frame,{img,key,canvas,ctx:canvas.getContext('2d'),w,h,bg,visible:false});
    resize.observe(frame);observer.observe(frame);
  }
  const library=document.querySelector(".publication-library");
  const paused=()=>library && (library.classList.contains("motion-paused") || library.querySelector("dialog[open]"));
  let pending=false,elapsed=0,last=0;
  function start(){
    if(!pending&&!document.hidden&&!reduce.matches){pending=true;requestAnimationFrame(draw);}
  }
  function draw(now) {
    pending=false;
    if(reduce.matches||document.hidden||paused())return;
    if(now-last<1000/25){start();return;}
    elapsed+=Math.min(.1,(now-last)/1000);last=now;
    let awake=false;
    for(const item of frames.values()){
      if(!item.visible)continue;
      const {ctx:c,key,bg}=item;
      c.drawImage(bg,0,0);
      clouds(c,key,elapsed);
      stream(c,key,elapsed);
      if(key==='river-valley')swallows(c,elapsed);
      if(key==='fieldwork')meadow(c,elapsed);
      if(key==='river-flood')paddyLight(c,elapsed);
      if(key==='urban-flood'||key==='mail')reflections(c,key,elapsed);
      if(key==='urban-flood')train(c,elapsed);
      if(key==='campus'||key==='mail')leaves(c,key,elapsed);
      if(key==='study')steam(c,elapsed);
      awake=true;
    }
    if(awake)start();
  }
  document.querySelectorAll('.profile-intro__art img,.research-overview__icon img,.landscape-header img,.library-hero__art').forEach(img=>{
    if(img.complete)mount(img);else img.addEventListener('load',()=>mount(img),{once:true});
  });
  document.addEventListener('visibilitychange',start);
  document.addEventListener('pond-motion',start);
  if(library)library.querySelector('dialog').addEventListener('close',start);
  reduce.addEventListener('change',start);
}());
