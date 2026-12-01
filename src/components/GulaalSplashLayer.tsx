"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

export interface GulaalSplashHandle {
  burstAt: (clientX: number, clientY: number) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  isPuff: boolean;
}

const GULAAL_COLORS = [
  "#C2185B", // Gulaal magenta
  "#EC4899", // Bright gulabi
  "#F59E0B", // Haldi saffron
  "#16A34A", // Abir green
  "#FFF4E6", // Warm cream
] as const;

const MAX_PARTICLES = 150;

export const GulaalSplashLayer = forwardRef<GulaalSplashHandle>(
  function GulaalSplashLayer(_, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const particlesRef = useRef<Particle[]>([]);
    const rafIdRef = useRef<number | null>(null);
    const sizeRef = useRef<{ width: number; height: number }>({
      width: 0,
      height: 0,
    });

    const step = useCallback(() => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafIdRef.current = null;
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafIdRef.current = null;
        return;
      }

      const { width, height } = sizeRef.current;
      ctx.clearRect(0, 0, width, height);

      const next: Particle[] = [];
      for (const p of particlesRef.current) {
        p.life += 1;
        if (p.life >= p.maxLife) continue;

        p.x += p.vx;
        p.y += p.vy;
        p.vx *= p.isPuff ? 0.9 : 0.92;
        p.vy *= p.isPuff ? 0.9 : 0.92;
        p.vy += p.isPuff ? 0.015 : 0.05;
        if (p.isPuff) {
          p.radius += 0.45;
        }

        const progress = p.life / p.maxLife;
        const opacity = p.alpha * (1 - progress) * (1 - progress * 0.4);

        ctx.globalAlpha = Math.max(0, opacity);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();

        next.push(p);
      }

      ctx.globalAlpha = 1;
      particlesRef.current = next;

      if (next.length > 0) {
        rafIdRef.current = window.requestAnimationFrame(step);
      } else {
        rafIdRef.current = null;
      }
    }, []);

    const spawnParticles = useCallback(
      (x: number, y: number) => {
        if (
          typeof window !== "undefined" &&
          window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ) {
          return;
        }

        const primaryColor =
          GULAAL_COLORS[Math.floor(Math.random() * 4)]; // bias toward vivid pigment
        const secondaryColor =
          GULAAL_COLORS[Math.floor(Math.random() * GULAAL_COLORS.length)];

        const created: Particle[] = [];

        // Soft powder puffs
        for (let i = 0; i < 5; i += 1) {
          const angle = (Math.PI * 2 * i) / 5 + (Math.random() - 0.5) * 0.7;
          const speed = 1.2 + Math.random() * 2.2;
          created.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.4,
            radius: 7 + Math.random() * 6,
            color: i % 2 === 0 ? primaryColor : secondaryColor,
            alpha: 0.28,
            life: 0,
            maxLife: 32 + Math.floor(Math.random() * 12),
            isPuff: true,
          });
        }

        // Crisp pigment flecks
        for (let i = 0; i < 16; i += 1) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.8 + Math.random() * 4.4;
          const color =
            i < 9
              ? primaryColor
              : i < 14
                ? secondaryColor
                : GULAAL_COLORS[Math.floor(Math.random() * GULAAL_COLORS.length)];
          created.push({
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.8,
            radius: 1.6 + Math.random() * 2.4,
            color,
            alpha: 0.85,
            life: 0,
            maxLife: 26 + Math.floor(Math.random() * 16),
            isPuff: false,
          });
        }

        const combined = [...particlesRef.current, ...created];
        particlesRef.current =
          combined.length > MAX_PARTICLES
            ? combined.slice(combined.length - MAX_PARTICLES)
            : combined;

        if (rafIdRef.current === null) {
          rafIdRef.current = window.requestAnimationFrame(step);
        }
      },
      [step]
    );

    useImperativeHandle(
      ref,
      () => ({
        burstAt(clientX: number, clientY: number) {
          const canvas = canvasRef.current;
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          spawnParticles(clientX - rect.left, clientY - rect.top);
        },
      }),
      [spawnParticles]
    );

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const resize = () => {
        const rect = canvas.getBoundingClientRect();
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        sizeRef.current = { width: rect.width, height: rect.height };
        canvas.width = Math.max(1, Math.round(rect.width * dpr));
        canvas.height = Math.max(1, Math.round(rect.height * dpr));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
      };

      resize();
      const observer = new ResizeObserver(resize);
      observer.observe(canvas);

      return () => {
        observer.disconnect();
        if (rafIdRef.current !== null) {
          window.cancelAnimationFrame(rafIdRef.current);
          rafIdRef.current = null;
        }
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[15] h-full w-full"
      />
    );
  }
);
