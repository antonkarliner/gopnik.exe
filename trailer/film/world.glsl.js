// The night yard. The tower block is literally a text screen: every window is one
// character cell {char, fg, bg} of an 80-column buffer, drawn with the game's VGA font.
export const WORLD_FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
uniform vec2 uRes, uJit, uShift, uLens;
uniform vec4 uRnd;
uniform float uW, uT, uTan, uRows, uRain, uFlash, uWall, uFog, uWind, uSky, uPud, uRip, uSpill, uFrameGain, WD;
uniform vec3 uRo; uniform mat3 uCam;
uniform sampler2D uCells, uGlow, uFont, uBill;
uniform int uNB, uNL;
uniform vec4 uBp[24], uBr[24], uBs[24];
uniform vec4 uLp[6]; uniform vec3 uLc[6];

const float CW=1.575, CH=2.8, BX=63., BY0=4.2;
const vec3 PAL[16]=vec3[16](vec3(0),vec3(0,0,.402),vec3(0,.402,0),vec3(0,.402,.402),vec3(.402,0,0),vec3(.402,0,.402),vec3(.402,.0908,0),vec3(.402),
  vec3(.0908),vec3(.0908,.0908,1),vec3(.0908,1,.0908),vec3(.0908,1,1),vec3(1,.0908,.0908),vec3(1,.0908,1),vec3(1,1,.0908),vec3(1));

float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.xx+q.yz)*q.zy); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s; }
float fbm2(vec2 p){ return .65*vn(p)+.35*vn(p*2.1+5.7); }

float glyph(int ch, ivec2 g){ return texelFetch(uFont, ivec2((ch&15)*8+g.x,(ch>>4)*16+g.y),0).r; }

// Direct light from the yard lamps on a surface.
vec3 lamps(vec3 p, vec3 n){ vec3 c=vec3(0); for(int i=0;i<uNL;i++){ vec3 L=uLp[i].xyz-p; float d2=dot(L,L); L*=inversesqrt(d2);
    float cone=smoothstep(-.35,.75,L.y); c+=uLc[i]*max(dot(n,L),0.)*cone/(d2+1.5); } return c; }

