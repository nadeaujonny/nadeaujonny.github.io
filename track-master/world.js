// The stadium: sky, stands, crowd and ground, painted by one fragment shader behind the tiles.
// The ground is worked out per pixel, so paint on the track really moves underneath you.
const World = (() => {
  const cv = document.getElementById('world');
  const gl = cv.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  const DEPTH = 3.4;                       // how fast things shrink with distance; tiles use the same number
  const view = { W: 1, H: 1, cx: 0, hitY: 0, vanY: 0, lane: 0 };
  let px = 1, crowd = 0.3, cur = null, uni = null, texBack, texBoard, texNum, texSky, texProps, tall = [1, 1, 1, 1], fine = true, warm = 0, prog, propProg, quad, propBuf;

  // The track is a real oval, measured in lane widths: two straights joined by two half circles, run anticlockwise.
  const EYE = 5, RADIUS = 26, HALF = 22, LAP = 4 * HALF + 2 * Math.PI * RADIUS;
  const VERT = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const FRAG = `
precision highp float;
const float EYE=${EYE.toFixed(1)},RADIUS=${RADIUS.toFixed(1)},HALF=${HALF.toFixed(1)};
uniform vec2 R,cam,dir; uniform float px,cx,hy,vy,lw,lpb,pos,beat,bg,lift,dusk,sun,wave,big,bar,hq,heat,day,amb,kind,sunx,sunr;
uniform vec3 cT,cL,cG1,cG2,cS1,cS2,cp[4];
uniform sampler2D back,board,num,air;
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float band(float x,float w,float a){return 1.-smoothstep(w-a*.5,w+a*.5,abs(x));}
vec3 pick(float h){return h<.25?cp[0]:h<.5?cp[1]:h<.75?cp[2]:cp[3];}
// ink dots on a 45 degree screen, the way a poster shades: v is how much of the paper is covered
float dots(vec2 p,float v){vec2 q=fract(mat2(.7071,-.7071,.7071,.7071)*p/5.5)-.5;float r=sqrt(clamp(v,0.,1.))*.72;return smoothstep(r+.11,r-.11,length(q))*step(.015,v);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/px; float W=R.x/px,H=R.y/px; vec3 c;
  float boardH=clamp(H*.034,16.,30.), fullH=clamp(H*.15,70.,150.)*big, standH=fullH*(hq<.5||kind<.5?1.:kind<1.5?.8:.44), top=vy-boardH-standH;
  if(p.y>=vy){
    // where this pixel is on the ground, first from the runner's eyes, then on the plan of the oval
    float s=max((p.y-vy)/(hy-vy),.004), F=EYE*(1./s-1.), S=(p.x-cx)/(s*lw);
    vec2 g=cam+vec2(dir.x,dir.y)*S+vec2(-dir.y,dir.x)*F;
    float cy=clamp(g.y,-HALF,HALF); vec2 q=vec2(g.x,g.y-cy); float rr=max(length(q),.001), u=rr-RADIUS; vec2 n=q/rr;
    float ang=atan(q.y,q.x), bendL=3.14159265*RADIUS, arc;
    if(q.y>0.) arc=2.*HALF+RADIUS*ang; else if(q.y<0.) arc=4.*HALF+bendL+RADIUS*(ang+3.14159265);
    else arc=g.x>0.?g.y+HALF:3.*HALF+bendL-g.y;
    float lap=4.*HALF+2.*bendL, da=mod(arc-pos+lap*.5,lap)-lap*.5, z=beat+da/lpb;
    // how much ground one pixel covers, across the lanes and along them
    vec2 foot=vec2(1./(s*lw),EYE/(s*s*(hy-vy))), nc=vec2(dot(n,dir),dot(n,vec2(-dir.y,dir.x)));
    float au=1.4*length(nc*foot), az=1.4*length(vec2(nc.y,nc.x)*foot)/lpb;
    float far=smoothstep(.03,.16,s);
    c=mix(cG1,cG2,mix(.5,step(.5,fract(g.y/14.)),smoothstep(9.,2.,foot.y)));
    float sunX=(p.x-W*sunx)/W;
    if(hq>.5){
      c=mix(c,cG2*.93,.55*mix(.5,step(.5,fract(g.x/9.)),smoothstep(7.,1.5,foot.x)));                       // mown both ways, like a pitch
      float cl=sin(g.x*.21+beat*.06)*sin(g.y*.17+1.7)+.45*sin(g.x*.47-g.y*.39);                             // clouds passing over
      c*=1.-.15*day*smoothstep(.42,.5,cl);
      if(s>.15){ vec2 cell=floor(g*2.6),f=fract(g*2.6)-.5; float h=hash(cell),near=smoothstep(.16,.34,s);
      vec2 o=(vec2(hash(cell+7.),hash(cell+13.))-.5)*.5; float d=length((f-o)*vec2(1.,.8));
      c=mix(c,c*.78,near*step(.62,h)*step(h,.9)*step(abs(f.x-o.x),.035)*step(abs(f.y-o.y),.2));             // tufts
      c=mix(c,mix(cL,pick(h*23.-floor(h*23.)),.45),near*step(.93,h)*(1.-smoothstep(.085,.12,d))); }           // flowers, shells, pebbles
      float ap=1.-smoothstep(3.42,3.42+au,abs(u)); c=mix(c,mix(cT*.74,cG2,.12)*(1.+(hash(floor(g*40.))-.5)*.08*far),ap);   // the outside lanes, where the others run
      c=mix(c,cL,.55*band(abs(u)-3.42,.035,au)*far);
    }
    c*=1.+(hash(floor(g*34.))-.5)*.07*smoothstep(.35,.9,s);
    float on=1.-smoothstep(2.17,2.17+au,abs(u));
    vec3 t=cT*(1.+(hash(floor(vec2(u*90.,z*110.)))-.5)*.10*smoothstep(.3,.8,s));
    t*=1.-.05*step(.5,fract((u+4.)*.5));
    if(hq>.5){ t*=1.+.07*sin((u+2.)*3.14159*.5+1.57)*sign(abs(u)-1.); t=mix(t,t*1.22+.05,exp(-sunX*sunX*16.)*smoothstep(.75,.1,s)*(.35+.65*day)); t*=1.-.13*smoothstep(1.7,2.15,abs(u)); }
    float ln=0.; for(int i=-2;i<=2;i++) ln=max(ln,band(u-float(i),.018,au));
    ln=max(ln,.6*band(abs(fract((z-4.)/bar+.5)-.5)*bar,.034,az)*step(abs(da),lap*.3)*smoothstep(3.,.4,az));   // a line on every bar,
    ln=max(ln,.2*band(abs(fract(z+.5)-.5),.016,az)*step(abs(da),lap*.3)*smoothstep(.9,.2,az));           // and a fainter one on every beat
    float zz=mod(z-4.,bar*4.); if(zz>1.1&&zz<2.9&&abs(u)<2.){ vec2 q=vec2((u+2.)/4.,(zz-1.1)/1.8); ln=max(ln,texture2D(num,vec2(q.x,1.-q.y)).a*.85); }
    t=mix(t,cL,ln*mix(.55,1.,far));
    float curb=band(abs(u)-2.11,.05,au); t=mix(t,mix(cL,cp[2],step(.5,fract(z*.5))*smoothstep(1.6,.3,az)),curb);
    t=mix(t,vec3(1.,.82,.17),curb*heat*step(.5,fract(z*.5-beat*.5)));                                     // the kerb lights up on a streak
    c=mix(c,t,on);
    if(hq>.5){
      if(amb>2.5){ vec2 m=g*.36+vec2(sin(beat*.35),cos(beat*.27))*.8; c+=pick(hash(floor(m)))*mix(.34,.13,on)*smoothstep(.34,.26,length(fract(m)-.5))*smoothstep(.02,.12,s); }          // mirror ball
      else if(amb>1.5){ float k=sin(g.x*1.25+beat*.22+1.6*sin(g.y*.9+beat*.13))+sin(g.y*1.45-beat*.18+1.5*sin(g.x*1.1)); c+=vec3(.55,.8,.8)*mix(.24,.12,on)*smoothstep(.2,.0,abs(k))*smoothstep(.05,.3,s); }   // light through water
      else if(amb>.5){ float gap=lap/16.,pz=mod(arc,gap)-gap*.5,pool=exp(-(pz*pz*.055+u*u*.045)); c=c*(.74+.62*pool)+vec3(.09,.07,.02)*pool; }                                         // floodlights
      c=mix(c,mix(cS2,c,.35),.55*smoothstep(.085,.0,s));                                                     // haze far off
      float sh=(p.y-vy)/(standH*.42); c=mix(c,c*.78,dots(p,1.-sh*.95)*step(sh,1.1)*(.55+.45*day));         // the stand's shadow
      vec2 vg=vec2((p.x-cx)/W,(p.y-H*.55)/H); c*=1.-.32*smoothstep(.28,.75,dot(vg,vg)*2.4);
    } else c*=1.-.22*band(p.y-vy,7.,8.);
  } else {
    float t=clamp((p.y)/(vy),0.,1.); if(hq>.5){ float k=t*6.2,v=smoothstep(.25,.95,fract(k)); c=mix(cS1,cS2,min(1.,(floor(k)+dots(p,v))/6.)); } else c=mix(cS1,cS2,floor(t*7.)/6.);
    vec2 sp=p-vec2(W*sunx,mix(vy*.2,vy*.8,sun)); float sr=clamp(min(W,H)*.06,24.,56.)*sunr;
    if(hq>.5){
      float sd=length(sp),an=atan(sp.y,sp.x); vec3 sc=vec3(1.,.95,.78);
      c=mix(c,sc,.15*day*step(.5,fract(an*2.2282+beat*.012))*smoothstep(sr*9.,sr*1.5,sd));                  // poster sunbeams
      c=mix(c,sc,.2*(1.-smoothstep(sr*1.75-1.,sr*1.75+1.,sd))+.13*(1.-smoothstep(sr*2.7-1.,sr*2.7+1.,sd)));
    }
    c=mix(c,vec3(1.,.96,.83),1.-smoothstep(sr-1.,sr+.6,length(sp)));
    float bh=max(fullH*1.5+(fullH-standH)*.75,90.);
    if(hq>.5&&p.y<top){ float ah=max(top*1.05,120.); vec4 a=texture2D(air,vec2((p.x+bg*.22+beat*1.4)/(ah*4.),p.y/ah)); c=mix(c,a.rgb/max(a.a,.001),a.a); }
    float by=(top-p.y)/bh; if(by<1.&&by>-.08){ vec4 b=texture2D(back,vec2((p.x+bg*.6)/(bh*4.),1.-max(by,.004))); c=mix(c,b.rgb/max(b.a,.001),b.a); }
    if(hq>.5&&kind<1.5&&p.y<=top&&p.y>top-34.*big){                                                                    // flags along the roof
      float fx=mod(p.x+bg,176.)-60.,id=floor((p.x+bg)/176.),up=top-p.y,wv=sin(fx*.22-beat*3.14159)*2.2*clamp(fx*.1,0.,1.);
      if(abs(fx)<1.3) c=vec3(.93,.94,.97); else if(fx>0.&&fx<25.&&up-wv>14.*big&&up-wv<31.*big) c=mod(id,3.)<1.?cp[3]:mod(id,3.)<2.?cp[1]:cp[0];
    }
    if(p.y>top){
      float y=vy-boardH-p.y;
      if(y<0.){ vec4 b=texture2D(board,vec2((p.x+bg)/(boardH*64.),(p.y-vy+boardH)/boardH)); c=b.rgb; }
      else{
        float n=big>.8?6.:5.; if(hq>.5&&kind>.5) n=kind<1.5?n-1.:2.; float rh=standH/(n+.55), row=floor(y/rh); c=cp[2]*(.42+.05*row);
        if(row<n){
          float cw=rh*.86; vec2 q=vec2(p.x+bg,y-row*rh); float xx=q.x/cw+.5*mod(row,2.), id=floor(xx);
          float h=hash(vec2(id,row+3.)),h2=hash(vec2(id+17.,row)),odd=hash(vec2(id+5.,row+9.));
          float hop=lift*abs(sin(3.14159*(beat*.5+floor(h*2.)*.5)))*(.4+.6*h2);
          hop=max(hop,1.2*exp(-pow((p.x/W-wave)*9.,2.)));
          vec2 l=vec2((fract(xx)-.5)*cw,q.y-hop*rh*.24); if(hq>.5){ l.y+=(odd-.35)*rh*.2; l.x+=(fract(odd*7.)-.5)*cw*.14; }   // nobody is the same height
          float seat=cw*17.,ax=abs(mod(q.x,seat)-seat*.5);
          if(hq>.5&&ax<cw*.62) c=mix(cp[2],vec3(1.),.30)*(q.y<rh*.5?.82:1.);                                  // stairs between the blocks
          else if(h2>.1){
            vec3 shirt=pick(h); if(hq>.5) shirt=mix(shirt,step(.5,fract((id+row*1.5)*.085-beat*.25))>.5?cp[1]:cp[3],smoothstep(.7,.95,heat));   // everyone holds up a card
            float a=1./px;
            float body=(1.-smoothstep(cw*.3-a,cw*.3+a,abs(l.x)))*(1.-smoothstep(rh*.4-a,rh*.4+a,l.y));
            float arm=step(.72,h2+hop*.25)*step(.5,hop)*(1.-smoothstep(rh*.05,rh*.05+a,abs(abs(l.x)-cw*.32)))*step(l.y,rh*.74);
            c=mix(c,shirt,max(body,arm));
            vec3 skin=h2<.35?vec3(.95,.78,.64):h2<.6?vec3(.78,.55,.38):h2<.82?vec3(.5,.32,.22):vec3(.98,.86,.75);
            float hd=length(l-vec2(0.,rh*.56)); c=mix(c,skin,1.-smoothstep(rh*.19-a,rh*.19+a,hd));
            c=mix(c,mix(vec3(.13,.1,.12),shirt,step(.7,h)),(1.-smoothstep(rh*.2-a,rh*.2+a,hd))*step(rh*.6,l.y));
            if(hq>.5&&fract(odd*31.)>.955){ vec2 b=abs(l-vec2(0.,rh*(.72+.1*hop))); if(b.x<cw*.47&&b.y<rh*.2) c=b.y>rh*.045&&b.y<rh*.1&&b.x<cw*.34?vec3(.12,.1,.2):vec3(.98,.95,.86); }   // home-made signs
            if(hq>.5){ float fl=hash(vec2(id+floor(beat*3.)*7.,row+31.)); c=mix(c,vec3(1.),step(1.-.012*lift,fl)*smoothstep(rh*.5,rh*.1,length(l-vec2(0.,rh*.45)))); }   // cameras going off
          }
        }
        c*=1.-.3*smoothstep(standH*.72,standH,y);
        if(hq>.5&&kind>.5){ if(standH-y<3.) c=mix(cp[2],vec3(1.),.45); if(kind>1.5&&y<rh*.34&&y>rh*.22) c=mix(cL,cp[2],.12); }
        if(hq>.5&&kind<.5){
          float rf=standH*.13,dn=standH-y;                                                                     // a roof, its shadow, and bunting under it
          c*=mix(1.,.55,dots(p,1.15-dn/(standH*.42))*step(dn,standH*.46));
          float bx=(p.x+bg)/15.,tri=abs(fract(bx)-.5)*2.; if(dn>rf&&dn<rf+13.*big*(1.-tri)) c=mix(pick(hash(vec2(floor(bx),5.))),vec3(1.),.08);
          if(dn<rf){ c=mix(cp[2],vec3(1.),.16); c=mix(c,cL,step(rf*.62,dn)); c*=1.-.12*step(.5,fract((p.x+bg)/88.)); if(dn<2.) c=mix(c,vec3(1.),.5); }
        }
      }
    }
  }
  c*=mix(vec3(1.),vec3(.60,.55,.86),dusk);
  c*=1.+.07*heat*day;
  c+=(hash(floor(gl_FragCoord.xy))-.5)*.022;
  gl_FragColor=vec4(c,1.);
}`;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  function texture(unit, src, repeat) {
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t;
  }
  const canvas = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

  // What stands behind the stadium. 1024 x 256, repeats sideways, bottom edge sits on the roof.
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return 'rgb(' + A.map((v, i) => Math.round(255 * (v + (B[i] - v) * t))).join() + ')'; };
  const SCENES = {
    poplars(c, v) { const g = v.grass[1]; for (let i = 0; i < 26; i++) { const x = i * 40 + (i * 37 % 19), h = 70 + (i * 53 % 60); c.fillStyle = mix(g, i % 2 ? '#14304a' : v.sky[1], i % 2 ? .35 : .25);
      c.beginPath(); c.ellipse(x, 256 - h * .45, 11 + i % 4 * 2, h * .62, 0, 0, 7); c.fill(); } },
    cranes(c, v) { const k = mix('#173a6e', v.sky[0], .15); c.strokeStyle = c.fillStyle = k; for (const [x, s] of [[120, 1], [420, .75], [560, 1.1], [860, .85]]) { c.lineWidth = 7 * s;
      c.beginPath(); c.moveTo(x, 256); c.lineTo(x, 256 - 150 * s); c.moveTo(x - 46 * s, 256 - 120 * s); c.lineTo(x + 130 * s, 256 - 160 * s); c.moveTo(x, 256 - 178 * s); c.lineTo(x + 126 * s, 256 - 158 * s); c.stroke();
      c.fillRect(x - 54 * s, 256 - 130 * s, 26 * s, 22 * s); c.lineWidth = 2; c.beginPath(); c.moveTo(x + 100 * s, 256 - 153 * s); c.lineTo(x + 100 * s, 256 - 84 * s); c.stroke(); c.fillRect(x + 88 * s, 256 - 84 * s, 24 * s, 15 * s); }
      ['#e2513a', '#ffffff', '#2466ad', '#e2513a', '#f1ece2', '#173a6e'].forEach((q, i) => { c.fillStyle = q; c.fillRect(640 + (i % 3) * 52, 226 - Math.floor(i / 3) * 26, 50, 24); c.fillRect(230 + (i % 3) * 52, 232 - Math.floor(i / 3) * 24, 50, 22); }); },
    chimneys(c, v) { const a = mix('#31506b', v.sky[1], .35), b = mix('#5a4a4e', v.sky[1], .2); for (let i = 0; i < 9; i++) { c.fillStyle = a; c.fillRect(i * 116 + 8, 256 - 60 - i * 47 % 50, 88, 120); }
      c.fillStyle = b; for (const x of [90, 330, 520, 830]) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 7, 70 + x % 60); c.lineTo(x + 27, 70 + x % 60); c.lineTo(x + 34, 256); c.fill(); }
      c.fillStyle = 'rgba(255,252,244,.8)'; for (const x of [90, 520]) for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(x + 20 + i * 24, 64 + x % 60 - i * 9, 10 + i * 4, 0, 7); c.fill(); } },
    hills(c, v) { [[.55, 92, 40, 1], [.25, 58, 28, 2]].forEach(([t, b, a, k]) => { c.fillStyle = mix(k === 1 ? '#5b2c86' : v.grass[1], v.sky[1], t); c.beginPath(); c.moveTo(0, 256);
      for (let x = 0; x <= 1024; x += 8) c.lineTo(x, 256 - b - a * Math.sin(x / 1024 * Math.PI * 2 * (k + 1) + k)); c.lineTo(1024, 256); c.fill(); });
      for (let i = 0; i < 22; i++) { c.fillStyle = i % 3 ? '#ffffff' : '#f39bb1'; c.beginPath(); c.arc(i * 47 + 12, 226 - i * 31 % 22, 14 + i % 4 * 3, 0, 7); c.fill(); } },
    mesas(c, v) { for (const [x, w, h, t] of [[40, 260, 120, .35], [420, 180, 90, .45], [700, 240, 150, .3]]) { c.fillStyle = mix('#c4512d', v.sky[1], t); c.beginPath(); c.moveTo(x - 40, 256); c.lineTo(x, 256 - h); c.lineTo(x + w, 256 - h); c.lineTo(x + w + 50, 256); c.fill();
      c.fillStyle = mix('#8f3420', v.sky[1], t); c.fillRect(x, 256 - h, w, 13); }
      c.strokeStyle = '#14526b'; c.lineCap = 'round'; for (const x of [370, 640, 1000]) { c.lineWidth = 12; c.beginPath(); c.moveTo(x, 256); c.lineTo(x, 160); c.moveTo(x, 214); c.lineTo(x - 26, 214); c.lineTo(x - 26, 188); c.moveTo(x, 200); c.lineTo(x + 24, 200); c.lineTo(x + 24, 176); c.stroke(); } },
    city(c, v) { for (let k = 0; k < 2; k++) for (let i = 0; i < 17; i++) { const x = i * 61 + k * 27, h = (k ? 50 : 96) + (i * 71 + k * 40) % 80; c.fillStyle = mix('#4a2352', v.sky[1], k ? .08 : .45); c.fillRect(x, 256 - h, 46 + i % 3 * 8, h);
      if (k) { c.fillStyle = '#fbc765'; for (let w = 0; w < 9; w++) if ((w * 7 + i * 5) % 4) c.fillRect(x + 8 + w % 3 * 13, 256 - h + 10 + Math.floor(w / 3) * 17, 6, 9); } } },
    floodlights(c, v) { c.fillStyle = mix('#0b1238', v.sky[1], .1); for (let i = 0; i < 14; i++) c.fillRect(i * 74, 256 - 24 - i * 29 % 34, 66, 70);
      for (const x of [150, 662]) { c.fillStyle = '#0b1238'; c.beginPath(); c.moveTo(x - 10, 256); c.lineTo(x - 4, 80); c.lineTo(x + 4, 80); c.lineTo(x + 10, 256); c.fill(); c.fillRect(x - 58, 14, 116, 76);
        for (let i = 0; i < 15; i++) { c.fillStyle = '#fff6d2'; c.beginPath(); c.arc(x - 44 + i % 5 * 22, 29 + Math.floor(i / 5) * 23, 9, 0, 7); c.fill(); } } },
    moon(c) { c.fillStyle = '#ffffff'; for (let i = 0; i < 70; i++) c.fillRect(i * 173 % 1024, i * 59 % 190, 2 + i % 2, 2 + i % 2);
      c.fillStyle = '#4a9be0'; c.beginPath(); c.arc(300, 92, 46, 0, 7); c.fill(); c.save(); c.clip(); c.fillStyle = '#5cb56b'; for (const [x, y, r] of [[284, 74, 20], [318, 108, 17], [276, 122, 13], [330, 66, 9]]) { c.beginPath(); c.ellipse(x, y, r, r * .7, .5, 0, 7); c.fill(); } c.restore();
      c.fillStyle = '#6f6d8c'; c.beginPath(); c.moveTo(0, 256); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, 226 - 16 * Math.sin(x / 1024 * Math.PI * 6) - 9 * Math.sin(x / 1024 * Math.PI * 14)); c.lineTo(1024, 256); c.fill();
      c.fillStyle = '#d6d5e4'; for (const [x, r] of [[560, 42], [640, 28], [500, 24]]) { c.beginPath(); c.arc(x, 240, r, Math.PI, 0); c.fill(); }
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(838, 218); c.quadraticCurveTo(836, 110, 860, 74); c.quadraticCurveTo(884, 110, 882, 218); c.fill(); c.fillStyle = '#ff7a4d'; c.beginPath(); c.moveTo(846, 106); c.quadraticCurveTo(852, 86, 860, 74); c.quadraticCurveTo(868, 86, 874, 106); c.fill(); for (const d of [-1, 1]) { c.beginPath(); c.moveTo(860 + d * 21, 172); c.lineTo(860 + d * 44, 234); c.lineTo(860 + d * 20, 216); c.fill(); }
      c.fillStyle = '#2b2a63'; c.beginPath(); c.arc(860, 138, 9, 0, 7); c.fill(); },
    pier(c) { const wheel = (x, y, r) => { c.strokeStyle = '#fff8e6'; c.lineWidth = 5; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.lineWidth = 2.5; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); c.stroke(); }
        c.strokeStyle = '#1b4f72'; c.lineWidth = 7; c.beginPath(); c.moveTo(x - r * .55, 256); c.lineTo(x, y); c.lineTo(x + r * .55, 256); c.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.fillStyle = ['#e2446e', '#ffd02b', '#1b4f72'][i % 3]; c.beginPath(); c.arc(x + r * Math.cos(a), y + r * Math.sin(a) + 6, 10, 0, 7); c.fill(); } };
      wheel(250, 128, 100); wheel(800, 150, 74);
      for (const [x, w, h] of [[430, 210, 130], [930, 150, 96], [40, 140, 86]]) { for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#fff8e6' : '#e2446e'; const a = x + w * i / 8, b = x + w * (i + 1) / 8; c.beginPath(); c.moveTo(x + w / 2, 256 - h); c.lineTo(b, 256 - h * .45); c.lineTo(b, 256); c.lineTo(a, 256); c.lineTo(a, 256 - h * .45); c.fill(); } c.strokeStyle = '#1b4f72'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + w / 2, 256 - h); c.lineTo(x + w / 2, 236 - h); c.stroke(); c.fillStyle = '#ffd02b'; c.beginPath(); c.moveTo(x + w / 2, 236 - h); c.lineTo(x + w / 2 + 22, 242 - h); c.lineTo(x + w / 2, 249 - h); c.fill(); } },
    reef(c, v) { c.fillStyle = 'rgba(255,255,255,.13)'; for (let i = 0; i < 6; i++) { const x = i * 171 + 40; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 46, 0); c.lineTo(x - 30, 256); c.lineTo(x - 130, 256); c.fill(); }
      const fish = (x, y, s, q) => { c.fillStyle = q; c.beginPath(); c.ellipse(x, y, 20 * s, 11 * s, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(x + 16 * s, y); c.lineTo(x + 34 * s, y - 12 * s); c.lineTo(x + 34 * s, y + 12 * s); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - 10 * s, y - 2 * s, 3.4 * s, 0, 7); c.fill(); c.fillStyle = '#12284f'; c.beginPath(); c.arc(x - 10.5 * s, y - 2 * s, 1.7 * s, 0, 7); c.fill(); };
      c.fillStyle = '#1b4a86'; c.beginPath(); c.ellipse(560, 82, 112, 42, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(650, 82); c.quadraticCurveTo(706, 70, 726, 32); c.quadraticCurveTo(736, 70, 724, 84); c.quadraticCurveTo(738, 98, 742, 122); c.quadraticCurveTo(700, 104, 650, 92); c.fill(); c.fillStyle = '#d9f0f2'; c.beginPath(); c.ellipse(540, 104, 84, 19, .06, 0, Math.PI); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(480, 80, 5, 0, 7); c.fill();
      [[120, 70, 1.1, '#ffb02e'], [180, 104, .8, '#ff6f61'], [300, 54, .9, '#ffd84d'], [860, 60, 1.2, '#ff6f61'], [930, 110, .8, '#ffd84d'], [330, 140, .7, '#ff8fb8']].forEach(f => fish(...f));
      for (let i = 0; i < 16; i++) { const x = i * 65 + 14, h = 44 + i * 37 % 52, q = ['#ff6f61', '#ffb02e', '#b05bc9', '#ff8fb8'][i % 4]; c.strokeStyle = c.fillStyle = q; c.lineCap = 'round'; if (i % 3) { c.lineWidth = 10; for (const d of [-20, 0, 20]) { c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x + d * .3, 256 - h * .5, x + d, 256 - h + Math.abs(d) * .7); c.stroke(); } } else { c.beginPath(); c.arc(x, 252, h * .52, Math.PI, 0); c.fill(); } } },
    volcano(c, v) { c.fillStyle = mix('#3f4a63', v.sky[1], .25); c.beginPath(); c.moveTo(250, 256); c.quadraticCurveTo(430, 180, 478, 62); c.lineTo(562, 62); c.quadraticCurveTo(610, 180, 800, 256); c.fill(); c.fillStyle = '#ff5a36'; c.beginPath(); c.moveTo(478, 62); c.lineTo(562, 62); c.lineTo(550, 92); c.lineTo(538, 78); c.lineTo(526, 132); c.lineTo(510, 84); c.lineTo(496, 108); c.fill();
      c.fillStyle = 'rgba(255,250,240,.85)'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(522 + i * 21, 46 - i * 5, 15 + i * 3.4, 0, 7); c.fill(); }
      for (let i = 0; i < 15; i++) { const x = i * 70 + 20, h = 74 + i * 41 % 66, l = i % 2 ? 9 : -9; c.strokeStyle = '#7a4a2b'; c.lineWidth = 8; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, 256); c.quadraticCurveTo(x, 256 - h * .5, x + l, 256 - h); c.stroke(); c.strokeStyle = i % 2 ? '#1c7a4a' : '#2a9656'; c.lineWidth = 9; for (const [dx, dy] of [[-34, 8], [-26, -14], [0, -24], [26, -14], [34, 8]]) { c.beginPath(); c.moveTo(x + l, 256 - h); c.quadraticCurveTo(x + l + dx * .6, 256 - h + dy - 10, x + l + dx, 256 - h + dy + 6); c.stroke(); } } },
    alps(c, v) { for (const [x, w, h, t] of [[-60, 420, 190, .45], [260, 380, 150, .3], [540, 460, 220, .4], [964, 420, 190, .45]]) { c.fillStyle = mix('#264a7a', v.sky[1], t); c.beginPath(); c.moveTo(x, 256); c.lineTo(x + w / 2, 256 - h); c.lineTo(x + w, 256); c.fill();
      c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x + w / 2, 256 - h); c.lineTo(x + w * .37, 256 - h * .74); c.lineTo(x + w * .44, 256 - h * .79); c.lineTo(x + w * .5, 256 - h * .68); c.lineTo(x + w * .57, 256 - h * .8); c.lineTo(x + w * .63, 256 - h * .74); c.fill(); }
      for (let i = 0; i < 30; i++) { c.fillStyle = i % 2 ? '#1f4a45' : '#2d5f55'; const x = i * 35, h = 38 + i * 17 % 26; c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 14, 256 - h); c.lineTo(x + 28, 256); c.fill(); } },
    village(c, v) { c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, 256); for (let x = 0; x <= 1024; x += 8) c.lineTo(x, 196 - 26 * Math.sin(x / 1024 * Math.PI * 4 + 1)); c.lineTo(1024, 256); c.fill();
      const tree = (x, h) => { c.fillStyle = '#7a4a2b'; c.fillRect(x - 5, 244, 10, 12); for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? '#1f6b4c' : '#185a40'; const y = 246 - i * h * .25, w = h * (.36 - i * .08); c.beginPath(); c.moveTo(x - w, y); c.lineTo(x, y - h * .46); c.lineTo(x + w, y); c.fill(); } };
      [[60, 120], [236, 90], [452, 140], [650, 96], [806, 128], [968, 100]].forEach(t => tree(...t));
      [[96, 104, 74, '#c43a31'], [300, 110, 92, '#e8a13a'], [500, 100, 70, '#2f6f9f'], [690, 84, 98, '#8d2f4c'], [850, 92, 72, '#d2603a']].forEach(([x, w, h, q], i) => { c.fillStyle = q; c.fillRect(x, 256 - h, w, h); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(x - 12, 258 - h); c.lineTo(x + w / 2, 256 - h - 46); c.lineTo(x + w + 12, 258 - h); c.fill(); c.fillStyle = mix(q, '#000000', .35); c.beginPath(); c.moveTo(x + 4, 258 - h); c.lineTo(x + w / 2, 256 - h - 32); c.lineTo(x + w - 4, 258 - h); c.fill();
        c.fillStyle = '#ffd97a'; for (let k = 0; k < 3; k++) for (let r = 0; r < Math.floor(h / 36); r++) c.fillRect(x + w * (.14 + k * .28), 266 - h + r * 32, w * .16, 19); });
      const L = ['#e2513a', '#ffd02b', '#3dbbff', '#5cb56b']; for (let s = 0; s < 4; s++) { const x0 = s * 256, x1 = x0 + 256; c.strokeStyle = '#264a7a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x0, 70); c.quadraticCurveTo(x0 + 128, 128, x1, 70); c.stroke(); for (let i = 0; i < 9; i++) { const t = (i + .5) / 9; c.fillStyle = L[i % 4]; c.beginPath(); c.arc(x0 + 256 * t, 70 + 116 * t * (1 - t) + 7, 6, 0, 7); c.fill(); } c.fillStyle = '#264a7a'; c.fillRect(x0 - 3, 64, 6, 192); } },
    rink(c) { c.fillStyle = '#3a1f66'; for (let i = 0; i < 16; i++) { c.beginPath(); c.moveTo(i * 64, 256); c.lineTo(i * 64, 92 + (i % 2) * 26); c.lineTo(i * 64 + 64, 92 + (i % 2) * 26); c.lineTo(i * 64 + 64, 256); c.fill(); }
      const R = ['#ffd02b', '#ff7ab8', '#3dc7d9', '#ff7a4d']; for (const X of [256, 768]) { c.globalAlpha = .26; for (let i = 0; i < 8; i++) { const a = Math.PI * (.08 + i * .12); c.fillStyle = R[i % 4]; c.beginPath(); c.moveTo(X, 70); c.lineTo(X + 420 * Math.cos(a), 70 + 420 * Math.sin(a)); c.lineTo(X + 420 * Math.cos(a + .13), 70 + 420 * Math.sin(a + .13)); c.fill(); } c.globalAlpha = 1;
        c.fillStyle = '#17183b'; c.fillRect(X - 2, 0, 4, 30); c.fillStyle = '#e9e6f7'; c.beginPath(); c.arc(X, 70, 46, 0, 7); c.fill(); c.save(); c.clip(); for (let y = 0; y < 8; y++) for (let x = 0; x < 9; x++) { c.fillStyle = ['#b9b2dd', '#ffffff', '#8f86c4', '#ffd9ec', '#cfeef2'][(x * 3 + y * 7 + (X > 500 ? 2 : 0)) % 5]; c.fillRect(X - 48 + x * 11, 23 + y * 12, 9.5, 10.5); } c.restore(); c.strokeStyle = '#17183b'; c.lineWidth = 4; c.beginPath(); c.arc(X, 70, 46, 0, 7); c.stroke(); }
      const star = (x, y, r, q) => { c.fillStyle = q; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? r * .45 : r; c.lineTo(x + k * Math.cos(a), y + k * Math.sin(a)); } c.fill(); }; [[60, 150, 26], [430, 176, 20], [520, 132, 28], [610, 182, 18], [948, 160, 26], [130, 206, 16], [890, 214, 15]].forEach(([x, y, r], i) => star(x, y, r, R[i % 4])); },
    parade(c, v) { [['#d9654a', 150], ['#f0dcb4', 118], ['#4f86a8', 164], ['#e9a94b', 132], ['#a9484f', 154], ['#f4ead2', 112], ['#5a9a78', 146], ['#c98352', 126]].forEach(([q, h], i) => { const x = i * 128, y = 256 - h, k = mix(q, '#17183b', .45); c.fillStyle = q; c.fillRect(x, y, 128, h); c.fillStyle = k; c.fillRect(x - 3, y - 9, 134, 12); c.fillRect(x + 126, y, 3, h);
        for (let r = 0; r < Math.floor((h - 44) / 44); r++) for (let w = 0; w < 3; w++) { c.fillStyle = k; c.fillRect(x + 16 + w * 36, y + 16 + r * 44, 22, 28); c.fillStyle = '#fdf3d3'; c.fillRect(x + 19 + w * 36, y + 19 + r * 44, 16, 10); }
        for (let s = 0; s < 8; s++) { c.fillStyle = s % 2 ? '#fff7ea' : i % 2 ? '#1e4d8c' : '#c8402a'; c.fillRect(x + 8 + s * 14, 214, 14, 16); c.beginPath(); c.arc(x + 15 + s * 14, 230, 7, 0, Math.PI); c.fill(); } });
      for (let s = 0; s < 4; s++) { const x0 = s * 256; c.strokeStyle = '#17183b'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, 52); c.quadraticCurveTo(x0 + 128, 118, x0 + 256, 52); c.stroke(); for (let i = 0; i < 10; i++) { const t = (i + .5) / 10, x = x0 + 256 * t, y = 52 + 132 * t * (1 - t); c.fillStyle = ['#c8402a', '#fff7ea', '#1e4d8c'][i % 3]; c.beginPath(); c.moveTo(x - 9, y); c.lineTo(x + 9, y); c.lineTo(x, y + 21); c.fill(); } } },
    camp(c, v) { c.fillStyle = '#fff3cf'; for (let i = 0; i < 46; i++) c.fillRect(i * 173 % 1024, i * 47 % 120, 2 + i % 2, 2 + i % 2); for (let k = 0; k < 2; k++) for (let i = 0; i < 20; i++) { const x = i * 52 + k * 25, h = (k ? 78 : 128) + i * 37 % 46; c.fillStyle = k ? '#173f43' : mix('#245a5a', v.sky[1], .3); for (let q = 0; q < 3; q++) { c.beginPath(); c.moveTo(x - h * (.27 - q * .06), 256 - q * h * .27); c.lineTo(x, 256 - h * (.5 + q * .25)); c.lineTo(x + h * (.27 - q * .06), 256 - q * h * .27); c.fill(); } }
      for (const [x, s, q] of [[170, 1, '#e8703a'], [430, .8, '#f0b93a'], [700, 1.05, '#3f9fb0'], [930, .82, '#d9534f']]) { c.fillStyle = q; c.beginPath(); c.moveTo(x - 74 * s, 256); c.lineTo(x, 256 - 88 * s); c.lineTo(x + 74 * s, 256); c.fill(); c.fillStyle = mix(q, '#17183b', .5); c.beginPath(); c.moveTo(x - 22 * s, 256); c.lineTo(x, 256 - 88 * s); c.lineTo(x + 22 * s, 256); c.fill(); c.fillStyle = '#ffe6a0'; c.beginPath(); c.moveTo(x - 9 * s, 256); c.lineTo(x, 256 - 44 * s); c.lineTo(x + 9 * s, 256); c.fill(); }
      for (const x of [300, 815]) { c.fillStyle = '#6b3d22'; c.fillRect(x - 32, 247, 64, 9); for (const [r, q] of [[27, '#f0523a'], [18, '#ffa22e'], [9, '#ffe27a']]) { c.fillStyle = q; c.beginPath(); c.moveTo(x - r, 246); c.quadraticCurveTo(x - r, 246 - r * 1.3, x, 246 - r * 2.7); c.quadraticCurveTo(x + r, 246 - r * 1.3, x + r, 246); c.fill(); } } },
  };
  function paintBack(v) {                  // twice the size it was first drawn at, wrapped at the edges, then lit
    const c = canvas(2048, 512), g = c.getContext('2d');
    for (const x of [-1024, 1024, 0]) { g.setTransform(2, 0, 0, 2, x * 2, 0); g.save(); SCENES[v.back](g, v); g.restore(); }
    return Scenery.rough(Scenery.light(c, v), 1.9);
  }

  // Scenery beside the track: flat cut-outs that always face you, all in one draw call.
  const SLOTS = 56, propData = new Float32Array(SLOTS * 2 * 6 * 5), rnd = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const SPOTS = Array.from({ length: SLOTS * 2 }, (_, i) => { const side = i % 2 ? 1 : -1; return { at: (Math.floor(i / 2) + rnd(i) * .7) * LAP / SLOTS, u: side * (4.3 + rnd(i + 300) * rnd(i + 600) * 8), kind: Math.floor(rnd(i + 900) * 4), size: .85 + rnd(i + 1200) * .35, flip: rnd(i + 1500) < .5 }; });
  function drawProps(tint) {
    const now = ((cam.at % LAP) + LAP) % LAP, seen = [];
    for (const q of SPOTS) { let d = q.at - now; if (d < -LAP / 2) d += LAP; if (d > LAP / 2) d -= LAP; if (d < -3 || d > 88) continue;
      const [x, y] = plan(q.u, q.at), dx = x - cam.x, dy = y - cam.y, ahead = dy * cam.c - dx * cam.s; if (ahead < -EYE * .5) continue; seen.push([ahead, dx * cam.c + dy * cam.s, q]); }
    seen.sort((a, b) => b[0] - a[0]); let n = 0;
    for (const [ahead, side, q] of seen) {
      const s = EYE / (EYE + ahead), h = tall[q.kind] * q.size * view.lane * s / .9, x = view.cx + side * view.lane * s, y = view.vanY + (view.hitY - view.vanY) * s + h * .08;
      if (x + h / 2 < 0 || x - h / 2 > view.W || h < 3) continue;
      const l = (x - h / 2) / view.W * 2 - 1, r = (x + h / 2) / view.W * 2 - 1, b = 1 - y / view.H * 2, t = 1 - (y - h) / view.H * 2, u0 = (q.kind + (q.flip ? .998 : .002)) / 4, u1 = (q.kind + (q.flip ? .002 : .998)) / 4, f = Math.min(1, Math.max(0, (ahead - 14) / 90));
      for (const [X, Y, U, Q] of [[l, b, u0, 1], [r, b, u1, 1], [l, t, u0, 0], [l, t, u0, 0], [r, b, u1, 1], [r, t, u1, 0]]) { propData[n++] = X; propData[n++] = Y; propData[n++] = U; propData[n++] = Q; propData[n++] = f; }
    }
    if (!n) return;
    gl.useProgram(propProg.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindBuffer(gl.ARRAY_BUFFER, propBuf); gl.bufferData(gl.ARRAY_BUFFER, propData.subarray(0, n), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 20, 8);
    gl.uniform3f(propProg.tint, 1 + (.6 - 1) * tint, 1 + (.55 - 1) * tint, 1 + (.86 - 1) * tint); gl.uniform3fv(propProg.haze, rgb(cur.sky[1]));
    gl.drawArrays(gl.TRIANGLES, 0, n / 5);
    gl.disable(gl.BLEND); gl.disableVertexAttribArray(1); gl.useProgram(prog); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  // Advertising boards along the track. They advertise whoever is playing.
  const LETTERS = ['800 Archivo, "Arial Black", sans-serif', 'italic 700 Georgia, "Times New Roman", serif', '500 Archivo, Arial, sans-serif', '700 "Courier New", Courier, monospace'];   // the local ads were clearly not all painted by one person
  function paintBoard(v, songWords) {
    const words = songWords.slice(0, 4).flatMap((t, i) => [t, v.ads[i]]);
    const c = canvas(4096, 64), g = c.getContext('2d'), cols = [v.crowd[2], '#ffffff', v.crowd[1], v.crowd[3]]; let x = 0;
    g.textBaseline = 'middle'; g.textAlign = 'center';
    for (let i = 0; i < 8; i++) { const w = 512, bgc = i % 2 ? ['#f6efdc', cols[2], '#f6efdc', cols[3]][i >> 1] : cols[i >> 1], face = i % 2 ? LETTERS[(v.name.length + (i >> 1)) % 4] : LETTERS[0], cut = face.search(/\d00 /) + 4, [r, gg, b] = rgb(bgc), dark = r * .3 + gg * .6 + b * .1 < .55;
      g.fillStyle = bgc; g.fillRect(x, 0, w, 64); g.fillStyle = dark ? '#ffffff' : '#17183b'; let fs = 44;
      do { g.font = face.slice(0, cut) + fs + 'px ' + face.slice(cut); fs -= 2; } while (g.measureText(words[i % words.length]).width > 460);
      g.fillText(words[i % words.length], x + w / 2, 35); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x + w - 3, 0, 3, 64); x += w; }
    return c;
  }
  function paintNumbers() { const c = canvas(1024, 256), g = c.getContext('2d'); g.fillStyle = '#fff'; g.font = '800 250px Archivo, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 4; i++) g.fillText(i + 1, 128 + i * 256, 140); return c; }

  let locs = {};
  if (gl) {
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); return s; };
    const pr = prog = gl.createProgram(); gl.bindAttribLocation(pr, 0, 'a'); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    const pp = gl.createProgram(); gl.bindAttribLocation(pp, 0, 'a'); gl.bindAttribLocation(pp, 1, 'b');
    gl.attachShader(pp, sh(gl.VERTEX_SHADER, 'attribute vec2 a;attribute vec3 b;varying vec3 v;void main(){v=b;gl_Position=vec4(a,0.,1.);}'));
    gl.attachShader(pp, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 v;uniform sampler2D s;uniform vec3 tint,haze;void main(){vec4 c=texture2D(s,v.xy);gl_FragColor=vec4(mix(c.rgb,haze*c.a,v.z)*tint,c.a);}'));
    gl.linkProgram(pp); gl.useProgram(pp); gl.uniform1i(gl.getUniformLocation(pp, 's'), 4); propProg = { p: pp, tint: gl.getUniformLocation(pp, 'tint'), haze: gl.getUniformLocation(pp, 'haze') }; propBuf = gl.createBuffer(); gl.useProgram(pr);
    quad = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    uni = n => locs[n] || (locs[n] = gl.getUniformLocation(pr, n));
    uni('back') && gl.uniform1i(uni('back'), 0); gl.uniform1i(uni('board'), 1); gl.uniform1i(uni('num'), 2); gl.uniform1i(uni('air'), 3);
  }
  let key = '';
  function visit(name, words) {
    if (!gl) { cur = VENUES[name]; return; }
    const k = name + words.join(); if (k === key) return; key = k; const v = cur = VENUES[name];
    for (const t of [texBack, texBoard, texNum, texSky, texProps]) if (t) gl.deleteTexture(t);
    texBack = texture(0, paintBack(v), true); texBoard = texture(1, paintBoard(v, words), true); texNum = texture(2, paintNumbers(), false);
    const pr = Scenery.props(v); tall = pr.tall; texSky = texture(3, Scenery.sky(v), true); texProps = texture(4, pr.sheet, false); gl.uniform1f(uni('day'), Scenery.dark(v) ? 0 : 1); gl.uniform1f(uni('amb'), { rink: 3, reef: 2, floodlights: 1, village: 1, camp: 1, city: 1 }[v.back] || 0); gl.uniform1f(uni('kind'), v.stand); gl.uniform1f(uni('sunx'), v.sun[0]); gl.uniform1f(uni('sunr'), v.sun[1]);
    const set = (n, h) => gl.uniform3fv(uni(n), rgb(h));
    set('cT', v.track); set('cL', v.line); set('cG1', v.grass[0]); set('cG2', v.grass[1]); set('cS1', v.sky[0]); set('cS2', v.sky[1]);
    v.crowd.forEach((h, i) => set('cp[' + i + ']', h));
  }
  function resize(W, H, dpr, layout, detail) {
    fine = detail !== false;
    Object.assign(view, layout, { W, H }); px = dpr; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    if (gl) { gl.viewport(0, 0, cv.width, cv.height); gl.uniform2f(uni('R'), cv.width, cv.height); gl.uniform1f(uni('px'), dpr);
      for (const [n, k] of [['cx', 'cx'], ['hy', 'hitY'], ['vy', 'vanY'], ['lw', 'lane']]) gl.uniform1f(uni(n), view[k]); gl.uniform1f(uni('big'), H < 520 ? .7 : 1); gl.uniform1f(uni('hq'), fine ? 1 : 0); }
  }
  function heading(a) {                    // which way the track points, `a` lane widths into the run
    const laps = Math.floor(a / LAP), p = a - laps * LAP, bend = Math.PI * RADIUS, h = 2 * HALF;
    return laps * 2 * Math.PI + (p < h ? 0 : p < h + bend ? (p - h) / RADIUS : p < 2 * h + bend ? Math.PI : Math.PI + (p - 2 * h - bend) / RADIUS);
  }
  function plan(u, a) {                    // lane position and distance -> point on the plan
    const p = ((a % LAP) + LAP) % LAP, bend = Math.PI * RADIUS, h = 2 * HALF, r = RADIUS + u;
    if (p < h) return [r, p - HALF];
    if (p < h + bend) { const t = (p - h) / RADIUS; return [r * Math.cos(t), HALF + r * Math.sin(t)]; }
    if (p < 2 * h + bend) return [-r, HALF - (p - h - bend)];
    const t = Math.PI + (p - 2 * h - bend) / RADIUS; return [r * Math.cos(t), -HALF + r * Math.sin(t)];
  }
  const cam = { x: 0, y: 0, c: 1, s: 0, at: 0 };
  function place(u, d) {                   // u: lanes from the middle, d: distance ahead (0 is the finish line) -> [x, y, size]
    const [x, y] = plan(u, cam.at + d * DEPTH * EYE), dx = x - cam.x, dy = y - cam.y, side = dx * cam.c + dy * cam.s, ahead = Math.max(-EYE * .8, dy * cam.c - dx * cam.s), s = EYE / (EYE + ahead);
    return [view.cx + side * view.lane * s, view.vanY + (view.hitY - view.vanY) * s, s];
  }
  function draw({ beat, bar, look, mood, progress, dt, wave, heat }) {
    warm += ((heat || 0) - warm) * Math.min(1, dt * 4);
    crowd += (mood - crowd) * Math.min(1, dt * 3);
    const perBeat = DEPTH * EYE / look; cam.at = beat * perBeat + 4;
    let h = 0; for (let i = -4; i <= 4; i++) h += heading(cam.at + i) / 9;          // lean into the turn a stride early
    [cam.x, cam.y] = plan(0, cam.at); cam.c = Math.cos(h); cam.s = Math.sin(h);
    if (!gl) return;
    const u = (n, v) => gl.uniform1f(uni(n), v), d = cur.dusk;
    gl.uniform2f(uni('cam'), cam.x, cam.y); gl.uniform2f(uni('dir'), cam.c, cam.s); u('pos', ((cam.at % LAP) + LAP) % LAP); u('lpb', perBeat); u('bar', bar || 4);
    u('beat', beat % 1024); u('bg', -h * EYE * view.lane); u('lift', crowd); u('dusk', d[0] + (d[1] - d[0]) * progress); u('sun', progress); u('wave', wave == null ? -9 : wave); u('heat', warm);
    gl.drawArrays(gl.TRIANGLES, 0, 3); if (fine) drawProps(d[0] + (d[1] - d[0]) * progress);
  }
  return { visit, resize, draw, place, view, DEPTH, ok: !!gl, get venue() { return cur; } };
})();
