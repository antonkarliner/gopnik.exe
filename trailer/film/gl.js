// Small WebGL2 helpers. Every frame is the average of many jittered samples,
// so anti-aliasing, depth of field and motion blur all come from the same loop.
export const VS = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

export function program(gl, fs, name = '') {
  const mk = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s), line = +(log.match(/0:(\d+)/)?.[1] || 0), L = src.split('\n');
      throw new Error(`${name}: ${log}\n` + L.slice(Math.max(0, line - 3), line + 2).map((x, i) => `${Math.max(0, line - 3) + i + 1}: ${x}`).join('\n'));
    }
    return s;
  };
  const p = gl.createProgram();
  gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ' link: ' + gl.getProgramInfoLog(p));
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); let unit = 0;
  for (let i = 0; i < n; i++) {
    const a = gl.getActiveUniform(p, i), key = a.name.replace(/\[0\]$/, '');
    u[key] = { loc: gl.getUniformLocation(p, a.name), type: a.type, size: a.size };
    if (a.type === gl.SAMPLER_2D) u[key].unit = unit++;
  }
  return { p, u, name };
}

export function set(gl, prog, vals) {
  for (const k in vals) {
    const u = prog.u[k]; if (!u) continue;
    const v = vals[k];
    switch (u.type) {
      case gl.FLOAT: u.size > 1 ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
      case gl.INT: gl.uniform1i(u.loc, v); break;
      case gl.FLOAT_MAT3: gl.uniformMatrix3fv(u.loc, false, v); break;
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v.t || v); gl.uniform1i(u.loc, u.unit); break;
    }
  }
}

export function texture(gl, { w, h, internal, format, type, data = null, filter = gl.NEAREST, wrap = gl.CLAMP_TO_EDGE, mips = false }) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return { t, w, h, internal, format, type, mips };
}
export function upload(gl, tex, data) {
  gl.bindTexture(gl.TEXTURE_2D, tex.t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, tex.w, tex.h, tex.format, tex.type, data);
  if (tex.mips) gl.generateMipmap(gl.TEXTURE_2D);
}
export function target(gl, w, h, internal = gl.RGBA16F) {
  const tex = texture(gl, { w, h, internal, format: gl.RGBA, type: internal === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.HALF_FLOAT, filter: gl.LINEAR });
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.t, 0);
  return { f, tex, w, h };
}

// Low-discrepancy sequences for the sample loop.
export function halton(i, b) { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; }