vec3 facade(vec3 p, vec3 rd, float t){
  float top=BY0+uRows*CH;
  vec2 f=vec2((p.x+BX)/CW,(top-p.y)/CH), c=floor(f), l=fract(f);
  bool grid = p.y>BY0 && p.y<top;
  float foot=t/(uRes.y*.5/uTan);                       // metres per output pixel
  // weathered concrete
  float n=fbm(p.xy*.33+3.), st=fbm2(p.xy*vec2(1.9,.16)+9.);
  float alb=.17+.12*(n-.5)+.05*(h21(c+.5)-.5);
  alb*=mix(1.,.55,smoothstep(.42,.80,st));
  vec2 e=min(l,1.-l)*vec2(CW,CH); float seam=smoothstep(.0,.05+foot,min(e.x,e.y)-.012);
  if(grid) alb*=mix(.42,1.,seam);
  float sec=abs(fract((c.x+.0)/20.)*20.-0.); if(grid && sec<.5) alb*=mix(.35,1.,smoothstep(.02,.10+foot,l.x*CW));
  vec3 A=alb*vec3(.93,.97,1.05);
  vec3 N=vec3(0,0,1);
  vec3 lit=lamps(p,N)+uSky*vec3(.016,.021,.036)*(.6+.4*smoothstep(0.,70.,p.y))+uFlash*vec3(.55,.65,.95);
  vec3 spill=vec3(0);
  spill=textureLod(uGlow,vec2(f.x/80.,f.y/uRows),0.).rgb*uSpill;
  vec3 col=A*(lit*uWall+spill);
  if(grid){
    vec2 lo=vec2(.135,.150), hi=vec2(.865,.845);
    vec4 cell=texelFetch(uCells,ivec2(c),0); int ch=int(cell.r*255.+.5), at=int(cell.g*255.+.5); float br=cell.b*cell.b*4.; float sd=cell.a;
    int fg=at&15, bg=at>>4;
    if(all(greaterThan(l,lo))&&all(lessThan(l,hi))){
      vec3 q=p+rd*(WD/max(abs(rd.z),.05)); vec2 g=vec2((q.x+BX)/CW,(top-q.y)/CH)-c;
      vec2 w=(g-lo)/(hi-lo);                           // 0..1 inside the pane
      vec3 fcol=PAL[fg], bcol=PAL[bg]; vec3 em=vec3(0);
      if(all(greaterThan(w,vec2(0)))&&all(lessThan(w,vec2(1)))){
        ivec2 gp=ivec2(w*vec2(8.,16.)); float on=(ch==0||ch==32)?0.:glyph(ch,gp);
        if(bg>0){                                       // a lived-in window: warm fill, sash, silhouette
          float cur=.72+.28*smoothstep(.2,.9,w.y)+.22*(vn(vec2(w.x*9.+sd*40.,sd*9.))-.5);
          float sash=smoothstep(.0,.03,abs(w.x-.5)-.018); float cross=smoothstep(.0,.02,abs(w.y-.27)-.010);
          em=bcol*br*cur*mix(.25,1.,min(sash,cross)); em=mix(em,fcol*br,on);
          em*=.75+.25*smoothstep(1.,.2,abs(w.x-.5)*2.);
        } else {
          vec2 px=fract(w*vec2(8.,16.))-.5; float dot_=smoothstep(.62,.30,max(abs(px.x),abs(px.y)));
          em=fcol*br*(on*mix(1.,dot_*1.25,smoothstep(.055,.02,foot))+.030*step(33.,float(ch)));
        }
        // glass picks up the sky
        em+=vec3(.0035,.0045,.0075)*uSky*(1.-w.y*.6)+uFlash*vec3(.10,.12,.18);
        col=em*uFrameGain;
      } else {                                          // reveal of the opening, lit from inside
        vec3 inside=(bg>0?bcol*.55:fcol*.10*step(33.,float(ch)))*br;
        col=A*(lit*uWall*.35+spill)+inside*.10;
      }
      vec2 b=min(l-lo,hi-l)*vec2(CW,CH); float fr=smoothstep(.075+foot,.045,min(b.x,b.y));
      col=mix(col,vec3(.30,.31,.32)*(lit*uWall*.8+spill*1.2)+(bg>0?bcol*br*.05:vec3(0)),fr*.85);
      // sill
    }
    float sill=smoothstep(.03+foot,.0,abs(l.y-.862)*CH-.035)*step(.10,l.x)*step(l.x,.90);
    col=mix(col,vec3(.34)*(lit*uWall*1.1+spill*1.4),sill*.8);
  } else if(p.y<=BY0){                                  // plinth with entrances
    float ex=mod(p.x+BX,31.5)-15.75; vec2 q=vec2(ex,p.y);
    float door=step(abs(q.x),1.15)*step(q.y,2.45);
    float can=step(abs(q.x),2.3)*step(abs(q.y-2.95),.12);
    vec3 bulb=vec3(1.,.55,.18)*(.55/(.12+dot(q-vec2(0,2.68),q-vec2(0,2.68))));
    col=A*.8*(lit*uWall+bulb*.55); if(door>.5) col=vec3(.030,.022,.018)*(lit*uWall+bulb)*(.6+.4*step(.03,abs(q.x))); if(can>.5) col=vec3(.10)*(lit*uWall)+bulb*.03;
    col+=vec3(1.,.62,.25)*3.*smoothstep(.13,.05,length(q-vec2(0,2.68)));
  } else {
    float cap=step(top+.0,p.y); col=mix(col,col*.7,cap);
  }
  return col;
}

vec3 sky(vec3 rd){ float h=max(rd.y,0.); vec2 q=rd.xz/(h+.16); float c=fbm(q*1.15+vec2(uT*.012,0.)); float g=pow(1.-h,5.);
  vec3 z=vec3(.0036,.0052,.0120), hz=vec3(.036,.021,.012);
  vec3 s=mix(z,hz,g)*(.35+1.35*c)*uSky; return s+uFlash*vec3(.55,.62,.95)*(.15+1.5*c*c); }

