// Shade the lens once, then composite its layers with transforms only.
// The SVG/CSS lens remains visible when WebGL is unavailable.
(() => {
  const lens = document.querySelector('.lens');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = innerWidth < 700 ? 512 : 768;
  const gl = canvas.getContext('webgl', {antialias:false, depth:false, powerPreference:'low-power'});
  if (!gl) return;
  const program = gl.createProgram();
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER, `
    attribute vec2 pos;
    varying vec2 uv;
    void main(){uv = pos; gl_Position = vec4(pos,0.,1.);}
  `);
  compile(gl.FRAGMENT_SHADER, `
    precision highp float;
    varying vec2 uv;
    float sq(float x){return x*x;}
    float beam(float d,float w){return exp(-sq(d/w));}
    const vec3 lilac=vec3(.67,.45,1.);
    const vec3 ice=vec3(.34,.92,1.);
    const vec3 iris=vec3(.23,.11,.84);
    const vec3 pink=vec3(1.,.4,.8);

    // Spectral bands from the rim and reflected strip lights.
    vec3 glass(vec2 p){
      float r=length(p);
      vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
      vec3 ray=reflect(vec3(0.,0.,-1.),n);
      float f=pow(1.-n.z,2.4);
      float h=dot(n,normalize(vec3(-.6,.8,.1)));
      float a=atan(p.y,p.x);
      float s=.5+.5*cos(a*2.+.7);
      float t=ray.y+.35*ray.x+.1*sin(ray.x*5.);
      vec3 c=vec3(.042,.018,.16)+lilac*.22*(h+.65)+iris*.4*r;
      c+=mix(iris,pink,s)*(.24*beam(t-.33,.32)+.33*beam(t-.54,.036))*r;
      c+=mix(ice,lilac,s)*beam(t+.53,.16)*.48*r;
      c+=iris*.46*beam(t+.3,.035)*r;
      c+=lilac*pow(max(h,0.),5.);
      c+=vec3(.86,.9,1.)*.88*beam(h-.945,.035);
      c+=ice*.48*beam(h+.87,.042);
      c+=mix(ice,pink,s)*f*1.42;
      c+=mix(lilac,ice,s)*beam(r-.965,.014)*(.45+.38*sin(a*5.));
      c+=vec3(.65,.83,1.)*beam(r-.991,.006);
      return c;
    }
    void main(){
      vec2 p=uv;
      float r=length(p);
      vec2 q=mat2(.917,-.399,.399,.917)*p;
      float d=length(vec2(q.x,q.y*3.8));
      float side=smoothstep(-.22,.22,-q.y);
      float ball=1.-smoothstep(.521,.526,r);
      float front=mix(1.-ball,1.,side);
      float grain=.5+.5*cos(340.*d);
      vec3 halo=mix(iris,lilac,.38)*.59*beam(r-.49,.185);
      vec3 c=mix(halo,glass(p/.525),ball);
      vec3 band=mix(pink,ice,smoothstep(-.46,.68,q.x));
      c+=band*(.84*beam(d-.77,.009)+.27*beam(d-.77,.05)+.47*beam(d-.87,.006)
        +.21*beam(d-.68,.006)+.13*beam(d-.79,.085)*grain)*front;
      c+=lilac*beam(d-.925,.005)*.35*front;
      // Fine highlights at the two grazing angles.
      for(int i=0;i<2;i++){
        vec2 v=q-(i==0?vec2(-.50,-.154):vec2(.50,-.154));
        c+=vec3(.7,.79,1.)*(beam(length(v),.042)+beam(v.x,.13)*beam(v.y,.006)
          +beam(v.y,.07)*beam(v.x,.004));
      }
      float alpha=max(ball,min(1.,max(c.r,max(c.g,c.b))*1.6));
      gl_FragColor=vec4(c,alpha);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'pos');
  gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  gl.enableVertexAttribArray(pos);
  gl.drawArrays(gl.TRIANGLES,0,3);
  // Snapshot before releasing GPU resources, including on iOS tab suspension.
  const texture = document.createElement('canvas');
  texture.width = texture.height = canvas.width;
  const ctx = texture.getContext('2d');
  if (ctx && !gl.isContextLost()) {
    ctx.drawImage(canvas,0,0);
    lens.append(texture);
    lens.classList.add('shaded');
  }
  gl.deleteBuffer(buffer);
  gl.deleteProgram(program);
  gl.getExtension('WEBGL_lose_context')?.loseContext();
})();
