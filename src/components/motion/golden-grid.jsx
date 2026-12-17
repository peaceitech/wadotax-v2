"use client";

import { useEffect, useRef } from "react";
import styles from "./golden-grid.module.css";

// Half the width and height of one diamond, and the life of a ripple in ms.
const dx = 43,
  dy = 25;
const TTL = 940;

/*
 * Isometric background grid with a golden ripple that follows the mouse.
 *
 * Place it first inside a positioned container; it listens to that container.
 * It draws only while a ripple is visible, so it costs nothing at rest.
 * focusX, focusY and focusYNarrow (0 to 1) place the brightest area.
 * With reduced motion the grid stays still.
 */
export function GoldenGrid({
  focusX = 0.5,
  focusY = 0.5,
  focusYNarrow = focusY,
}) {
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    const container = el.parentElement;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let w = 0,
      h = 0,
      frame = 0,
      rows = [],
      pulses = [],
      pointer = null;
    function resize() {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      w = el.clientWidth;
      h = el.clientHeight;
      el.width = Math.round(w * ratio);
      el.height = Math.round(h * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      rows = Array.from({ length: Math.ceil(h / dy) + 5 }, (_, r) =>
        Array.from({ length: Math.ceil(w / (2 * dx)) + 4 }, (_, c) => {
          const x = (2 * c + (r % 2) - 3) * dx,
            y = (r - 2) * dy;
          const nx = (x / w - focusX) / 0.52,
            ny = (y / h - (w < 910 ? focusYNarrow : focusY)) / 0.66;
          return {
            x,
            y,
            v: y,
            base: 0.018 + 0.265 * Math.max(0, 1 - nx * nx - ny * ny),
            lit: 0,
          };
        }),
      );
      draw(performance.now());
    }
    // Each corner is shared, so a wave stays seamless between diamonds.
    function draw(now) {
      cancelAnimationFrame(frame);
      frame = 0;
      pulses = pulses.filter((p) => now - p.t < TTL);
      ctx.clearRect(0, 0, w, h);
      for (const row of rows)
        for (const point of row) {
          const { x, y } = point;
          let offset = 0,
            light = 0;
          for (const p of pulses) {
            const age = Math.max(0, (now - p.t) / TTL);
            const dist = Math.hypot(x - p.x, y - p.y);
            const d = (dist - 220 * age) / 42;
            if (Math.abs(d) > 2.4) continue;
            const crest = Math.exp(-d * d) * (1 - age) ** 1.45;
            light = Math.max(light, crest);
            offset += Math.sin(2.15 * d) * crest * 9;
          }
          if (pointer)
            light = Math.max(
              light,
              Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 160) **
                1.2,
            );
          point.lit = light;
          point.v = y + Math.max(-11, Math.min(11, offset));
        }
      ctx.lineJoin = "round";
      for (let r = 1; r < rows.length - 1; r++) {
        const row = rows[r];
        for (let c = 0; c < row.length - 1; c++) {
          const a = row[c],
            b = rows[r - 1][c + (r % 2)],
            d = row[c + 1],
            e = rows[r + 1][c + (r % 2)];
          const light = (a.lit + b.lit + d.lit + e.lit) * 0.25;
          ctx.beginPath();
          ctx.moveTo(a.x, a.v);
          ctx.lineTo(b.x, b.v);
          ctx.lineTo(d.x, d.v);
          ctx.lineTo(e.x, e.v);
          ctx.closePath();
          if (light > 0.02) {
            ctx.fillStyle =
              "rgba(255,204,0," + Math.min(0.245, light ** 1.6 * 0.42) + ")";
            ctx.fill();
          }
          ctx.lineWidth = 0.58 + light * 0.7;
          ctx.strokeStyle =
            light > 0.085
              ? "rgba(231,176,0," + Math.min(0.81, 0.05 + light * 0.94) + ")"
              : "rgba(160,182,215," + a.base * 0.59 + ")";
          ctx.stroke();
        }
      }
      if (pulses.length) frame = requestAnimationFrame(draw);
    }
    function paint() {
      if (!frame) frame = requestAnimationFrame(draw);
    }
    function move(e) {
      if (media.matches || e.pointerType !== "mouse") return;
      const rect = el.getBoundingClientRect(),
        time = performance.now();
      pointer = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      const last = pulses.at(-1);
      if (
        !last ||
        (time - last.t > 92 &&
          Math.hypot(pointer.x - last.x, pointer.y - last.y) > 23)
      ) {
        pulses.push({ ...pointer, t: time });
      }
      paint();
    }
    function leave() {
      pointer = null;
      if (media.matches) pulses = [];
      paint();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    container.addEventListener("pointermove", move);
    container.addEventListener("pointerleave", leave);
    media.addEventListener("change", leave);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      container.removeEventListener("pointermove", move);
      container.removeEventListener("pointerleave", leave);
      media.removeEventListener("change", leave);
    };
  }, [focusX, focusY, focusYNarrow]);
  return <canvas aria-hidden="true" ref={canvas} className={styles.grid} />;
}