// Slabs of the same district further away.
bool slab(vec3 ro, vec3 rd, inout float t, inout vec3 col){
  bool hit=false; for(int i=0;i<7;i++){ float k=float(i); float z=-70.-k*46.-h11(k+3.)*22.; float s=(z-ro.z)/rd.z; if(s<.0||s>t) continue; vec3 p=ro+rd*s;
    float xc=(h11(k*7.+1.)-.5)*520.+(mod(k,2.)<.5?-120.:120.), hw=36.+30.*h11(k+11.), H=26.+9.*floor(h11(k+5.)*4.)*1.4;
    if(abs(p.x-xc)<hw&&p.y<H&&p.y>0.){ vec2 f=vec2((p.x-xc)/2.4,p.y/2.8), c=floor(f), l=fract(f); float r=h21(c+k*31.); float lit=step(.80,r)*step(.25,l.x)*step(l.x,.75)*step(.3,l.y)*step(l.y,.8);
      float r2=h21(c+k*13.+5.); vec3 w=r2<.6?PAL[6]*1.7:(r2<.82?PAL[14]:(r2<.93?PAL[7]:PAL[3])); vec3 cc=vec3(.0045,.0052,.0075)*uSky+w*lit*.55+uFlash*vec3(.05,.06,.09);
      t=s; col=cc; hit=true; } } return hit; }

bool bills(vec3 ro, vec3 rd, inout float t, inout vec3 col, inout float em){
  bool hit=false; for(int i=0;i<uNB;i++){ float s=(uBp[i].z-ro.z)/rd.z; if(s<.05||s>t) continue; vec2 q=(ro+rd*s).xy-uBp[i].xy; vec2 w=vec2(q.x/uBs[i].x+.5,1.-q.y/uBs[i].y);
    if(w.x<0.||w.y<0.||w.x>=1.||w.y>=1.) continue; vec4 k=texelFetch(uBill,ivec2(uBr[i].xy+floor(w*uBr[i].zw)),0); if(k.a<.5) continue;
    vec3 lin=pow(k.rgb,vec3(2.2)); vec3 p=ro+rd*s; t=s; em=uBs[i].z; col=lin*uBs[i].z+lin*uBs[i].w*(lamps(p,normalize(vec3(0,.35,1)))*uWall+uSky*vec3(.016,.021,.036)); hit=true; } return hit; }

vec3 fogged(vec3 c, vec3 rd, float t){ float k=exp(-t*uFog); vec3 f=vec3(.0115,.0095,.0105)*uSky*(1.+1.5*exp(-max(rd.y,0.)*7.))+uFlash*vec3(.10,.12,.18); return mix(f,c,k); }

// in-scatter of a point light along the ray (closed form)
vec3 halo(vec3 ro, vec3 rd, float T){ vec3 c=vec3(0); for(int i=0;i<uNL;i++){ vec3 L=uLp[i].xyz-ro; float s0=dot(L,rd); float h=sqrt(max(dot(L,L)-s0*s0,.0004)); float a=(atan((T-s0)/h)-atan(-s0/h))/h; c+=uLc[i]*a*uLp[i].w/(1.+h*h*.012); } return c; }

vec3 noGround(vec3 ro, vec3 rd, out float t){
  t=900.; vec3 c=sky(rd); bool hit=false; float em=0.; float top=BY0+uRows*CH+1.1;
  if(rd.z<-.0005){ if(slab(ro,rd,t,c)) hit=true;
    float s=-ro.z/rd.z; if(ro.z>0.&&s<t){ vec3 p=ro+rd*s; if(abs(p.x)<BX&&p.y<top&&p.y>0.){ t=s; c=facade(p,rd,s); hit=true; } }
    if(bills(ro,rd,t,c,em)) hit=true; }
  if(hit) c=fogged(c,rd,t); return c; }

vec2 ripple(vec2 p){ vec2 s=vec2(0); for(int k=0;k<3;k++){ float sc=k==0?1.1:(k==1?1.9:3.1); vec2 q=p*sc+float(k)*7.7; vec2 c=floor(q); float h=h21(c+float(k)*31.); float a=uT*(1.1+.7*h)+h*9.; float T=fract(a), ep=floor(a);
    vec2 of=(h22(c+ep*3.1)-.5)*.5; vec2 f=fract(q)-.5-of; float d=length(f)+1e-4; float R=T*.42; float w=sin((d-R)*80.)*exp(-abs(d-R)*26.)*(1.-T)*(1.-T); s+=f/d*w; } return s; }

