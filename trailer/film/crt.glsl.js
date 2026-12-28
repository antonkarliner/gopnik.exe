// Macro lens on a 2003 CRT: electron-beam spots, dot-trio shadow mask, curved glass, dust, raster faults.
export const CRT_FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
out vec4 o;
uniform vec2 uRes, uJit, uLens, uSrc;            // uSrc = source raster size in pixels
uniform vec4 uRnd;
uniform float uW, uT, uTan, uMask, uGain, uAmb, uDust, uRefl, uGauss, uGaussT, uBreath, uTear, uCurve, uRoll, uDim;
uniform vec3 uRo; uniform mat3 uCam; uniform vec3 uTint;
uniform sampler2D uScr;

float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 texel(ivec2 p){ if(p.x<0||p.y<0||p.x>=int(uSrc.x)||p.y>=int(uSrc.y)) return vec3(0); return pow(texelFetch(uScr,p,0).rgb,vec3(2.2)); }

// picture as painted by the beam; s in source pixels, foot = source pixels per output pixel
vec3 beam(vec2 s, float foot, vec2 cr, vec2 cb){
  float k=uSrc.x/720.; float sx=max(mix(.50,.36,smoothstep(.12,.36,foot))*max(1.,k*.55),foot*.40), gx=.5/(sx*sx);
  vec3 lx=vec3(s.x+cr.x,s.x,s.x+cb.x)-.5, ly=vec3(s.y+cr.y,s.y,s.y+cb.y)-.5;
  vec3 ix=floor(lx), iy=floor(ly); vec3 acc=vec3(0); float wide=max(.0,foot-.35);
  bool split=dot(abs(cr)+abs(cb),vec2(1))>.001;
  for(int j=-1;j<=2;j++){ vec3 row=vec3(0), wx=vec3(0);
    for(int i=-1;i<=2;i++){ vec3 dx=lx-ix-float(i), w=exp(-dx*dx*gx); wx+=w;
      if(split){ row+=w*vec3(texel(ivec2(int(ix.r)+i,int(iy.r)+j)).r,texel(ivec2(int(ix.g)+i,int(iy.g)+j)).g,texel(ivec2(int(ix.b)+i,int(iy.b)+j)).b); }
      else row+=w*texel(ivec2(int(ix.g)+i,int(iy.g)+j)); }
    row/=wx; vec3 dy=ly-iy-float(j); vec3 sg=mix(vec3(.29),vec3(.40),sqrt(row))*mix(1.,.86,smoothstep(.12,.36,foot))+wide; acc+=row*exp(-.5*dy*dy/(sg*sg))/(sg*2.5066); }
  return acc; }

vec3 mask(vec2 s, float foot){ float a=.47*uSrc.x/720.; vec2 h=vec2(0); h.y=s.y/(a*.8660254); h.x=s.x/a-h.y*.5; float z=-h.x-h.y; vec3 r=floor(vec3(h.x,h.y,z)+.5), d=abs(r-vec3(h.x,h.y,z));
  if(d.x>d.y&&d.x>d.z) r.x=-r.y-r.z; else if(d.y>d.z) r.y=-r.x-r.z; vec2 c=vec2(a*(r.x+r.y*.5),a*.8660254*r.y); float q=length(s-c)/a; float disc=smoothstep(.52,.34,q); float m=mod(r.x-r.y,3.); if(m<0.) m+=3.;
  vec3 k=vec3(m<.5,m>.5&&m<1.5,m>1.5)*disc*4.55; float lod=smoothstep(.62,.30,foot/a)*uMask; return mix(vec3(1),k,lod); }

vec3 room(vec3 r){ // what the glass reflects: a dark room and one lit window across the yard
  vec3 c=vec3(.0040,.0044,.0060)*(1.+r.y); vec2 w=(r.xy-vec2(-.42,.36))/vec2(.16,.22); float b=smoothstep(1.,.86,max(abs(w.x),abs(w.y))); float s=smoothstep(.02,.05,abs(w.x))*smoothstep(.015,.04,abs(w.y-.3)); return c+vec3(.50,.36,.20)*b*s*.22; }

