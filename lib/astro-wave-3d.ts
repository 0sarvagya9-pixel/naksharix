// Small dependency-free translucent 3D ribbon renderer. The GPU and CPU paths
// consume the same animated world-space mesh, normals, camera and depth order.
const LENGTH = 56;
const ACROSS = 8;
const STRANDS = 4;
const STRIDE = 7; // x, y, z, r, g, b, alpha
const CAMERA = 5.6;
const TAU = Math.PI * 2;
const LIGHT: ReadonlyArray<readonly number[]> = [
  [.76,.43,.16], [.64,.20,.36], [.46,.33,.69], [.24,.47,.70]
];
const DARK: ReadonlyArray<readonly number[]> = [
  [.98,.72,.35], [.85,.42,.59], [.69,.53,.92], [.40,.68,.89]
];
const PEARL = [1, .94, .86] as const;
type Quad = { a: number; b: number; c: number; d: number; z: number };
type RibbonMesh = { length: number; across: number; vertices: Float32Array; quads: Quad[]; triangles: Float32Array };

export function createRibbonMesh(compact = false): RibbonMesh {
  // Keep all four surfaces and the same 3D equations at mobile scale.
  const length = compact ? 40 : LENGTH, across = compact ? 4 : ACROSS;
  const perStrand = (length + 1) * (across + 1);
  const vertices = new Float32Array(STRANDS * perStrand * STRIDE);
  const quads: Quad[] = [];
  for (let strand=0;strand<STRANDS;strand++) {
    for(let i=0;i<length;i++) for(let j=0;j<across;j++){
      const a=(strand*perStrand+i*(across+1)+j)*STRIDE;
      const b=a+(across+1)*STRIDE;
      quads.push({a,b,c:b+STRIDE,d:a+STRIDE,z:0});
    }
  }
  return {length,across,vertices,quads,triangles:new Float32Array(quads.length*6*STRIDE)};
}

function clamp(value: number) { return Math.min(1,Math.max(0,value)); }