vec3 rain(vec3 ro, vec3 rd, float T){ if(uRain<=0.) return vec3(0); vec3 acc=vec3(0);
  for(int k=0;k<7;k++){ float D=3.*pow(1.72,float(k)); if(D>T) break; vec3 p=ro+rd*D; float px=D/(uRes.y*.5/uTan);
    float w=.0045, we=max(w,px*.75); float cw=.16*(1.+D*.05); float x=p.x+uWind*p.y+float(k)*3.17; float ci=floor(x/cw); float r=h11(ci+float(k)*57.3);
    float cx=(ci+.2+.6*h11(ci*1.7+float(k)))*cw; float per=2.6+2.*r; float y=(p.y+uT*(8.6+1.6*r))/per+r*13.; float yi=fract(y); float L=.20+.14*r; float s=smoothstep(L,0.,yi)*step(yi,L);
    float ex=step(h11(floor(y)*3.7+ci*1.3+float(k)),.55); float ln=smoothstep(we,we*.2,abs(x-cx))*w/we;
    vec3 li=vec3(.010,.012,.018)*uSky; for(int i=0;i<uNL;i++){ vec3 q=uLp[i].xyz-p; li+=uLc[i]/(dot(q,q)+14.)*.16; } li+=uFlash*.6;
    acc+=li*ln*s*ex*(1.+D*.18); } return acc*uRain*14.; }

void main(){
  vec2 px=(gl_FragCoord.xy+uJit-.5*uRes)/(.5*uRes.y);
  vec3 dc=vec3((px+uShift)*uTan,-1.);
  vec2 fr=fract(vec2(h21(gl_FragCoord.xy+17.),h21(gl_FragCoord.yx+91.))+uRnd.xy);
  float ra=sqrt(fr.x)*uLens.x, an=6.28318*fr.y; vec2 le=vec2(cos(an),sin(an))*ra;
  vec3 fp=dc*uLens.y; vec3 ro=uRo+uCam*vec3(le,0.); vec3 rd=normalize(uCam*(fp-vec3(le,0.)));
  vec2 g=fract(vec2(h21(gl_FragCoord.yx+3.3),h21(gl_FragCoord.xy+41.7))+uRnd.zw);
  float t; vec3 c;
  float tg=rd.y<-.0002?-ro.y/rd.y:1e9; vec3 hd; float th; hd=noGround(ro,rd,th);
  if(tg<th&&tg<900.){ vec3 p=ro+rd*tg; t=tg; float foot=tg/(uRes.y*.5/uTan);
    float pn=fbm(p.xz*vec2(.055,.085)+vec2(3.1,1.7)), fine=vn(p.xz*7.)*.6+vn(p.xz*19.)*.4; fine=mix(fine,.5,smoothstep(.03,.3,foot));
    float pud=smoothstep(uPud,uPud+.030,pn+.05*(vn(p.xz*.9)-.5)); float alb=.030+.035*fine; alb*=mix(1.,.45,smoothstep(uPud-.12,uPud,pn));
    vec3 A=alb*vec3(1.,.98,.95); vec3 dif=A*(lamps(p,vec3(0,1,0))*uWall+uSky*vec3(.016,.021,.036)+uFlash*vec3(.4,.5,.7));
    float rough=mix(.085+.09*fine,.0025,pud); vec2 gr=vec2(sqrt(-2.*log(max(g.x,1e-4)))*cos(6.28318*g.y),sqrt(-2.*log(max(g.x,1e-4)))*sin(6.28318*g.y))*rough;
    vec2 rp=pud>.5?ripple(p.xz)*uRip+vec2(vn(p.xz*2.3+uT*.8)-.5,vn(p.xz*2.1-uT*.7)-.5)*.012*uRip:vec2(0);
    vec3 n=normalize(vec3(gr.x+rp.x,1.,gr.y+rp.y)); vec3 r=reflect(rd,n); r.y=abs(r.y)+1e-3; float F=.02+.98*pow(clamp(1.-max(dot(-rd,n),0.),0.,1.),5.);
    float ks=mix(.72,1.12,pud); float t2; vec3 rc=noGround(p+vec3(0,.01,0),normalize(r),t2); rc+=halo(p,normalize(r),min(t2,220.))*.8;
    c=dif*(1.-pud*.85)+rc*F*ks; c=fogged(c,rd,tg);
  } else { c=hd; t=th; }
  c+=halo(ro,rd,min(t,260.)); c+=rain(ro,rd,t);
  c=min(max(c,vec3(0)),vec3(60.)); if(!(c.r+c.g+c.b<1e6)) c=vec3(0);
  o=vec4(c*uW,uW);
}`;
