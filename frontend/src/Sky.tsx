import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Pause, Play } from "lucide-react";
import type { RainLevel } from "./domain";

export type Scene =
  RainLevel | "tomorrow" | "week" | "history" | "models" | "about";
const tall: Scene[] = ["clear", "possible", "likely"];
const stillPreferred = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

// The photograph is decoration. It never carries information on its own.
export function SkyPhoto({
  scene,
  sizes = "100vw",
  eager = false,
}: {
  scene: Scene;
  sizes?: string;
  eager?: boolean;
}) {
  const file = `/sky/${scene}`;
  return (
    <picture key={scene} className="sky-photo">
      {tall.includes(scene) && (
        <source
          media="(max-width: 640px)"
          srcSet={`${file}-tall-s.webp 600w, ${file}-tall.webp 1080w`}
          sizes={sizes}
        />
      )}
      <img
        src={`${file}-s.webp`}
        srcSet={`${file}-s.webp 1422w, ${file}.webp 2560w`}
        sizes={sizes}
        alt=""
        decoding="async"
        fetchPriority={eager ? "high" : "auto"}
      />
    </picture>
  );
}

function Rain() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d");
    if (!context) return;
    let frame = 0;
    let last = 0;
    const drops = Array.from({ length: 90 }, () => ({
      x: Math.random(),
      y: Math.random(),
      z: 0.4 + Math.random() * 0.6,
    }));
    const fit = () => {
      element.width = element.clientWidth;
      element.height = element.clientHeight;
    };
    const draw = (now: number) => {
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      const { width, height } = element;
      context.clearRect(0, 0, width, height);
      context.lineCap = "round";
      for (const drop of drops) {
        drop.y += dt * drop.z * 1.15;
        if (drop.y > 1.05) {
          drop.y = -0.05;
          drop.x = Math.random();
        }
        const length = 26 * drop.z;
        const x = drop.x * width;
        const y = drop.y * height;
        context.strokeStyle = `rgba(225,238,250,${0.32 * drop.z})`;
        context.lineWidth = 1.4 * drop.z;
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x - length * 0.14, y + length);
        context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    const watch = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    fit();
    window.addEventListener("resize", fit);
    watch.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      watch.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return <canvas ref={canvas} className="rain" aria-hidden="true" />;
}

export function Hero({
  scene,
  title,
  description,
  variant = "page",
  children,
}: {
  scene: Scene;
  title: string;
  description?: ReactNode;
  variant?: "page" | "overview" | "about";
  children?: ReactNode;
}) {
  const [moving, setMoving] = useState(() => !stillPreferred());
  const rainy = scene === "likely";
  return (
    <section className={`hero hero-${variant} scene-${scene}`}>
      <div className="sky" aria-hidden="true">
        <SkyPhoto scene={scene} eager />
        {rainy && moving && <Rain />}
      </div>
      <div className="wrap hero-inner">
        <header className="hero-title">
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </header>
        {children}
      </div>
      <p className="photo-note">
        Ảnh trời minh họa
        {rainy && (
          <button
            type="button"
            onClick={() => setMoving(!moving)}
            aria-label={moving ? "Dừng hiệu ứng mưa" : "Bật hiệu ứng mưa"}
          >
            {moving ? <Pause size={14} /> : <Play size={14} />}
          </button>
        )}
      </p>
    </section>
  );
}