void main(){
  vec2 px=(gl_FragCoord.xy+uJit-.5*uRes)/(.5*uRes.y);
  vec2 fr=fract(vec2(h21(gl_FragCoord.xy+17.),h21(gl_FragCoord.yx+91.))+uRnd.xy); float ra=sqrt(fr.x)*uLens.x, an=6.28318*fr.y; vec2 le=vec2(cos(an),sin(an))*ra;
  vec3 dc=vec3(px*uTan,-1.); vec3 ro=uRo+uCam*vec3(le,0.), rd=normalize(uCam*(dc*uLens.y-vec3(le,0.)));
  // tube face: large sphere, centre behind the screen
  float R=uCurve*uSrc.x; vec3 C=vec3(uSrc.x*.5,-uSrc.y*.5,-R); vec3 oc=ro-C; float b=dot(oc,rd), c=dot(oc,oc)-R*R, D=b*b-c; vec3 col=vec3(0);
  if(D>0.){ float t=-b-sqrt(D); vec3 p=ro+rd*t; vec3 n=(p-C)/R; vec2 s=vec2(p.x,-p.y); float foot=t*uTan/(.5*uRes.y);
    // raster geometry: breathing, degauss wobble, horizontal tear
    vec2 mid=uSrc*.5; vec2 q=(s-mid)*(1.-uBreath)+mid; float K=uSrc.x/720.;
    float w=uGauss; float yy=s.y/uSrc.y, xx=s.x/uSrc.x; vec2 wob=vec2(sin(yy*9.+uGaussT*52.)+.6*sin(yy*23.-uGaussT*71.),.7*sin(xx*7.-uGaussT*49.))*w*14.*K; q+=wob;
    q.x+=uTear*K*(26.*exp(-pow((yy-.38)*16.,2.))+9.*sin(yy*70.+uT*90.)*exp(-pow((yy-.45)*7.,2.)));
    vec2 edge=(s/uSrc-.5); vec2 cr=vec2(.10,.02)*K+edge*.22*K, cb=vec2(-.10,-.03)*K-edge*.26*K; cr+=vec2(sin(uGaussT*47.+yy*5.),cos(uGaussT*39.+xx*4.))*w*11.*K; cb-=vec2(sin(uGaussT*43.-yy*6.),cos(uGaussT*51.-xx*5.))*w*11.*K;
    vec3 e=beam(q,foot,cr,cb);
    if(w>0.){ float ph=xx*3.1+yy*2.3-uGaussT*7.; vec3 pur=.5+.5*cos(6.28318*(ph*.35+vec3(0.,.333,.667))); float lum=dot(e,vec3(.3,.6,.1)); e=mix(e,(e*.35+lum*pur*1.5),min(1.,w*1.4)); e+=pur*w*.020; }
    e*=uTint; vec2 in2=smoothstep(vec2(-2.),vec2(3.),s)*smoothstep(vec2(-2.),vec2(3.),uSrc-s); float inside=in2.x*in2.y;
    // light bleeding inside the thick glass
    vec2 uv=s/uSrc; vec3 hal=(pow(textureLod(uScr,uv,4.5).rgb,vec3(2.2))*.55+pow(textureLod(uScr,uv,6.).rgb,vec3(2.2))*.45)*inside*uTint;
    float roll=1.-uRoll*smoothstep(.0,.30,fract(yy*.8+uT*.37))*smoothstep(.62,.30,fract(yy*.8+uT*.37));
    col=e*mask(s,foot)*uGain*roll+hal*.055*uGain; col+=vec3(.0105,.0112,.0118)*uAmb*(.55+.45*mask(s,foot));
    // front glass: reflection plus dust that catches the glow
    vec3 r=reflect(rd,n); float F=.035+.6*pow(1.-max(dot(-rd,n),0.),5.); col+=room(r)*F*18.*uRefl;
    float tg=(ro.z-(11.*K+p.z))/(-rd.z); vec3 g=ro+rd*tg; vec2 dq=g.xy/K; float du=0.; for(int k=0;k<2;k++){ float sc=k==0?.055:.13; vec2 a=dq*sc+float(k)*13.1, i=floor(a), f=fract(a)-.5; float h=h21(i+float(k)*7.); vec2 of=(vec2(h21(i+3.1),h21(i+8.7))-.5)*.7; float rr=mix(.018,.055,h21(i+5.5)); du+=step(.62,h)*smoothstep(rr,rr*.35,length((f-of)*vec2(1.,1.+2.*h21(i+1.2)))); }
    float smear=vn(dq*vec2(.012,.03)+4.)*vn(dq*.05); col+=(hal*.55*uGain+vec3(.012)*uAmb)*(du*.55+smear*.10)*uDust;
    col*=smoothstep(0.,1.,inside); if(inside<1.) col=mix(vec3(.0022),col,inside);
    // corner falloff of the tube
    col*=1.-.55*dot(edge,edge)*1.2;
  }
  col*=uDim; col=min(max(col,vec3(0)),vec3(80.)); if(!(col.r+col.g+col.b<1e6)) col=vec3(0); o=vec4(col*uW,uW);
}`;