// Four independently phased, tapered sheets twist about the x axis.
// Their transverse vertices have genuine depth; there are no 2D sprites.
export function updateRibbonMesh(mesh: RibbonMesh, seconds: number, dark: boolean) {
  const {vertices,quads,length,across}=mesh;
  const palette=dark?DARK:LIGHT;
  const phase=seconds*.78; // Continuous time; never jump at a phase wrap.
  const pitch=.16+.055*Math.sin(phase),pitchCos=Math.cos(pitch),pitchSin=Math.sin(pitch);
  const row=(across+1)*STRIDE;
  const strandStride=(length+1)*row;
  for(let strand=0;strand<STRANDS;strand++){
    const offset=strand*strandStride;
    for(let i=0;i<=length;i++){
      const u=i/length;
      const taper=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.66);
      const angle=TAU*1.12*u+phase+strand*TAU/STRANDS;
      const twist=angle*.87+.55*Math.sin(angle*1.7+phase*.5);
      const width=(.34+.045*Math.sin(angle+.8))*taper+.018;
      const centerY=.40*taper*Math.sin(angle);
      const centerZ=.39*taper*Math.cos(angle);
      const angleSin=Math.sin(angle),twistCos=Math.cos(twist),twistSin=Math.sin(twist);
      for(let j=0;j<=across;j++){
        const v=j/across*2-1, n=offset+i*row+j*STRIDE;
        const bend=.075*(1-v*v)*taper;
        const x=(u-.5)*3.82+.085*v*taper*angleSin;
        const y=centerY+v*width*twistCos+bend*twistSin;
        const z=centerZ+v*width*twistSin-bend*twistCos;
        // A gentle camera pitch and orbit makes the true depth visible.
        vertices[n]=x;
        vertices[n+1]=y*pitchCos-z*pitchSin;
        vertices[n+2]=y*pitchSin+z*pitchCos;
      }
    }
    // Central differences yield surface normals and double-sided silk lighting.
    for(let i=0;i<=length;i++) {
      const u=i/length;
      const shimmer=.5+.5*Math.sin(TAU*u*1.5+phase+strand*.7);
      const tip=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.24);
      for(let j=0;j<=across;j++){
        const n=offset+i*row+j*STRIDE;
        const prev=offset+Math.max(0,i-1)*row+j*STRIDE;
        const next=offset+Math.min(length,i+1)*row+j*STRIDE;
        const left=offset+i*row+Math.max(0,j-1)*STRIDE;
        const right=offset+i*row+Math.min(across,j+1)*STRIDE;
        const ux=vertices[next]-vertices[prev],uy=vertices[next+1]-vertices[prev+1],uz=vertices[next+2]-vertices[prev+2];
        const vx=vertices[right]-vertices[left],vy=vertices[right+1]-vertices[left+1],vz=vertices[right+2]-vertices[left+2];
        let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
        const len=Math.hypot(nx,ny,nz)||1,sign=nz<0?-1:1;
        nx=nx/len*sign;ny=ny/len*sign;nz=nz/len*sign;
        const v=j/across*2-1;
        const diffuse=clamp(.23*nx+.77*ny+.59*nz);
        const gloss=Math.pow(clamp(.12*nx+.42*ny+.90*nz),15);
        const edge=Math.pow(Math.abs(v),7);
        const highlight=clamp(.12+.29*diffuse+.43*gloss+.24*edge+.10*shimmer);
        for(let k=0;k<3;k++){
          const base=palette[strand][k]*(.78+.22*diffuse);
          const pearl=PEARL[k];
          vertices[n+3+k]=clamp(base*(1-highlight)+pearl*highlight);
        }
        vertices[n+6]=clamp((.60+.17*diffuse+.13*edge)*tip);
      }
    }
  }
  // Back-to-front ordering by actual world-space depth, not static layer index.
  for(const q of quads)q.z=(vertices[q.a+2]+vertices[q.b+2]+vertices[q.c+2]+vertices[q.d+2])*.25;
  quads.sort((a,b)=>a.z-b.z);
  return mesh;
}

type Painter = { kind:"webgl"|"software-3d"; draw:(mesh:RibbonMesh)=>void; dispose:()=>void };

export function makeWebGLPainter(canvas: HTMLCanvasElement): Painter | null {
  const gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:false,premultipliedAlpha:true,powerPreference:"low-power",preserveDrawingBuffer:false});
  if(!gl)return null;
  function shader(type:number,source:string){
    const s=gl!.createShader(type);
    if(!s)throw Error("Shader unavailable");
    gl!.shaderSource(s,source);gl!.compileShader(s);
    if(!gl!.getShaderParameter(s,gl!.COMPILE_STATUS)){gl!.deleteShader(s);throw Error("Shader compilation failed");}
    return s;
  }
  let vs:WebGLShader|null=null,fs:WebGLShader|null=null,program:WebGLProgram|null=null,buffer:WebGLBuffer|null=null;
  const dispose=()=>{if(buffer)gl.deleteBuffer(buffer);if(program)gl.deleteProgram(program);if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);};
  try{
    vs=shader(gl.VERTEX_SHADER,"attribute vec3 position; attribute vec4 colour; uniform vec2 scale; varying vec4 tint; void main(){ float w=1.0-position.z/5.6; gl_Position=vec4(position.x*scale.x,position.y*scale.y,0.0,w); tint=colour; }");
    fs=shader(gl.FRAGMENT_SHADER,"precision mediump float; varying vec4 tint; void main(){ gl_FragColor=vec4(tint.rgb*tint.a,tint.a); }");
    program=gl.createProgram();buffer=gl.createBuffer();
    if(!program||!buffer)throw Error("GL allocation failed");
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("GL linking failed");
    gl.useProgram(program);
    const p=gl.getAttribLocation(program,"position"),c=gl.getAttribLocation(program,"colour"),scale=gl.getUniformLocation(program,"scale");
    if(p<0||c<0||!scale)throw Error("GL attributes unavailable");
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,3,gl.FLOAT,false,STRIDE*4,0);
    gl.enableVertexAttribArray(c);gl.vertexAttribPointer(c,4,gl.FLOAT,false,STRIDE*4,12);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.DEPTH_TEST);gl.clearColor(0,0,0,0);
    return {kind:"webgl",dispose,draw(mesh){
      if(gl.isContextLost())throw Error("WebGL context lost");
      const {vertices,quads,triangles}=mesh;
      let target=0;
      for(const q of quads){
        for(const n of [q.a,q.b,q.c,q.a,q.c,q.d]){
          for(let k=0;k<STRIDE;k++)triangles[target++]=vertices[n+k];
        }
      }
      const w=canvas.width,h=canvas.height,s=Math.min(w/4.30,h/1.70);
      gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(scale,2*s/w,2*s/h);
      gl.bufferData(gl.ARRAY_BUFFER,triangles,gl.DYNAMIC_DRAW);
      gl.drawArrays(gl.TRIANGLES,0,target/STRIDE);
    }};
  }catch{dispose();return null;}
}

