"use client";

import { useEffect, useRef, useState } from "react";
import { watchDepthSlot } from "./depthSlots";
import { prefersReducedMotion } from "./flipMotion";

const VERT = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uImage;
uniform sampler2D uDepth;
uniform vec2 uTilt;
uniform float uStrength;

float depthAt(vec2 uv) {
  return texture2D(uDepth, clamp(uv, 0.001, 0.999)).r;
}

void main() {
  vec2 uv = vUv;
  float near = depthAt(uv);
  vec2 offset = uTilt * (near - 0.18) * uStrength;
  float refined = depthAt(uv - offset);
  offset = uTilt * (refined - 0.18) * uStrength;
  vec2 sampleUv = clamp(uv - offset, 0.001, 0.999);
  gl_FragColor = texture2D(uImage, sampleUv);
}
`;

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function loadTexture(gl: WebGLRenderingContext, url: string) {
  return new Promise<WebGLTexture>((resolve, reject) => {
    const image = new Image();
    image.decoding = "async";
    image.onload = () => {
      const texture = gl.createTexture();
      if (!texture) {
        reject(new Error("texture"));
        return;
      }
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      resolve(texture);
    };
    image.onerror = () => reject(new Error("image"));
    image.src = url;
  });
}

function DepthCanvas({ src, depthSrc }: { src: string; depthSrc: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const root = canvas?.closest(".ic-flip");
    if (!canvas || !(root instanceof HTMLElement) || prefersReducedMotion()) return;

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      premultipliedAlpha: false,
    });
    if (!gl) return;

    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "aPos");
    const uImage = gl.getUniformLocation(program, "uImage");
    const uDepth = gl.getUniformLocation(program, "uDepth");
    const uTilt = gl.getUniformLocation(program, "uTilt");
    const uStrength = gl.getUniformLocation(program, "uStrength");

    let dead = false;
    let raf = 0;
    let imageTex: WebGLTexture | null = null;
    let depthTex: WebGLTexture | null = null;
    let lastTilt = "";

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      if (!imageTex || !depthTex) return;
      resize();
      const sx = Number.parseFloat(root.style.getPropertyValue("--sx")) || 0;
      const sy = Number.parseFloat(root.style.getPropertyValue("--sy")) || 0;
      const key = `${sx.toFixed(3)}:${sy.toFixed(3)}:${canvas.width}x${canvas.height}`;
      if (key === lastTilt && canvas.dataset.drawn === "1") return;
      lastTilt = key;
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, imageTex);
      gl.uniform1i(uImage, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, depthTex);
      gl.uniform1i(uDepth, 1);
      gl.uniform2f(uTilt, sx, -sy);
      gl.uniform1f(uStrength, 0.038);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      canvas.dataset.drawn = "1";
      root.dataset.depthReady = "";
    };

    const tick = () => {
      if (dead) return;
      draw();
      raf = requestAnimationFrame(tick);
    };

    const observer = new ResizeObserver(() => {
      lastTilt = "";
      canvas.dataset.drawn = "";
    });
    observer.observe(canvas);

    Promise.all([loadTexture(gl, src), loadTexture(gl, depthSrc)])
      .then(([image, depth]) => {
        if (dead) {
          gl.deleteTexture(image);
          gl.deleteTexture(depth);
          return;
        }
        imageTex = image;
        depthTex = depth;
        tick();
      })
      .catch(() => {
        /* Остаётся обычная картинка. */
      });

    return () => {
      dead = true;
      if (raf) cancelAnimationFrame(raf);
      observer.disconnect();
      delete root.dataset.depthReady;
      if (imageTex) gl.deleteTexture(imageTex);
      if (depthTex) gl.deleteTexture(depthTex);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [src, depthSrc]);

  return <canvas ref={canvasRef} className="ic-flip__depth" aria-hidden />;
}

/** Лицо карточки с параллаксом по карте глубины. Фон остаётся дальше, персонаж выходит вперёд. */
export function DepthFace({ src, depthSrc }: { src: string; depthSrc: string }) {
  const hostRef = useRef<HTMLSpanElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    const root = host?.closest(".ic-flip");
    if (!(root instanceof HTMLElement) || prefersReducedMotion()) return;
    return watchDepthSlot(root, setLive);
  }, []);

  return (
    <span ref={hostRef} className="ic-flip__depth-host" aria-hidden>
      {live ? <DepthCanvas src={src} depthSrc={depthSrc} /> : null}
    </span>
  );
}
