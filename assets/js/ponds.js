// Two independent basins. Heights are in CSS pixels, viewed from above and slightly south.
(function () {
  'use strict';
  const garden = document.querySelector('.paper-collections');
  if (!garden) return;
  const root = garden.dataset.art;
  const banks = garden.querySelector('.banks');
  const cascade = garden.querySelector('.cascade');
  const plants = new Image();
  const stones = new Image();
  const ledge = new Image();
  const ratio = () => Math.min(devicePixelRatio || 1, 1.6);
  const tau = 2 * Math.PI;
  const hash = i => { const n = Math.sin(i * 49.2 + 7.1) * 18624; return n - Math.floor(n); };
  const pools = Array.from(garden.querySelectorAll('.paper-pond'));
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
  // The same shoreline clips the water, seats the rocks and bounds the fish.
  // The two lobes have opposing curves at the central spillway.
  const outlines = [
    [[.01,.48],[.07,.24],[.22,.065],[.38,.04],[.55,.107],[.75,.028],[.91,.14],[.991,.42],
     [.95,.75],[.81,.91],[.62,.99],[.46,.925],[.31,.98],[.13,.91],[.033,.74]],
    [[.009,.43],[.055,.20],[.18,.06],[.34,.113],[.48,.064],[.63,.015],[.81,.064],[.96,.225],
     [.986,.48],[.928,.69],[.85,.9],[.63,.987],[.47,.913],[.26,.979],[.087,.86],[.035,.67]]
  ];
  function shoreline(pool) {
    const w=pool.clientWidth,h=pool.clientHeight,lower=pool===pools[1];
    const tall=lower && h>w*1.35;
    const vertical=[
      [.012,.46],[.068,.34],[.024,.21],[.089,.087],[.25,.027],[.48,.015],
      [.69,.008],[.88,.041],[.972,.13],[.92,.26],[.989,.39],[.95,.54],
      [.976,.72],[.92,.87],[.795,.958],[.57,.984],[.35,.977],[.15,.928],
      [.039,.82],[.074,.67],[.008,.58]
    ];
    const nodes=(tall?vertical:outlines[lower?1:0]).map(([x,y])=>[x*w,y*h]);
    const edge=[];
    nodes.forEach((b,i)=>{
      const at=j=>nodes[(i+j+nodes.length)%nodes.length],a=at(-1),c=at(1),d=at(2);
      for(let j=0;j<14;j++){
        const t=j/14;
        edge.push(b.map((v,k)=>v+.5*t*(c[k]-a[k]+t*(2*a[k]-5*v+4*c[k]-d[k]+t*(3*(v-c[k])+d[k]-a[k])))));
      }
    });
    return edge;
  }

  // Cache horizontal water spans once per layout, including a safety margin
  // for the stone overhang and the largest part of a turning tail.
  garden.swimLimits=floor=>{
    const pool=floor.parentElement,edge=shoreline(pool);
    const spans=Array.from({length:pool.clientHeight+1},()=>[Infinity,-Infinity]);
    edge.forEach(([x,y],i)=>{
      const [u,v]=edge[(i+1)%edge.length];
      for(let row=Math.ceil(Math.min(y,v));row<Math.max(y,v);row++){
        const px=x+(u-x)*(row-y)/(v-y);
        if(spans[row]){
          spans[row][0]=Math.min(spans[row][0],px);
          spans[row][1]=Math.max(spans[row][1],px);
        }
      }
    });
    const margin=pool.offsetLeft*.99,ox=floor.offsetLeft,oy=floor.offsetTop;
    // At the two tips, the shallow indentations can split one scanline
    // into two channels. Stay below/above those tips to avoid the islands.
    const tall=pool===pools[1] && pool.clientHeight>pool.clientWidth*1.35;
    const top=pool.clientHeight*(tall ? .024 : .114);
    const bottom=pool.clientHeight*(tall ? .97 : .91);
    const height=floor.clientHeight,width=floor.clientWidth;
    const cache=new Map();
    return (y,r)=>{
      const radius=Math.min(Math.ceil(r/4)*4,Math.floor(Math.min(width,height)*.42));
      let rows=cache.get(radius);
      if(!rows){
        rows=[];
        const pad=margin+radius;
        for(let j=0;j<=height;j++){
          let left=radius, right=width-radius;
          if(j<radius || j>height-radius || j+oy<top+pad || j+oy>bottom-pad)continue;
          for(let k=-6;k<=6;k++){
            const dy=pad*k/6, dx=Math.sqrt(Math.max(0,pad*pad-dy*dy));
            const span=spans[Math.round(oy+j+dy)];
            if(!span){left=Infinity;break;}
            left=Math.max(left,span[0]+dx-ox);
            right=Math.min(right,span[1]-dx-ox);
          }
          if(left<right)rows[j]={left,right,y:j};
        }
        // Project positions beyond the rounded tips back into open water.
        const first=rows.find(Boolean) || {left:width/2,right:width/2,y:height/2};
        for(let j=0;j<=height;j++)if(!rows[j])rows[j]=rows[j-1]||first;
        cache.set(radius,rows);
      }
      return rows[Math.round(Math.min(height,Math.max(0,y)))];
    };
  };

  function arrange(){
    const w=garden.clientWidth,h=garden.clientHeight;
    if(!w||!h){fall=null;cascade.hidden=true;return;}
    const c=fit(banks,w,h);
    const visible=pools.filter(p=>p.clientWidth);
    if (!visible.length) { cascade.hidden=true; fall=null; return; }
    const edge=visible[0].offsetLeft,scale=Math.max(1,edge*1.78);
    const outlet=w<680 ? .70 : .61;
    const x0=w*outlet,spread=Math.min(72,w*.092);
    water.forEach(item=>item.resize(outlet));
    const contours=visible.map(p=>{
      const points=shoreline(p);
      p.style.clipPath='polygon('+points.map(([x,y])=>x.toFixed(1)+'px '+y.toFixed(1)+'px').join(',')+')';
      return points.map(([x,y])=>[x+p.offsetLeft,y+p.parentElement.offsetTop+p.offsetTop]);
    });
    fall=null;cascade.hidden=visible.length!==2;
    if(visible.length===2){
      function level(points,bottom){
        const cuts=[];
        points.forEach(([x,y],i)=>{
          const [u,v]=points[(i+1)%points.length];
          if((x>x0)!==(u>x0))cuts.push(y+(v-y)*(x0-x)/(u-x));
        });
        return bottom?Math.max(...cuts):Math.min(...cuts);
      }
      const start=level(contours[0],true),end=level(contours[1],false);
      const fw=spread*3.9,fh=end-start+66;
      // A tapered mossy sill supports the waterfall between the two curves.
      c.fillStyle='#445940';
      c.beginPath();
      c.moveTo(x0-spread*1.28,start-5);c.lineTo(x0+spread*1.28,start-5);
      c.lineTo(x0+spread*1.48,end+6);c.lineTo(x0-spread*1.48,end+6);
      c.closePath();c.fill();
      Object.assign(cascade.style,{width:fw+'px',height:fh+'px',left:(x0-fw/2)+'px',top:(start-18)+'px'});
      fall={ctx:fit(cascade,fw,fh),w:fw,h:fh,spread};
      const lip=c.createLinearGradient(0,start-14,0,end+12);
      lip.addColorStop(0,'#68d3b800');lip.addColorStop(.28,'#58c4af');lip.addColorStop(1,'#216e6d');
      c.fillStyle=lip;
      c.fillRect(x0-spread,start-14,spread*2,end-start+26);
      waterfall(time);
    }
    if(!stones.naturalWidth)return;
    let seed=93;
    const random=()=>hash(seed++);
    function rock(x,y,s,aspect) {
      const i=Math.floor(random()*8);
      c.save();c.translate(x,y);c.rotate((random()-.5)*.56);
      c.scale(random()>.5?1:-1,1);
      c.shadowColor='#061e20a0';c.shadowOffsetY=s*.095;c.shadowBlur=5;
      c.drawImage(stones,i%4*150,Math.floor(i/4)*150,150,150,-s/2,-s*aspect/2,s,s*aspect);
      c.restore();
    }
    function plant(tile,x,y,s,flip=false){
      if(!plants.naturalWidth)return;
      const cell=plants.naturalWidth/3;
      s=Math.min(s,w*.25);
      const cx=Math.max(s/2,Math.min(w-s/2,x));
      const cy=Math.max(s*.44,Math.min(h-s*.42,y));
      c.save();c.translate(cx,cy);if(flip)c.scale(-1,1);
      c.shadowColor='#132d25a1';c.shadowOffsetY=s*.043;c.shadowBlur=s*.055;
      c.drawImage(plants,tile%3*cell,Math.floor(tile/3)*cell,cell,cell,-s/2,-s/2,s,s);
      c.restore();
    }
    if(fall){
      const start=cascade.offsetTop+18,end=start+fall.h-66;
      for(const side of [-1,1]){
        const x=x0+side*spread*1.45;
        for(let y=start;y<end+scale*.2;y+=scale*.38){
          rock(x+(random()-.5)*scale*.25,y,scale*.94,.89);
        }
        plant(side<0?3:4,x+side*scale*.36,(start+end)/2,scale*1.1);
      }
    }
    contours.forEach((points,index)=>{
      const pool=visible[index],lower=pool===pools[1];
      const mid=pool.parentElement.offsetTop+pool.offsetTop+pool.clientHeight/2;
      const path=new Path2D();
      points.forEach(([x,y])=>path.lineTo(x,y));path.closePath();
      c.save();c.strokeStyle='#174e4566';c.shadowColor='#0e4d43';c.shadowBlur=scale*.35;
      c.lineWidth=scale*.36;c.stroke(path);c.restore();
      let step=0;
      const tufts=[];
      points.forEach(([x,y],i)=>{
        const [u,v]=points[(i+1)%points.length],dist=Math.hypot(u-x,v-y);
        while(step<dist){
          const px=x+(u-x)*step/dist,py=y+(v-y)*step/dist;
          const s=scale*(.57+random()*.51);
          const spilling=fall && (lower?py<mid:py>mid) && Math.abs(px-x0)<spread*.78;
          if(!spilling){
            rock(px,py+(random()-.5)*scale*.13,s,.78+random()*.2);
            if(random()<.45)rock(px+(random()-.5)*s,py+s*.2,s*.48,.86);
            if(random()<.105 && Math.abs(px-x0)>spread*1.55)tufts.push([4,px,py-s*.13,s*.86,random()<.5]);
          }
          step+=s*.48;
        }
        step-=dist;
      });
      tufts.forEach(args=>plant(...args));
      const top=mid-pool.clientHeight/2;
      // A few taller silhouettes frame the pools; low flowers lead the eye
      // from the headwater to the cascade and down to the lotus leaves.
      const planting=pool===pools[1] && pool.clientHeight>pool.clientWidth*1.35?
        [[0,.084,.099,2.55],[3,.08,.106,1.28],[2,.93,.269,2.35],[5,.925,.275,1.28],
         [4,.036,.465,1.46],[3,.957,.564,1.42],[5,.071,.683,1.23],[4,.92,.866,1.38],
         [3,.135,.923,1.39],[4,.295,.968,1.33]]:
        lower?
        [[0,.064,.212,2.7],[4,.115,.17,1.28],[3,.047,.225,1.4],[5,.35,.077,1.15],
         [2,.926,.204,2.45],[4,.922,.163,1.06],[3,.958,.43,1.1],
         [4,.085,.85,1.55],[5,.139,.907,1.24],[3,.77,.934,1.52],[4,.828,.897,1.19]]:
        [[1,.929,.216,2.35],[4,.959,.253,1.23],[5,.819,.087,1.15],[3,.518,.078,1.25],
         [4,.052,.37,1.3],[5,.05,.69,1.36],[4,.229,.956,1.26],[3,.88,.8,1.59],[4,.939,.73,1.14]];
      for(const [tile,x,y,s] of planting){
        if(tile>=3 && w<540 && s<1.2)continue;
        const size=Math.min(s*scale,w*.25);
        const px=edge+x*pool.clientWidth,py=top+y*pool.clientHeight;
        const cy=py-size*(tile<3 ? .34 : .07);
        if(tile===1){
          const baseX=Math.min(w-size/2,px)-size*.065;
          const baseY=Math.max(size*.44,cy)+size*.34;
          rock(baseX,baseY,scale*1.17,.76);
          plant(4,baseX+size*.18,baseY,scale*.88);
        }
        plant(tile,px,cy,size);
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
  plants.onload=arrange;plants.src=root+'pond-garden.png';
  stones.onload=arrange;stones.src=root+'bank.png';
  // Share the fish clock so that Pause freezes both levels and the spillway.
  garden.drawWater=now=>{
    if(now-last<40)return;
    time+=Math.min(.08,(now-last)/1000);last=now;
    water.forEach(item=>item.draw(time));
    if(fall){
      const box=cascade.getBoundingClientRect();
      if(box.top<innerHeight && box.bottom>0)waterfall(time);
    }
  };
}());