// Compact devices use a reusable, premultiplied software raster buffer. The
// same depth-sorted 3D quads are projected and composited here, but only one
// canvas upload per frame reaches the browser's graphics process.
function compactRasterizer(ctx: CanvasRenderingContext2D) {
  const SS = 2;
  let width = 0, height = 0;
  let pixels = new Float32Array(0);
  let projected = new Float32Array(0);
  let image: ImageData | undefined;
  return (mesh:RibbonMesh,w:number,h:number)=>{
    if(w!==width||h!==height||!image){
      width=w;height=h;pixels=new Float32Array(w*h*SS*SS*4);image=ctx.createImageData(w,h);
    }
    if(projected.length!==mesh.vertices.length/STRIDE*2)projected=new Float32Array(mesh.vertices.length/STRIDE*2);
    pixels.fill(0);
    const v=mesh.vertices,rw=w*SS,rh=h*SS,s=Math.min(w/4.30,h/1.70)*SS;
    let left=rw,right=0,top=rh,bottom=0;
    for(let n=0;n<v.length;n+=STRIDE){
      const i=n/STRIDE*2,p=CAMERA/(CAMERA-v[n+2]);
      projected[i]=rw/2+v[n]*s*p;projected[i+1]=rh/2-v[n+1]*s*p;
    }
    for(const {a,b,c,d} of mesh.quads){
      const ia=a/STRIDE*2,ib=b/STRIDE*2,ic=c/STRIDE*2,id=d/STRIDE*2;
      const ax=projected[ia],ay=projected[ia+1],bx=projected[ib],by=projected[ib+1];
      const cx=projected[ic],cy=projected[ic+1],dx=projected[id],dy=projected[id+1];
      const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx,dx))),x1=Math.min(rw-1,Math.ceil(Math.max(ax,bx,cx,dx)));
      const y0=Math.max(0,Math.floor(Math.min(ay,by,cy,dy))),y1=Math.min(rh-1,Math.ceil(Math.max(ay,by,cy,dy)));
      const average=(k:number)=>(v[a+k]+v[b+k]+v[c+k]+v[d+k])*.25;
      const alpha=average(6),inv=1-alpha,red=average(3)*alpha,green=average(4)*alpha,blue=average(5)*alpha;
      if(alpha<=0)continue;
      left=Math.min(left,x0);right=Math.max(right,x1);top=Math.min(top,y0);bottom=Math.max(bottom,y1);
      // The two triangle areas and edge vectors do not vary per sample. Keep
      // the original winding/coverage rules, without recomputing their geometry
      // thousands of times for every frame of the closed mobile launcher.
      const abx=bx-ax,aby=by-ay,bcx=cx-bx,bcy=cy-by,cax=ax-cx,cay=ay-cy;
      const acx=cx-ax,acy=cy-ay,cdx=dx-cx,cdy=dy-cy,dax=ax-dx,day=ay-dy;
      const abc=abx*(cy-ay)-aby*(cx-ax),acd=acx*(dy-ay)-acy*(dx-ax);
      const validAbc=Math.abs(abc)>=1e-8,validAcd=Math.abs(acd)>=1e-8;
      // Advancing one sample changes each edge function by its fixed Y delta.
      for(let y=y0;y<=y1;y++){
        const py=y+.5,px=x0+.5;
        let ab=abx*(py-ay)-aby*(px-ax),bc=bcx*(py-by)-bcy*(px-bx),ca=cax*(py-cy)-cay*(px-cx);
        let ac=acx*(py-ay)-acy*(px-ax),cd=cdx*(py-cy)-cdy*(px-cx),da=dax*(py-dy)-day*(px-dx);
        for(let x=x0;x<=x1;x++,ab-=aby,bc-=bcy,ca-=cay,ac-=acy,cd-=cdy,da-=day){
          const inAbc=validAbc&&(abc>0?ab>=0&&bc>=0&&ca>=0:ab<=0&&bc<=0&&ca<=0);
          if(!inAbc&&(!validAcd||!(acd>0?ac>=0&&cd>=0&&da>=0:ac<=0&&cd<=0&&da<=0)))continue;
          const i=(y*rw+x)*4;
          pixels[i]=red+pixels[i]*inv;pixels[i+1]=green+pixels[i+1]*inv;
          pixels[i+2]=blue+pixels[i+2]*inv;pixels[i+3]=alpha+pixels[i+3]*inv;
        }
      }
    }
    const out=image.data;
    // Clear the previous frame, then unpremultiply only the mesh's bounds.
    // Pixels outside this rectangle are transparent, including after a resize.
    out.fill(0);
    const x0=Math.floor(left/SS),x1=Math.floor(right/SS),y0=Math.floor(top/SS),y1=Math.floor(bottom/SS);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const a=(y*SS*rw+x*SS)*4,b=a+4,c=a+rw*4,d=c+4,i=(y*w+x)*4;
      const alpha=pixels[a+3]+pixels[b+3]+pixels[c+3]+pixels[d+3];
      out[i+3]=alpha*255/4;
      for(let k=0;k<3;k++)out[i+k]=alpha>0?(pixels[a+k]+pixels[b+k]+pixels[c+k]+pixels[d+k])*255/alpha:0;
    }
    ctx.putImageData(image,0,0);
  };
}

