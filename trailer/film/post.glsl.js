export const DOWN_FS = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst; uniform vec2 uOut; out vec4 o;
vec3 S(vec2 u){ vec3 c=textureLod(uTex,u,0.).rgb; return uFirst>.5?c/(1.+max(max(c.r,c.g),c.b)*.035):c; }
void main(){ vec2 u=gl_FragCoord.xy/uOut; vec2 p=uPx; vec3 c=S(u)*.125; c+=(S(u+p*vec2(-2,-2))+S(u+p*vec2(2,-2))+S(u+p*vec2(-2,2))+S(u+p*vec2(2,2)))*.03125; c+=(S(u+p*vec2(0,-2))+S(u+p*vec2(0,2))+S(u+p*vec2(-2,0))+S(u+p*vec2(2,0)))*.0625; c+=(S(u+p*vec2(-1,-1))+S(u+p*vec2(1,-1))+S(u+p*vec2(-1,1))+S(u+p*vec2(1,1)))*.125; o=vec4(c,1.); }`;
export const UP_FS = `#version 300 es
precision highp float; uniform sampler2D uTex, uBase; uniform vec2 uPx, uOut; uniform float uMix; out vec4 o;
void main(){ vec2 u=gl_FragCoord.xy/uOut; vec2 p=uPx; vec3 c=texture(uTex,u).rgb*.25; c+=(texture(uTex,u+p*vec2(-1,0)).rgb+texture(uTex,u+p*vec2(1,0)).rgb+texture(uTex,u+p*vec2(0,-1)).rgb+texture(uTex,u+p*vec2(0,1)).rgb)*.125; c+=(texture(uTex,u+p*vec2(-1,-1)).rgb+texture(uTex,u+p*vec2(1,-1)).rgb+texture(uTex,u+p*vec2(-1,1)).rgb+texture(uTex,u+p*vec2(1,1)).rgb)*.0625; o=vec4(mix(texture(uBase,u).rgb,c,uMix),1.); }`;
export const FINAL_FS = `#version 300 es
precision highp float; precision highp int; uniform sampler2D uTex, uBloom, uOver; uniform vec2 uRes; uniform float uExp, uBloomK, uVig, uGrain, uSeed, uSat, uFade, uCA, uOverK, uWhite; uniform vec3 uLift; out vec4 o;
uvec3 pcg(uvec3 v){ v=v*1664525u+1013904223u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; v^=v>>16u; v.x+=v.y*v.z; v.y+=v.z*v.x; v.z+=v.x*v.y; return v; }
vec3 tone(vec3 x){ // filmic shoulder that keeps the CGA hues saturated
  float m=max(max(x.r,x.g),x.b)+1e-6; vec3 r=x/m; float t=1.-exp(-m*1.12); t=mix(t,m/(1.+m)*1.12,.25); float w=smoothstep(1.6,14.,m)*.62; r=mix(r,vec3(1),w); return clamp(r*t,0.,1.); }
void main(){ vec2 u=gl_FragCoord.xy/uRes, d=u-.5; float r2=dot(d*vec2(uRes.x/uRes.y,1.),d*vec2(uRes.x/uRes.y,1.)); vec2 ca=d*r2*uCA/uRes.y;
  vec3 c=vec3(texture(uTex,u+ca).r,texture(uTex,u).g,texture(uTex,u-ca).b); vec3 b=texture(uBloom,u).rgb; c=mix(c,b,uBloomK)+b*uBloomK*.35; c*=uExp; c*=1.-uVig*smoothstep(.10,1.05,r2); c=tone(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=max(vec3(0),mix(vec3(l),c,uSat)); c+=uLift*(1.-c);
  c=pow(c,vec3(1./2.2)); uvec3 q=pcg(uvec3(gl_FragCoord.xy,uint(uSeed))); vec3 n=vec3(q)/4294967295.; float g=(n.x+n.y-1.); c+=g*uGrain*(.35+.65*sqrt(max(l,0.)))*(1.-.6*l); c*=uFade; c=mix(c,vec3(1),uWhite);
  vec4 ov=texelFetch(uOver,ivec2(gl_FragCoord.x,uRes.y-1.-gl_FragCoord.y),0); c=mix(c,ov.rgb,ov.a*uOverK); c+=(n.z-.5)/255.; o=vec4(clamp(c,0.,1.),1.); }`;
export const LAY_FS = `#version 300 es
precision highp float; uniform sampler2D uTex; uniform float uH, uK; out vec4 o;
void main(){ vec4 t=texelFetch(uTex,ivec2(gl_FragCoord.x,uH-1.-gl_FragCoord.y),0); o=vec4(pow(t.rgb,vec3(2.2))*t.a*uK,t.a); }`;
