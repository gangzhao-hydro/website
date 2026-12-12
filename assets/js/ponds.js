// Two independent basins. Heights are in CSS pixels, viewed from above and slightly south.
(function () {
  'use strict';
  const garden = document.querySelector('.paper-collections');
  if (!garden) return;
  const root = garden.dataset.art;
  const banks = garden.querySelector('.banks');
  const cascade = garden.querySelector('.cascade');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const stones = new Image();
  const ledge = new Image();
  const ratio = () => Math.min(devicePixelRatio || 1, 1.6);
  const tau = 2 * Math.PI;
  const hash = i => { const n = Math.sin(i * 49.2 + 7.1) * 18624; return n - Math.floor(n); };
  const pools = Array.from(garden.querySelectorAll('.paper-tray'));
  const water = [];
  let fall, time = 0, last = 0;

  // Orthographic projection. Separate indexed meshes for the sloping bed and
  // moving surface, with the upper pool draining towards the spillway.
  const vertex = `
    attribute vec2 uv;
    uniform vec2 size;
    uniform float t, deep, outlet; uniform mediump float surface;
    varying mediump vec2 v;
    varying mediump float light, crest, wet;
    void main(){
      // Portrait screens see the long axis of the garden running vertically.
      float aspect=size.x/size.y;
      bool portrait=aspect<.86;
      float fit=(portrait ? 1./aspect : aspect)/(3.-deep);
      v=portrait ? vec2(uv.y,1.-uv.x) : uv;
      v=(v-.5)*min(vec2(1.),vec2(fit,1./fit))+.5;
      vec2 p=uv*size;
      vec2 d=min(uv,1.-uv);
      float shore=min(d.x*size.x,d.y*size.y);
      wet=smoothstep(0.,36.,shore);
      float basin=wet*(.7+.18*sin(uv.x*9.+deep)+.12*cos(uv.y*11.));
      float bed=-(12.+deep*21.)*basin;
      vec2 source=mix(vec2(.85,.49),vec2(outlet,.055),deep)*size;
      float r=distance(p,source);
      float splash=sin(r*.22-3.3*t)*exp(-.015*r);
      float a=dot(p,vec2(.064,.039))+t*1.1+sin(.046*p.y+t*.42);
      float b=dot(p,vec2(-.025,.089))-t*.83;
      float wave=(sin(a)+.55*sin(b)+splash*2.1)*wet;
      float z=mix(bed,wave,surface);
      float slope=cos(a)+.62*cos(b)+splash*2.4;
      light=.96+.028*wave+bed*.002;
      crest=(.025+.16*pow(clamp(slope*.48,0.,1.),5.))*wet;
      vec2 screen=p+vec2(.09,-.31)*z;
      gl_Position=vec4(screen/size*vec2(2.,-2.)+vec2(-1.,1.),-z/64.,1.);
    }`;
  const fragment = `
    precision mediump float;
    uniform sampler2D art;
    uniform mediump float surface;
    varying mediump vec2 v;
    varying mediump float light, crest, wet;
    void main() {
      if(surface>.5) gl_FragColor=vec4(.84,1.,.98,crest);
      else gl_FragColor=vec4(texture2D(art,v).rgb*mix(1.,light,wet),1.);
    }`;
  function basin(tray, deep) {
    const canvas = tray.querySelector('.water');
    const gl = canvas.getContext('webgl',{alpha:true,antialias:false});
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,src); gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return;
      gl.attachShader(program,shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const loc = name => gl.getUniformLocation(program,name);
    const clock = loc('t'), surface = loc('surface');
    gl.uniform1f(loc('deep'),deep);
    const vertices=[], indices=[], nx=154, ny=deep ? 120 : 72;
    for(let y=0;y<=ny;y++) for(let x=0;x<=nx;x++) {
      vertices.push(x/nx,y/ny);
      const a=y*(nx+1)+x,b=a+nx+1;
      if(x<nx && y<ny) indices.push(a,b,a+1,b,b+1,a+1);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    const uv=gl.getAttribLocation(program,'uv');
    gl.enableVertexAttribArray(uv); gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    let loaded=false;
    const image=new Image();
    image.onload=()=>{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      loaded=true; draw(0);
    };
    image.src=root+(deep?'lotus.jpg':'spring.jpg');
    function draw(t) {
      if(!loaded || !canvas.clientWidth || gl.isContextLost())return;
      const box=canvas.getBoundingClientRect();
      if(box.bottom<0 || box.top>innerHeight)return;
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(clock,t);
      for (let i=0;i<2;i++) {
        gl.uniform1f(surface,i);
        gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      }
    }
    function resize(outlet) {
      const w=canvas.clientWidth,h=canvas.clientHeight;
      if(!w)return;
      canvas.width=Math.round(w*ratio());canvas.height=Math.round(h*ratio());
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.uniform2f(loc('size'),w,h);gl.uniform1f(loc('outlet'),outlet);
      draw(time);
    }
    water.push({resize,draw});
  }
  pools.forEach(basin);

  function fit(el,w,h){
    el.width=Math.round(w*ratio());el.height=Math.round(h*ratio());
    const ctx=el.getContext('2d');
    ctx.setTransform(ratio(),0,0,ratio(),0,0);
    return ctx;
  }
  function arrange(){
    const w=garden.clientWidth,h=garden.clientHeight;
    if(!w||!h)return;
    const c=fit(banks,w,h);
    const visible=pools.filter(p=>p.clientWidth);
    if (!visible.length) { cascade.hidden=true; fall=null; return; }
    const edge=visible[0].offsetLeft;
    const scale=Math.min(73,Math.max(37,edge*2.2));
    const outlet=w<680 ? .79 : .61;
    const x0=w*outlet, spread=Math.min(72,w*.092);
    water.forEach(item=>item.resize(outlet));
    const rects=visible.map(p=>({x:p.offsetLeft,y:p.parentElement.offsetTop+p.offsetTop,w:p.offsetWidth,h:p.offsetHeight}));
    fall=null;cascade.hidden=visible.length!==2;
    const start=rects[0].y+rects[0].h;
    if(visible.length===2){
      const end=rects[1].y;
      const fw=spread*3.9,fh=end-start+66;
      Object.assign(cascade.style,{width:fw+'px',height:fh+'px',left:(x0-fw/2)+'px',top:(start-18)+'px'});
      fall={ctx:fit(cascade,fw,fh),w:fw,h:fh,spread};
      c.fillStyle='#344e41';
      c.fillRect(edge,start-2,w-2*edge,end-start+4);
      // Carry the upstream colour over the lip between the rocks.
      const lip=c.createLinearGradient(0,start-14,0,start+26);
      lip.addColorStop(0,'#68d3b800');lip.addColorStop(.36,'#58c4af');lip.addColorStop(1,'#216e6d');
      c.fillStyle=lip;
      c.fillRect(x0-spread,start-14,spread*2,40);
      waterfall(time);
    }
    if(!stones.naturalWidth)return;
    let seed=93;
    const random=()=>hash(seed++);
    function rock(x,y,s,aspect) {
      const i=Math.floor(random()*8);
      c.save();c.translate(x,y);c.rotate((random()-.5)*.56);
      c.scale(random()>.5?1:-1,1);
      c.shadowColor='#061e20b0';c.shadowOffsetY=s*.095;c.shadowBlur=5;
      c.drawImage(stones,i%4*150,Math.floor(i/4)*150,150,150,-s/2,-s*aspect/2,s,s*aspect);
      c.restore();
    }
    function bank(y,join) {
      for(let x=edge*.95;x<w-edge*.55;){
        const s=scale*(.68+random()*.56);
        if(!join || Math.abs(x-x0)>spread*.73+s*.36) rock(x,y+(random()-.5)*scale*.2,s,.63+random()*.29);
        x+=s*.55;
      }
    }
    if(fall){
      bank((start+rects[1].y)/2,true);
      for(let k=0;k<2;k++)for(let j=0;j<12;j++){
        const x=hash(j*14+k+4)*w;
        if(x>edge && x<w-edge && Math.abs(x-x0)>spread*1.34)
          rock(x,start+(rects[1].y-start)*(.27+k*.47),scale*(.39+hash(j+19)*.42),.91);
      }
    }
    rects.forEach(({x,y,w:width,h:height},i)=>{
      bank(y,fall&&i===1);bank(y+height,fall&&i===0);
      for(const side of [x,x+width]){
        for(let j=0;j<=height+10;){
          const s=scale*(.58+random()*.45);
          rock(side+(random()-.5)*scale*.18,y+j,s,1.08);
          j+=s*.59;
        }
        rock(side+Math.sign(w/2-side)*edge*.65,y+edge*.54,scale*1.05,.94);
        rock(side+Math.sign(w/2-side)*edge*.65,y+height-edge*.6,scale,.88);
      }
    });
  }
  function waterfall(t){
    if(!fall)return;
    const {ctx:c,w,h,spread:s}=fall,x=w/2,y=h-34;
    c.clearRect(0,0,w,h);
    if(ledge.naturalWidth){
      c.drawImage(ledge,0,Math.round(-.14*h),w,h*1.1);
    } else {
    const fill=c.createLinearGradient(0,0,0,y);
    [[0,'#85dec400'],[.18,'#51b8aa'],[.29,'#b2f5dc'],[.51,'#36a4ab'],[.91,'#66c6cf'],[1,'#ecffff']].forEach(([stop,col])=>fill.addColorStop(stop,col));
    c.beginPath(); c.moveTo(x-s*1.2,0);
    c.bezierCurveTo(x-s*.66,26,x-s*.96,y*.65,x-s*1.04,y);
    c.lineTo(x+s*1.07,y);
    c.bezierCurveTo(x+s*.91,y*.58,x+s*.76,21,x+s*1.16,0);
    c.fillStyle=fill;c.fill();
    }
    c.lineCap='round';
    // Accelerating sheets of falling water and spreading rings at impact.
    for(let i=0;i<90;i++){
      const a=(hash(i)-.5)*2, u=(t*(.68+hash(i+1)*.3)+hash(i+130))%1;
      const stream=i%4;
      const px=v=>x+s*(stream===0?-.71-.32*v+a*.14:stream===1?.87+.15*v+a*.2:a*.41-.16*v)+Math.sin(v*4+i)*1.6;
      const py=v=>16+(y-16)*(.35*v+.65*v*v);
      const v=Math.min(1,u+.06+hash(i+76)*.16);
      c.beginPath();c.moveTo(px(u),py(u));c.lineTo(px(v),py(v));
      c.lineWidth=hash(i+87)*1.8+.44;
      c.strokeStyle='rgba(240,255,255,'+(.47*Math.sin(u*Math.PI))+')'; c.stroke();
    }
    for(let i=0;i<4;i++){
      const f=(i*.25+t*.54)%1;
      c.strokeStyle='rgba(224,255,255,'+(.65*(1-f))+')'; c.lineWidth=1.3;
      c.beginPath();c.ellipse(x,y,s*(.84+f*.82),6+24*f,0,0,Math.PI);c.stroke();
    }
    for(let i=0;i<125;i++){
      const a=hash(i)*tau, v=(hash(i+70)+t*(.75+hash(i+32)))%1;
      c.fillStyle='rgba(246,255,253,'+(.83*(1-v))+')';
      c.beginPath();c.arc(x+s*(hash(i+17)-.5)*2.16+Math.cos(a)*12*v,
        y+Math.sin(a)*(4+12*v)+v*5,.45+hash(i+66)*3.5,0,tau);c.fill();
    }
  }
  const observer=new ResizeObserver(arrange);
  observer.observe(garden);pools.forEach(p=>observer.observe(p));
  ledge.onload=arrange;ledge.src=root+'cascade.png';
  stones.onload=arrange;stones.src=root+'bank.png';
  // Share the fish clock so that Pause freezes both levels and the spillway.
  garden.drawWater=now=>{
    if(motion.matches || now-last<40)return;
    time+=Math.min(.08,(now-last)/1000);last=now;
    water.forEach(item=>item.draw(time));
    if(fall){
      const box=cascade.getBoundingClientRect();
      if(box.top<innerHeight && box.bottom>0)waterfall(time);
    }
  };
}());