// GPU-disabled browsers still get genuine projected 3D geometry and motion.
export function makeSoftwarePainter(canvas: HTMLCanvasElement): Painter | null {
  const ctx=canvas.getContext("2d",{alpha:true,willReadFrequently:true});
  if(!ctx)return null;
  const raster=compactRasterizer(ctx);
  return {kind:"software-3d",dispose(){},draw(mesh){
    const {vertices:v,quads}=mesh,w=canvas.width,h=canvas.height,s=Math.min(w/4.30,h/1.70);
    if(mesh.across===4){raster(mesh,w,h);return;}
    ctx.clearRect(0,0,w,h);
    for(const q of quads){
      const a=q.a,b=q.b,c=q.c,d=q.d;
      ctx.beginPath();
      for(const n of [a,b,c,d]){
        const p=CAMERA/(CAMERA-v[n+2]);
        const x=w/2+v[n]*s*p,y=h/2-v[n+1]*s*p;
        if(n===a)ctx.moveTo(x,y);else ctx.lineTo(x,y);
      }
      ctx.closePath();
      const average=(k:number)=>(v[a+k]+v[b+k]+v[c+k]+v[d+k])*.25;
      ctx.fillStyle="rgba("+Math.round(average(3)*255)+","+Math.round(average(4)*255)+","+Math.round(average(5)*255)+","+average(6).toFixed(3)+")";
      ctx.fill();
    }
  }};
}
