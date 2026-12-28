// The district from above. 45 slabs of 80x25 windows; window k of the district is byte k of GOPNIK.EXE.
// Zero bytes are dark flats, code is dim lamplight, and the Russian text of the game is where people are up.
export const CITY_FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; out vec4 o;
uniform vec2 uRes, uJit, uShift, uLens; uniform vec4 uRnd; uniform float uW, uT, uTan, uSky, uFog, uPower, uSignOn, uCount, uRain; uniform vec3 uRo; uniform mat3 uCam; uniform sampler2D uExe, uBill, uFont; uniform vec4 uSignR, uHeroR; uniform vec4 uHero; uniform vec3 uSignC;
const float SX=172., SZ=104., HW=63., HD=6.5, HT=74.; const int NC=7, NR=7; const float CW=1.575, CH=2.8, B0=4.;
const vec3 PAL[16]=vec3[16](vec3(0),vec3(0,0,.402),vec3(0,.402,0),vec3(0,.402,.402),vec3(.402,0,0),vec3(.402,0,.402),vec3(.402,.0908,0),vec3(.402),vec3(.0908),vec3(.0908,.0908,1),vec3(.0908,1,.0908),vec3(.0908,1,1),vec3(1,.0908,.0908),vec3(1,.0908,1),vec3(1,1,.0908),vec3(1));
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float h11(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.3,9.1); a*=.5; } return s; }
vec3 sky(vec3 rd){ float h=max(rd.y,0.); vec2 q=rd.xz/(h+.16); float c=fbm(q*1.1+vec2(uT*.01,0.)); float g=pow(1.-h,6.); return mix(vec3(.0034,.0050,.0125),vec3(.030,.0185,.0125),g)*(.30+1.45*c)*uSky; }
vec3 fogc(vec3 rd){ return mix(vec3(.0070,.0072,.0105),vec3(.0290,.0182,.0126),exp(-abs(rd.y)*5.))*uSky; }
int slabId(vec2 c){ if(c.x<0.||c.y<0.||c.x>=float(NC)||c.y>=float(NR)) return -1; return int(c.y)*NC+int(mod(c.x+floor(float(NC)*.5)+0.,float(NC))); }
vec3 windowAt(int id, vec2 cell, vec2 l){ int row=int(cell.y), k=id*2000+row*80+int(cell.x); if(k>=88656) return vec3(-1.); int by=int(texelFetch(uExe,ivec2(k%80,k/80),0).r*255.+.5); if(by==0) return vec3(0.); float fk=float(k); float on=step(fk,uCount)*step(h11(fk*.37+2.),id==6?1.:uPower);
  bool txt=(by>=128&&by<176)||(by>=224&&by<240); float r=h11(fk*.71); vec3 c; float b; if(txt){ c=r<.55?PAL[14]:(r<.8?PAL[7]*2.:PAL[6]*2.2); b=1.25; } else if(by==32){ return vec3(0); } else { c=r<.72?PAL[6]*1.5:(r<.86?PAL[7]:(r<.95?PAL[3]:PAL[4])); b=step(.42,h11(fk*1.31))*(.18+.55*float(by&15)/15.); }
  float w=step(.16,l.x)*step(l.x,.84)*step(.17,l.y)*step(l.y,.82); return c*b*w*on; }
