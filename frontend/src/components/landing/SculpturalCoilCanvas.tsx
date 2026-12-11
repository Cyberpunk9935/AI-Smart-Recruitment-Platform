'use client';

import React, { useEffect, useRef } from 'react';
import { MotionValue } from 'motion/react';

interface SculpturalCoilCanvasProps {
  scrollProgress: MotionValue<number>;
}

interface RibPoint {
  cx: number;
  cy: number;
  cz: number;
  tx: number;
  ty: number;
  tz: number;
  twist: number;
  radius: number;
  shade: number;
}

/**
 * Procedural 3D ribbed metallic torus/vortex sculpture driven continuously by scrollYProgress.
 * Renders a glossy monochrome kinetic centerpiece matching the reference editorial aesthetic.
 */
export default function SculpturalCoilCanvas({ scrollProgress }: SculpturalCoilCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0, targetX: 0, targetY: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };
    resize();

    const onPointerMove = (e: PointerEvent) => {
      pointerRef.current.targetX = (e.clientX / Math.max(1, width) - 0.5) * 2;
      pointerRef.current.targetY = (e.clientY / Math.max(1, height) - 0.5) * 2;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    // Ambient monochrome dust motes
    const motes = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 0.7 + (i % 3) * 0.55,
      speed: 0.004 + (i % 5) * 0.002,
      alpha: 0.14 + (i % 4) * 0.08,
    }));

    let rafId = 0;
    let startTime = performance.now();

    const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
    const smoothstep = (edge0: number, edge1: number, x: number) => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    const drawFrame = (now: number) => {
      const elapsed = prefersReducedMotion ? 0 : (now - startTime) * 0.001;
      const p = Math.max(0, Math.min(1, scrollProgress.get()));

      pointerRef.current.x = lerp(pointerRef.current.x, pointerRef.current.targetX, 0.06);
      pointerRef.current.y = lerp(pointerRef.current.y, pointerRef.current.targetY, 0.06);

      ctx.save();
      ctx.scale(dpr, dpr);

      // Deep obsidian backdrop
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, width, height);

      // Subtle diagonal volumetric haze beams (top-center / top-right sheen)
      const beamAlpha = 0.09 + Math.sin(elapsed * 0.4 + p * 3) * 0.015;
      const haze = ctx.createRadialGradient(
        width * (0.55 - p * 0.12),
        height * 0.06,
        20,
        width * 0.5,
        height * 0.45,
        Math.max(width, height) * 0.85
      );
      haze.addColorStop(0, `rgba(255, 255, 255, ${beamAlpha + 0.05})`);
      haze.addColorStop(0.4, 'rgba(190, 196, 210, 0.035)');
      haze.addColorStop(1, 'rgba(5, 5, 7, 0)');
      ctx.fillStyle = haze;
      ctx.fillRect(0, 0, width, height);

      // Diagonal light ray sweep
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const rayGrad = ctx.createLinearGradient(width * 0.15, 0, width * 0.85, height);
      rayGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      rayGrad.addColorStop(0.48, 'rgba(255, 255, 255, 0.045)');
      rayGrad.addColorStop(0.55, 'rgba(220, 226, 238, 0.025)');
      rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = rayGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();

      // Scroll-choreographed sculptural pose keyframes:
      // 0.00-0.25: Hero arch rising from lower center
      // 0.25-0.55: Platform section — sweeps smoothly right
      // 0.55-0.80: Capabilities section — vertical spine centered slightly left/center
      // 0.80-1.00: Closing CTA — expands into central vortex funnel
      const b1 = smoothstep(0.05, 0.3, p);
      const b2 = smoothstep(0.32, 0.62, p);
      const b3 = smoothstep(0.68, 0.94, p);

      const minDim = Math.min(width, height);
      const isCompact = width < 768;

      const centerX =
        width *
        (0.5 +
          b1 * (isCompact ? 0.1 : 0.27) -
          b2 * (isCompact ? 0.12 : 0.28) +
          b3 * 0.01) +
        pointerRef.current.x * 16;

      const centerY =
        height * (0.86 - b1 * 0.34 - b2 * 0.04 + b3 * 0.02) +
        pointerRef.current.y * 10;

      const majorR = minDim * (0.44 - b1 * 0.05 + b2 * 0.04 + b3 * 0.04);
      const minorR = minDim * (0.14 - b1 * 0.02 + b3 * 0.03);

      const rotX = lerp(0.58, 0.25, b1) + b2 * 0.38 - b3 * 0.88 + pointerRef.current.y * 0.08;
      const rotY =
        lerp(0.18, -0.78, b1) +
        b2 * 0.72 +
        b3 * 0.12 +
        elapsed * 0.14 +
        pointerRef.current.x * 0.1;
      const rotZ = lerp(0.08, 0.42, b1) + b2 * 0.95 - b3 * 1.15;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosZ = Math.cos(rotZ);
      const sinZ = Math.sin(rotZ);

      const rotate3D = (x: number, y: number, z: number): [number, number, number] => {
        // Rotate Z
        const x1 = x * cosZ - y * sinZ;
        const y1 = x * sinZ + y * cosZ;
        // Rotate Y
        const x2 = x1 * cosY + z * sinY;
        const z2 = -x1 * sinY + z * cosY;
        // Rotate X
        const y3 = y1 * cosX - z2 * sinX;
        const z3 = y1 * sinX + z2 * cosX;
        return [x2, y3, z3];
      };

      // Build ribbed coil segments along a slightly twisted sculptural torus/helix
      const ribCount = 84;
      const spiralTightness = b3 * 0.34;
      const segments: RibPoint[] = [];

      for (let i = 0; i < ribCount; i++) {
        const u = (i / ribCount) * Math.PI * 2;
        const radialMod = 1 + spiralTightness * Math.sin(u * 2 + elapsed * 0.6);
        const zWave = Math.sin(u * 2 - p * Math.PI * 2) * minorR * (0.45 + b2 * 0.55);

        const rawX = Math.cos(u) * majorR * radialMod;
        const rawY = Math.sin(u) * majorR * (0.94 + b3 * 0.12);
        const rawZ = zWave;

        // Tangent along curve
        const du = 0.02;
        const u2 = u + du;
        const txRaw = Math.cos(u2) * majorR * radialMod - rawX;
        const tyRaw = Math.sin(u2) * majorR * (0.94 + b3 * 0.12) - rawY;
        const tzRaw =
          Math.sin(u2 * 2 - p * Math.PI * 2) * minorR * (0.45 + b2 * 0.55) - rawZ;

        const [cx, cy, cz] = rotate3D(rawX, rawY, rawZ);
        const [tx, ty, tz] = rotate3D(txRaw, tyRaw, tzRaw);

        // Specular highlight direction (top-right rim light like reference)
        const len = Math.hypot(cx, cy, cz) || 1;
        const nx = cx / len;
        const ny = cy / len;
        const nz = cz / len;
        const keyLight = Math.max(0, nx * 0.42 + ny * -0.78 + nz * 0.45);
        const rimLight = Math.pow(Math.max(0, 1 - Math.abs(nz)), 2) * 0.35;

        segments.push({
          cx,
          cy,
          cz,
          tx,
          ty,
          tz,
          twist: u * 3 + elapsed * 0.7,
          radius: minorR * (0.86 + 0.16 * Math.cos(u * 2 + p * 4)),
          shade: Math.min(1, 0.12 + Math.pow(keyLight, 2.2) * 0.85 + rimLight),
        });
      }

      // Painter's depth sort (back-to-front)
      segments.sort((a, b) => a.cz - b.cz);

      const fov = minDim * 2.2;

      for (const seg of segments) {
        const depthScale = fov / Math.max(120, fov - seg.cz);
        const sx = centerX + seg.cx * depthScale;
        const sy = centerY + seg.cy * depthScale;
        const r = seg.radius * depthScale;

        // Cull far offscreen ribs for perf
        if (sx < -r * 2 || sx > width + r * 2 || sy < -r * 2 || sy > height + r * 2) {
          continue;
        }

        const angle = Math.atan2(seg.ty, seg.tx) + Math.PI * 0.5;
        const tiltRatio = 0.24 + 0.26 * Math.abs(Math.sin(seg.twist));

        const depthFade = Math.max(0.18, Math.min(1, (seg.cz + majorR) / (majorR * 1.9)));
        const highlight = Math.round((24 + seg.shade * 218) * depthFade);
        const midTone = Math.round((12 + seg.shade * 88) * depthFade);
        const edgeDark = Math.round(6 + seg.shade * 18);

        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(angle);

        // Metallic rib body
        const grad = ctx.createLinearGradient(-r, -r * tiltRatio, r, r * tiltRatio);
        grad.addColorStop(0, `rgb(${edgeDark}, ${edgeDark}, ${edgeDark + 2})`);
        grad.addColorStop(0.32, `rgb(${midTone}, ${midTone}, ${midTone + 4})`);
        grad.addColorStop(0.54, `rgb(${highlight}, ${highlight}, ${Math.min(255, highlight + 8)})`);
        grad.addColorStop(0.75, `rgb(${midTone}, ${midTone}, ${midTone + 4})`);
        grad.addColorStop(1, `rgb(${edgeDark}, ${edgeDark}, ${edgeDark + 2})`);

        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(6, r), Math.max(3, r * tiltRatio), 0, 0, Math.PI * 2);
        ctx.fillStyle = grad;
        ctx.fill();

        // Sharp silver-chrome rim highlight
        ctx.lineWidth = Math.max(0.65, depthScale * 1.05);
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.08 + seg.shade * 0.42) * depthFade})`;
        ctx.stroke();

        ctx.restore();
      }

      // Closing section luminous halo orb behind CTA (frame_008)
      if (b3 > 0.05) {
        const orbR = minDim * 0.095 * b3;
        const orbY = height * 0.55;
        const orbGrad = ctx.createRadialGradient(
          width * 0.5,
          orbY - orbR * 0.15,
          2,
          width * 0.5,
          orbY,
          orbR * 1.6
        );
        orbGrad.addColorStop(0, `rgba(255, 255, 255, ${0.42 * b3})`);
        orbGrad.addColorStop(0.45, `rgba(180, 190, 210, ${0.14 * b3})`);
        orbGrad.addColorStop(1, 'rgba(5, 5, 7, 0)');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(width * 0.5, orbY, orbR * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Drifting ambient motes
      for (const m of motes) {
        const mx = ((m.x + elapsed * m.speed * 0.5) % 1) * width;
        const my = ((m.y - elapsed * m.speed - p * 0.3 + 2) % 1) * height;
        ctx.fillStyle = `rgba(255, 255, 255, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(mx, my, m.r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    };
  }, [scrollProgress]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none select-none"
    />
  );
}
