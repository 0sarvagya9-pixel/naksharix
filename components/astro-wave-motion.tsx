"use client";
import { useEffect, useRef } from "react";
import { createRibbonMesh, makeSoftwarePainter, makeWebGLPainter, updateRibbonMesh } from "@/lib/astro-wave-3d";
import styles from "./ask-ai-astro-widget.module.css";

export function AstroWaveMotion({paused}:{paused:boolean}){
  const root=useRef<HTMLSpanElement>(null);
  const gpu=useRef<HTMLCanvasElement>(null);
  const cpu=useRef<HTMLCanvasElement>(null);
  const pauseRef=useRef(paused);
  const syncRef=useRef<(()=>void)|null>(null);
  useEffect(()=>{pauseRef.current=paused;syncRef.current?.();},[paused]);

  useEffect(()=>{
    const el=root.current,glCanvas=gpu.current,software=cpu.current;
    if(!el||!glCanvas||!software)return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
    let painter:ReturnType<typeof makeWebGLPainter>=null;
    // Mobile/coarse-pointer devices get the same real 3D mesh via the
    // software path, avoiding scarce WebKit/mobile GPU contexts.
    const mobile=window.matchMedia("(pointer: coarse), (max-width: 600px)").matches||navigator.maxTouchPoints>0;
    const mesh=createRibbonMesh(mobile);
    if(!mobile){try{painter=makeWebGLPainter(glCanvas);}catch{/* GPU unavailable; use the same mesh in software */}}
    if(!painter){try{painter=makeSoftwarePainter(software);}catch{/* Keep launcher accessible without graphics */}}
    let frame=0,elapsed=0,last=0,raf=0,stopped=false,intersecting=true;
    function selectCanvas(){
      if(!el||!glCanvas||!software)return;
      glCanvas.hidden=painter?.kind!=="webgl";
      software.hidden=painter?.kind!=="software-3d";
      el.dataset.renderer=painter?.kind??"unavailable";
    }
    function draw(){
      if(!el||!painter||!glCanvas||!software)return;
      const dark=document.documentElement.classList.contains("dark");
      updateRibbonMesh(mesh,elapsed,dark);
      try{painter.draw(mesh);}
      catch{
        painter.dispose();painter=null;
        try{painter=makeSoftwarePainter(software);painter?.draw(mesh);}catch{painter=null;}
        selectCanvas();
      }
      if(painter){
        frame++;
        el.dataset.frames=String(frame);
        el.dataset.meshVertices=String(mesh.vertices.length/7);
        el.dataset.theme=dark?"dark":"light";
      }
    }
    function running(){return !stopped&&!!painter&&intersecting&&!document.hidden&&!reduced.matches&&!pauseRef.current;}
    function tick(now:number){
      raf=0;
      if(!running())return;
      if(!last)last=now;
      const delta=now-last;
      if(delta>=(mobile?50:painter?.kind==="software-3d"?40:32)){
        elapsed+=Math.min(delta,100)/1000;
        last=now;draw();
      }
      if(running())raf=requestAnimationFrame(tick);
    }
    function sync(){
      if(!el||stopped)return;
      if(raf){cancelAnimationFrame(raf);raf=0;}
      last=0;if(!document.hidden&&intersecting)draw();
      el.dataset.motion=running()?"running":"paused";
      if(running())raf=requestAnimationFrame(tick);
    }
    function resize(){
      if(!el||!glCanvas||!software)return;
      const bounds=el.getBoundingClientRect();
      const dpr=Math.min(window.devicePixelRatio||1,mobile?1:1.75);
      const w=Math.max(1,Math.round(bounds.width*dpr)),h=Math.max(1,Math.round(bounds.height*dpr));
      for(const canvas of [glCanvas,software]){
        const cw=mobile&&canvas===glCanvas?1:w,ch=mobile&&canvas===glCanvas?1:h;
        if(canvas.width!==cw)canvas.width=cw;
        if(canvas.height!==ch)canvas.height=ch;
      }
      sync();
    }
    function contextLost(event:Event){
      event.preventDefault();
      if(painter?.kind!=="webgl")return;
      painter.dispose();painter=null;
      try{painter=makeSoftwarePainter(software!);}catch{/* keep the accessible button */}
      selectCanvas();sync();
    }
    selectCanvas();syncRef.current=sync;
    const size=new ResizeObserver(resize);size.observe(el);
    const theme=new MutationObserver(()=>{if(el.dataset.theme!==(document.documentElement.classList.contains("dark")?"dark":"light"))sync();});theme.observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
    const visibility=new IntersectionObserver(entries=>{intersecting=entries[0]?.isIntersecting??true;sync();});visibility.observe(el);
    reduced.addEventListener("change",sync);
    document.addEventListener("visibilitychange",sync);
    glCanvas.addEventListener("webglcontextlost",contextLost);
    resize();
    return()=>{
      stopped=true;syncRef.current=null;
      if(raf)cancelAnimationFrame(raf);
      size.disconnect();theme.disconnect();visibility.disconnect();
      reduced.removeEventListener("change",sync);
      document.removeEventListener("visibilitychange",sync);
      glCanvas.removeEventListener("webglcontextlost",contextLost);
      const releaseGpu=painter?.kind==="webgl";
      painter?.dispose();
      if(releaseGpu){try{glCanvas.getContext("webgl")?.getExtension("WEBGL_lose_context")?.loseContext();}catch{/* Context already released */}}
      software.width=1;software.height=1;
    };
  },[]);

  return <span ref={root} className={styles.waveScene} data-astro-wave="true" aria-hidden="true">
    <span className={styles.wavePlaceholder}/>
    <canvas ref={gpu} className={styles.waveCanvas} hidden/>
    <canvas ref={cpu} className={styles.waveCanvas} hidden/>
  </span>;
}