// nearest slab along the ray; walks the block grid
float trace(vec3 ro, vec3 rd, float tm, out int id, out int face, out vec3 hp){ id=-1; face=0; vec2 g=vec2(SX,SZ); vec2 org=vec2(-SX*.5*float(NC),0.); vec2 p=vec2(ro.x-org.x,-ro.z+SZ*.5)/g; vec2 d=vec2(rd.x,-rd.z)/g; vec2 c=floor(p), s=sign(d); vec2 inv=1./max(abs(d),1e-6); vec2 sd=(s*(c-p)+.5*s+.5)*inv; float best=tm;
  if(p.y<0.&&d.y>0.){ float t0=-p.y/d.y; vec2 q=p+d*t0; c=vec2(floor(q.x),0.); sd=vec2(((s.x>0.?c.x+1.:c.x)-p.x)/(abs(d.x)<1e-6?1e-6*s.x:d.x),(1.-p.y)/d.y); }
  for(int i=0;i<20;i++){ int n=slabId(c); if(n>=0){ float hgt=n>=44?B0+9.*CH:HT; vec3 ctr=vec3(org.x+(c.x+.5)*SX,hgt*.5,-c.y*SZ-HD); vec3 hs=vec3(HW,hgt*.5,HD); vec3 m=1./rd, q=m*(ro-ctr), k=abs(m)*hs; vec3 t1=-q-k, t2=-q+k; float tn=max(max(t1.x,t1.y),t1.z), tf=min(min(t2.x,t2.y),t2.z); if(tn<tf&&tf>0.&&tn>0.&&tn<best&&n*2000<88656){ best=tn; id=n; face=t1.x>=t1.y&&t1.x>=t1.z?1:(t1.y>=t1.z?2:0); hp=ro+rd*tn; hp.x-=ctr.x; return best; } }
    if(sd.x<sd.y){ sd.x+=inv.x; c.x+=s.x; } else { sd.y+=inv.y; c.y+=s.y; } if(c.y>=float(NR)&&s.y>0.) break; }
  return best; }
vec3 pools(vec3 p){ vec2 q=vec2(p.x/43.,(p.z-26.)/SZ); vec2 c=floor(q+.5); vec3 L=vec3(c.x*43.,8.,c.y*SZ+26.)-p; float d2=dot(L,L); return vec3(1.,.56,.20)*230.*max(L.y,0.)*inversesqrt(d2)/(d2+3.)*step(h21(c+3.),uPower); }
vec3 slabCol(int id, int face, vec3 p, vec3 rd, float t){ float n=fbm(p.xy*.2+float(id)*7.); vec3 A=vec3(.15,.155,.17)*(.6+.8*n); vec3 amb=vec3(.016,.021,.036)*uSky; if(face==2){ float r=fbm(p.xz*.25); return vec3(.07)*(.5+r)*amb*2.2; } vec3 lamp=vec3(1.,.56,.20)*.30*exp(-p.y*.11)*uPower; if(face==1) return A*(amb*1.3+lamp*.7);
  float top=(id>=44?B0+9.*CH:HT); float gy=(top-1.2-p.y)/CH; vec2 f=vec2((p.x+HW)/CW,gy), c=floor(f), l=fract(f); vec3 col=A*(amb+lamp); float seam=min(min(l.x,1.-l.x)*CW,min(l.y,1.-l.y)*CH); col*=mix(.55,1.,smoothstep(0.,.10,seam)); if(p.y>B0&&c.y>=0.&&c.y<25.){ vec3 w=windowAt(id,c,l); if(w.x>0.||w.y>0.||w.z>0.) col=w; } return col; }
