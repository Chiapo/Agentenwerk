// Röhrenbild als WebGL-Nachbearbeitung: Nachleuchten, Bloom, Wölbung, Zeilen, Lochmaske, Gehäusespiegelung.
class CRT {
  constructor(canvas, opts = {}) {
    this.o = Object.assign({ curve: .06, scan: .5, mask: .2, bloom: .7, ab: 1.1, noise: .045, persist: 0, levels: 0, pad: .035, sharp: 1.9, bezel: [.085, .078, .075] }, opts);
    this.k = 1; this.on = 1; this.glitch = 0;
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) throw new Error('WebGL ist nicht verfügbar. Ohne WebGL gibt es kein Röhrenbild.');
    const VS = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
    this.pCopy = this.program(VS, `precision highp float;varying vec2 v;uniform sampler2D uTex,uPrev;uniform vec2 uSrc;uniform float uPersist,uLevels;
      float bayer(vec2 p){p=mod(floor(p),4.);float a=mod(p.x,2.)*2.+mod(p.y,2.)*3.;a-=step(4.5,a)*4.;vec2 q=floor(p/2.);float b=q.x*2.+q.y*3.;b-=step(4.5,b)*4.;return(a*4.+b+.5)/16.;}
      void main(){vec3 c=texture2D(uTex,v).rgb;
        if(uLevels>0.){float d=bayer(v*uSrc)-.5;c=floor(c*uLevels+.5+d*.8)/uLevels;}
        vec3 o=max(texture2D(uPrev,v).rgb*uPersist-.006,0.);
        gl_FragColor=vec4(max(c,o),1.);}`);
    this.pBlur = this.program(VS, `precision highp float;varying vec2 v;uniform sampler2D uTex;uniform vec2 uDir;uniform float uCut;
      vec3 s(vec2 o){vec3 c=texture2D(uTex,v+o).rgb;float l=max(c.r,max(c.g,c.b));return c*mix(1.,smoothstep(.25,.95,l),uCut);}
      void main(){vec3 c=s(vec2(0.))*.227;
        c+=(s(uDir*1.385)+s(-uDir*1.385))*.316;c+=(s(uDir*3.23)+s(-uDir*3.23))*.0703;gl_FragColor=vec4(c,1.);}`);
    this.pOut = this.program(VS, `precision highp float;varying vec2 v;uniform sampler2D uTex,uBloom;uniform vec2 uRes,uSrc;
      uniform float uT,uCurve,uScan,uMask,uBloomK,uAb,uNoise,uPad,uOn,uGlitch,uDpr,uSharp;uniform vec3 uBezel;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      vec3 tap(vec2 uv){vec2 p=uv*uSrc-.5;vec2 i=floor(p);vec2 f=clamp((p-i-.5)*uSharp+.5,0.,1.);return texture2D(uTex,(i+f+.5)/uSrc).rgb;}
      void main(){
        float asp=uRes.x/uRes.y;
        vec2 c=(v*2.-1.)*(1.+vec2(uPad/asp,uPad));
        vec2 w=c*(1.+uCurve*c.yx*c.yx);
        float rad=.09*step(.001,uCurve);
        vec2 q=(abs(w)-1.)*vec2(asp,1.)+rad;
        float d=length(max(q,0.))+min(max(q.x,q.y),0.)-rad;
        vec3 col;
        if(d<0.){
          float ox=clamp(uOn*3.,.02,1.),oy=clamp((uOn-.3)*2.2,.006,1.);
          vec2 s=w/vec2(ox,oy);
          vec2 uv=s*.5+.5;
          float ln=floor(uv.y*uSrc.y);
          uv.x+=uGlitch*(hash(vec2(ln*.13,floor(uT*24.)))-.5)*.05*step(.6,hash(vec2(floor(uv.y*14.),floor(uT*18.))));
          float ins=step(abs(s.x),1.)*step(abs(s.y),1.);
          vec2 ab=vec2(uAb*(.35+dot(c,c)*.5),0.)/uSrc;
          col=vec3(tap(uv+ab).r,tap(uv).g,tap(uv-ab).b);
          float l=dot(col,vec3(.3,.59,.11));
          float per=uRes.y/uSrc.y;
          float sc=.5-.5*cos(6.28318*uv.y*uSrc.y);
          float sk=uScan*smoothstep(1.1,2.2,per);
          col*=mix(1.,sc,sk*(1.-.5*l))*(1.+sk*.45);
          float m=mod(floor(gl_FragCoord.x/uDpr),3.);
          vec3 mk=m<.5?vec3(1.35,.8,.8):m<1.5?vec3(.8,1.35,.8):vec3(.8,.8,1.35);
          col*=mix(vec3(1.),mk,uMask);
          col+=texture2D(uBloom,uv).rgb*uBloomK;
          col*=1.+.03*sin((uv.y+uT*.09)*6.28318)*step(.001,uScan);
          col+=(hash(v*uRes*.37+fract(uT)*91.)-.5)*uNoise;
          col*=1.-.38*pow(dot(c*.72,c*.72),1.6)*step(.001,uCurve);
          col*=ins;
          col+=(1.-smoothstep(.55,1.,uOn))*ins*vec3(.75,.85,1.);
          col+=vec3(.75,.85,1.)*.028*smoothstep(.55,1.,c.y-c.x*.35)*step(.001,uCurve);
          col*=smoothstep(0.,-.018,d)*.92+.08;
        }else{
          vec2 mir=clamp(w,-1.,1.)*2.-w;
          vec3 refl=texture2D(uBloom,mir*.5+.5).rgb*uOn;
          col=uBezel*(.62+.5*smoothstep(-1.,1.,c.y));
          col+=refl*.55*exp(-d*16.);
          col*=.35+.65*smoothstep(0.,.03,d);
          col+=(hash(floor(gl_FragCoord.xy))-.5)*.014;
        }
        gl_FragColor=vec4(col,1.);}`);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    this.srcTex = this.texture(1, 1, gl.LINEAR);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, 'p');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  texture(w, h, filter) {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  target(w, h) {
    const gl = this.gl, tex = this.texture(w, h, gl.LINEAR), fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fb, w, h };
  }
  resize(sw, sh) {
    const gl = this.gl;
    for (const t of [this.a, this.b, this.g1, this.g2]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
    this.sw = sw; this.sh = sh;
    this.a = this.target(sw, sh); this.b = this.target(sw, sh);
    const div = sh > 500 ? 4 : 2, gw = Math.ceil(sw / div), gh = Math.ceil(sh / div);
    this.g1 = this.target(gw, gh); this.g2 = this.target(gw, gh);
  }
  pass(prog, dst, set) {
    const gl = this.gl;
    gl.useProgram(prog.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst ? dst.fb : null);
    gl.viewport(0, 0, dst ? dst.w : this.canvas.width, dst ? dst.h : this.canvas.height);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    set(prog.u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  bind(unit, tex, loc) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(loc, unit); }
  render(src, t, dpr) {
    const gl = this.gl, o = this.o, k = this.k;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.srcTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    [this.a, this.b] = [this.b, this.a];
    this.pass(this.pCopy, this.a, u => {
      this.bind(0, this.srcTex, u.uTex); this.bind(1, this.b.tex, u.uPrev);
      gl.uniform2f(u.uSrc, this.sw, this.sh); gl.uniform1f(u.uPersist, o.persist * k); gl.uniform1f(u.uLevels, o.levels);
    });
    let from = this.a;
    for (const r of [1, 2.2]) {
      const cut = from === this.a ? 1 : 0;
      this.pass(this.pBlur, this.g1, u => { this.bind(0, from.tex, u.uTex); gl.uniform2f(u.uDir, r / this.g1.w, 0); gl.uniform1f(u.uCut, cut); });
      this.pass(this.pBlur, this.g2, u => { this.bind(0, this.g1.tex, u.uTex); gl.uniform2f(u.uDir, 0, r / this.g1.h); gl.uniform1f(u.uCut, 0); });
      from = this.g2;
    }
    this.pass(this.pOut, null, u => {
      this.bind(0, this.a.tex, u.uTex); this.bind(1, this.g2.tex, u.uBloom);
      gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height); gl.uniform2f(u.uSrc, this.sw, this.sh);
      gl.uniform1f(u.uT, t % 1000); gl.uniform1f(u.uCurve, o.curve * k); gl.uniform1f(u.uScan, o.scan * k); gl.uniform1f(u.uMask, o.mask * k);
      gl.uniform1f(u.uBloomK, o.bloom * (.35 + .65 * k)); gl.uniform1f(u.uAb, o.ab * k); gl.uniform1f(u.uNoise, o.noise * k); gl.uniform1f(u.uPad, o.pad * k);
      gl.uniform1f(u.uOn, this.on); gl.uniform1f(u.uGlitch, this.glitch * k); gl.uniform1f(u.uDpr, Math.max(1, Math.round(dpr))); gl.uniform1f(u.uSharp, o.sharp);
      gl.uniform3fv(u.uBezel, o.bezel);
    });
  }
  // Gleiche Verzerrung wie im Shader, damit Klicks auf dem gewölbten Bild das richtige Ziel treffen.
  toSource(nx, ny) {
    const o = this.o, k = this.k, asp = this.canvas.width / this.canvas.height;
    const x = (nx * 2 - 1) * (1 + o.pad * k / asp), y = (ny * 2 - 1) * (1 + o.pad * k);
    const cx = x * (1 + o.curve * k * y * y), cy = y * (1 + o.curve * k * x * x);
    return [(cx * .5 + .5) * this.sw, (cy * .5 + .5) * this.sh];
  }
}