void main(){
  vec2 px=(gl_FragCoord.xy+uJit-.5*uRes)/(.5*uRes.y); vec2 fr=fract(vec2(h21(gl_FragCoord.xy+17.),h21(gl_FragCoord.yx+91.))+uRnd.xy); float ra=sqrt(fr.x)*uLens.x, an=6.28318*fr.y; vec2 le=vec2(cos(an),sin(an))*ra; vec3 dc=vec3((px+uShift)*uTan,-1.); vec3 ro=uRo+uCam*vec3(le,0.), rd=normalize(uCam*(dc*uLens.y-vec3(le,0.)));
  vec3 c=sky(rd); float t=4000.; int id, face; vec3 hp; float ts=trace(ro,rd,4000.,id,face,hp); float tg=rd.y<-1e-4?-ro.y/rd.y:1e9; bool hit=false;
  if(tg<ts){ t=tg; hit=true; vec3 p=ro+rd*tg; float n=fbm(p.xz*.03), m=vn(p.xz*.6); vec3 A=vec3(.05)*(.7+.6*m); c=A*(vec3(.016,.021,.036)*uSky+pools(p)); vec2 g=fract(vec2(h21(gl_FragCoord.yx+3.3),h21(gl_FragCoord.xy+41.7))+uRnd.zw)-.5; float pud=smoothstep(.46,.56,n); vec3 nn=normalize(vec3(g.x*mix(.16,.02,pud),1.,g.y*mix(.16,.02,pud))); vec3 r=reflect(rd,nn); r.y=abs(r.y)+.001; int i2,f2; vec3 h2; float t2=trace(p+vec3(0,.02,0),normalize(r),500.,i2,f2,h2); vec3 rc=t2<500.&&i2>=0?slabCol(i2,f2,h2,r,t2):sky(r); float F=.03+.97*pow(1.-max(dot(-rd,nn),0.),5.); c+=rc*F*mix(.7,1.,pud)*1.3; }
  else if(id>=0){ t=ts; hit=true; c=slabCol(id,face,hp,rd,ts); }
  // rooftop sign of the front block, and the one who climbed there
  float zs=-1.2; float s=(zs-ro.z)/rd.z; if(s>0.&&s<t){ vec3 p=ro+rd*s; vec2 w=vec2(p.x/uSignR.z/.5+.5,1.-(p.y-HT-2.2)/(uSignR.w*.5)); if(w.x>=0.&&w.x<1.&&w.y>=0.&&w.y<1.){ vec2 q=w*uSignR.zw; ivec2 k=ivec2(uSignR.xy+floor(q)); float a=texelFetch(uBill,k,0).a; vec2 fq=fract(q)-.5; float bulb=smoothstep(.52,.12,length(fq)); if(a>.5&&bulb>.02){ c=mix(c,uSignC*(uSignOn*bulb*7.+.02),min(1.,bulb*3.)); t=s; hit=true; } }
    float post=step(abs(fract(p.x/9.)-.5),.018)*step(HT,p.y)*step(p.y,HT+9.)*step(abs(p.x),54.); float rail=step(abs(p.y-HT-2.),.12)*step(abs(p.x),54.5)+step(abs(p.y-HT-10.4),.10)*step(abs(p.x),54.5); if((post+rail)>.5&&t>s){ c=vec3(.012,.012,.015)*uSky+uSignC*uSignOn*.025; t=s; hit=true; } }
  float zh=uHero.z; s=(zh-ro.z)/rd.z; if(s>0.&&s<t){ vec3 p=ro+rd*s; vec2 w=vec2((p.x-uHero.x)/(uHeroR.z*uHero.w)+.5,1.-(p.y-uHero.y)/(uHeroR.w*uHero.w)); if(w.x>=0.&&w.x<1.&&w.y>=0.&&w.y<1.){ vec4 k=texelFetch(uBill,ivec2(uHeroR.xy+floor(w*uHeroR.zw)),0); if(k.a>.5){ c=pow(k.rgb,vec3(2.2))*1.7; t=s; hit=true; } } }
  float f=exp(-t*uFog-max(0.,t-620.)*.0030); if(hit) c=mix(fogc(rd),c,f); else c=c;
  // rain, thin and far
  if(uRain>0.) for(int k=0;k<4;k++){ float D=22.*pow(1.9,float(k)); if(D>t) break; vec3 p=ro+rd*D; float pxs=D/(uRes.y*.5/uTan), we=max(.005,pxs*.8), cw=.22*(1.+D*.05), x=p.x+p.y*.06+float(k)*3.1, ci=floor(x/cw), r=h11(ci+float(k)*57.3), cx=(ci+.2+.6*h11(ci*1.7))*cw, per=2.6+2.*r, y=(p.y+uT*(8.6+1.6*r))/per+r*13., yi=fract(y), L=.22; c+=vec3(.020,.022,.030)*smoothstep(we,we*.2,abs(x-cx))*.005/we*smoothstep(L,0.,yi)*step(yi,L)*step(h11(floor(y)*3.7+ci),.5)*(1.+D*.2)*uRain*14.; }
  c=min(max(c,vec3(0)),vec3(60.)); if(!(c.r+c.g+c.b<1e6)) c=vec3(0); o=vec4(c*uW,uW); }`;
