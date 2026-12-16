import { useId } from "react";
import { cn } from "cn";
import styles from "./layer-stack.module.css";

/*
 * Five isometric layers topped by the raised WadoTax W, with two orbits and
 * four floating icons. Decorative: the parent supplies controls and text.
 *
 * open: spread the layers apart.  step: the highlighted layer, 0 at the top.
 *
 * Everything shares one 1000 x 850 coordinate space, split into sheets. Each
 * continuous animation moves a whole sheet with a CSS transform, so browsers
 * can run it on the compositor without repainting the blurred artwork.
 *
 * Adapted from the approved WadoTax_Welcome design.
 */
const ISO_X = 0.866;
const ISO_Y = 0.5;

const CX = 500;
const CY = 500;

const project = (x, y, cx = CX, cy = CY) => {
  return [cx + (x - y) * ISO_X, cy + (x + y) * ISO_Y];
};

// Rounded square in plane coordinates, walked once around.
const footprint = (half, radius, steps = 14) => {
  const r = Math.min(radius, half);
  const c = half - r;

  const corners = [
    [c, c, 0],
    [-c, c, 90],
    [-c, -c, 180],
    [c, -c, 270],
  ];

  const pts = [];

  for (const [ox, oy, start] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = ((start + (90 * i) / steps) * Math.PI) / 180;

      pts.push([ox + r * Math.cos(a), oy + r * Math.sin(a)]);
    }
  }

  return pts;
};

const toPath = (pts) =>
  `M${pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L")}Z`;

const topPath = (slab, inset = 0, cx = CX, dy = 0) => {
  const half = slab.half - inset;
  const radius = Math.max(slab.radius - inset, 1);

  return toPath(
    footprint(half, radius).map(([x, y]) => project(x, y, cx, slab.top + dy)),
  );
};

// A vertically extruded convex shape is the convex hull of its top and bottom outlines.
const hull = (points) => {
  const pts = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

  const build = (list) => {
    const out = [];

    for (const p of list) {
      while (
        out.length >= 2 &&
        cross(out[out.length - 2], out[out.length - 1], p) <= 0
      )
        out.pop();
      out.push(p);
    }

    out.pop();

    return out;
  };

  return [...build(pts), ...build([...pts].reverse())];
};

const bodyPath = (slab, inset = 0) => {
  const half = slab.half - inset;
  const radius = Math.max(slab.radius - inset, 1);
  const outline = footprint(half, radius);
  const upper = outline.map(([x, y]) => project(x, y, CX, slab.top));
  const lower = outline.map(([x, y]) =>
    project(x, y, CX, slab.top + slab.depth),
  );

  return toPath(hull([...upper, ...lower]));
};

// A point on one of the two visible side faces. u runs along the face, v down its thickness.
const facePoint = (slab, side, u, v) => {
  const { half, top, depth } = slab;

  if (side === "left") {
    const [x, y] = project(-half + 2 * half * u, half, CX, top);

    return [x, y + depth * v];
  }

  const [x, y] = project(half, half - 2 * half * u, CX, top);

  return [x, y + depth * v];
};

const palette = {
  porcelain: ["#fefeff", "#f5f8fe", "#dae3f2"],
  rim: ["#e0e7f2", "#f7f9fd", "#e1e8f4", "#bbc8db", "#a1b1cb", "#ebf0fa"],
  navy: ["#405984", "#192e55", "#0c1b38"],
  dark: ["#172c51", "#263b62", "#172c52", "#0a1731", "#070f22", "#213657"],
  gold: ["#fff29c", "#ffdc29", "#ffcc00"],
  edge: ["#ffcd1a", "#ffeb86", "#ffc400", "#e89305", "#efa413", "#fff288"],
};
const plates = [
  { top: 535, half: 179, radius: 43, depth: 32 },
  { top: 491, half: 166, radius: 42, depth: 28 },
  { top: 442, half: 169, radius: 42, depth: 30 },
  { top: 400, half: 157, radius: 40, depth: 23 },
  { top: 350, half: 165, radius: 43, depth: 40 },
];
const coin =
  "M-118 -60 L-71 -60 L-46 10 L-20 -60 H19 L45 10 L70 -60 H115 L67 60 H26 L-1 -6 L-28 60 H-70 Z";

// Layer outlines never change, so they are calculated once.
const fixed = (point) => point.map((value) => value.toFixed(2));
const shapes = plates.map((slab) => ({
  shadow: topPath(slab, 2, 500, slab.depth + 9),
  halo: bodyPath(slab, -6),
  body: bodyPath(slab),
  top: topPath(slab),
  inner: topPath(slab, 8),
  shine: topPath(slab, 11),
  dots: [0.24, 0.32, 0.4].map((u) => fixed(facePoint(slab, "left", u, 0.53))),
  slot: fixed(facePoint(slab, "right", 0.62, 0.5)).join(" "),
}));
const groundShadow = topPath(plates[0], -6, 500, 94);
const orbits = [383, 485];
const tiles = [
  [178, 240, -10],
  [789, 195, 10],
  [853, 607, 9],
  [234, 688, -9],
];
// Room around a tile for its shadow: x, y, width, height.
const tileBox = [-130, -110, 260, 260];

function Tile({ x, y, kind, angle, url }) {
  const marks = [
    <g key="a">
      <path
        d="M-32 -19Q-32 -31 -19 -31H18Q32 -31 32 -17V7Q32 22 17 22H-4L-23 35V21Q-32 20 -32 7Z"
        fill="#112749"
      />
      {[-15, 0, 15].map((x) => (
        <circle key={x} cx={x} cy="-4" r="4.5" fill="#ffda2b" />
      ))}
    </g>,
    <g key="b">
      <path
        d="M-35 -19Q-35 -26 -28 -26H-10L1 -16H27Q34 -16 34 -8V20H-35Z"
        fill="#102344"
      />
      <rect x="-28" y="-10" width="55" height="25" rx="3" fill="white" />
      <path
        d="M-37 -2Q-38 -6 -31 -6H32Q39 -6 38 0L34 24Q33 28 28 28H-27Q-33 28 -34 24Z"
        fill={url("gold")}
        stroke="#e6b800"
        strokeWidth="1.5"
      />
    </g>,
    <g key="c">
      <path
        d="M0 -37Q13 -26 31 -23V-3Q31 21 0 36Q-31 21 -31 -3V-23Q-13 -26 0 -37Z"
        fill={url("navy")}
      />
      <path
        d="M-13 -2L-3 9L14 -10"
        fill="none"
        stroke="#ffd41d"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>,
    <g key="d">
      <path
        d="M-23 -31H8L24 -15V31H-23Z"
        fill="#fff"
        stroke="#0c1b38"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M7 -31V-14H24M-12 -2H12M-12 9H4"
        fill="none"
        stroke="#0c1b38"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="20" cy="23" r="17" fill="#ffcc00" />
      <path
        d="M13 23l5 5 10 -11"
        stroke="#0c1b38"
        fill="none"
        strokeWidth="4"
      />
    </g>,
  ];
  const [left, top, width, height] = tileBox;
  return (
    <div
      className={styles.tile}
      style={{
        left: (x + left) / 10 + "%",
        top: (y + top) / 8.5 + "%",
        width: width / 10 + "%",
        rotate: angle + "deg",
        transformOrigin:
          (-left / width) * 100 + "% " + (-top / height) * 100 + "%",
      }}
    >
      <svg
        className={styles.drift}
        style={{ animationDelay: -kind * 1.45 + "s" }}
        viewBox={tileBox.join(" ")}
      >
        <rect
          x="-56"
          y="-35"
          width="114"
          height="114"
          rx="33"
          fill="#2c466e"
          opacity=".18"
          filter={url("blur")}
        />
        <rect
          x="-56"
          y="-50"
          width="112"
          height="112"
          rx="29"
          fill={url("rim")}
          stroke="#bac7db"
        />
        <rect
          x="-56"
          y="-56"
          width="112"
          height="112"
          rx="29"
          fill={url("porcelain")}
          stroke="#d4dfee"
        />
        <rect
          x="-53"
          y="-53"
          width="106"
          height="106"
          rx="26"
          stroke="#fff"
          strokeWidth="3"
          fill="none"
        />
        {marks[kind]}
      </svg>
    </div>
  );
}

export function LayerStack({ open = false, step = 0, className }) {
  const id = "stack" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const url = (n) => "url(#" + id + n + ")";
  return (
    <div
      aria-hidden="true"
      data-open={open}
      className={cn(styles.stack, className)}
    >
      <div className={styles.rings}>
        <svg className={styles.sheet} viewBox="0 0 1000 850">
          <defs>
            {Object.entries(palette).map(([key, colors]) => (
              <linearGradient
                key={key}
                id={id + key}
                x1="0"
                y1="0"
                x2="1"
                y2={colors.length === 3 ? "1" : "0"}
              >
                {colors.map((v, i) => (
                  <stop
                    key={i}
                    stopColor={v}
                    offset={
                      colors.length === 3
                        ? [0, 0.57, 1][i]
                        : [0, 0.21, 0.464, 0.518, 0.77, 1][i]
                    }
                  />
                ))}
              </linearGradient>
            ))}
            {["blur", "soft", "glow"].map((k, i) => (
              <filter
                key={k}
                id={id + k}
                x="-50%"
                y="-80%"
                width="200%"
                height="260%"
              >
                <feGaussianBlur stdDeviation={[18, 5, 10][i]} />
              </filter>
            ))}
          </defs>
          {orbits.map((r, i) => (
            <ellipse
              key={r}
              cx="500"
              cy="456"
              rx={r}
              ry={r * 0.57}
              stroke="#b7c6de"
              strokeWidth="1.5"
              strokeDasharray={i ? undefined : "6 7"}
              fill="none"
            />
          ))}
          {[
            [89, 381],
            [879, 534],
            [226, 664],
            [710, 214],
            [425, 125],
            [585, 769],
            [146, 553],
            [887, 360],
            [729, 714],
          ].map(([x, y]) => (
            <path
              key={x}
              d={"M" + x + " " + y + "h16m-8 -8v16"}
              stroke="#9baccc"
              strokeWidth="2"
            />
          ))}
        </svg>
        {orbits.map((r, i) => (
          <div key={r} className={styles.plane}>
            <svg
              data-orbit={i ? "outer" : "inner"}
              className={i ? styles.spin : styles.reverse}
              viewBox="-500 -500 1000 1000"
            >
              {[0, 75, 142, 212, 286].map((a, k) => (
                <circle
                  key={a}
                  transform={"rotate(" + a + ")"}
                  cx={r}
                  r={k % 2 ? 10 : 7}
                  fill={k % 2 ? "#ffcc00" : "#8fa6c9"}
                />
              ))}
            </svg>
          </div>
        ))}
      </div>
      <svg className={styles.sheet} viewBox="0 0 1000 850">
        <path
          d={groundShadow}
          filter={url("blur")}
          fill="#465b88"
          opacity={open ? 0.1 : 0.24}
        />
      </svg>
      <svg className={cn(styles.sheet, styles.float)} viewBox="0 0 1000 850">
        {plates.map((slab, i) => {
          const shape = shapes[i];
          const lit = open && step === 4 - i;
          const dark = i === 2 && !lit;
          const golden = open ? lit : i === 3;
          const transform = open
            ? `translate(500px, ${740 - i * 156}px) scale(0.67) translate(-500px, -${slab.top}px)`
            : "none";
          return (
            <g
              key={slab.top}
              data-layer={5 - i}
              data-lit={lit}
              className={styles.layer}
              style={{ transform }}
            >
              <path
                d={shape.shadow}
                opacity=".3"
                fill="#122744"
                filter={url("glow")}
              />
              {golden && (
                <path
                  d={shape.halo}
                  fill="#ffcf00"
                  opacity=".6"
                  filter={url("glow")}
                />
              )}
              <path
                d={shape.body}
                fill={url(golden ? "edge" : dark ? "dark" : "rim")}
                stroke={golden ? "#e5b318" : dark ? "#122340" : "#b0bed6"}
                strokeWidth="1.5"
              />
              <path
                d={shape.top}
                fill={url(golden ? "gold" : dark ? "navy" : "porcelain")}
                stroke={dark ? "#405b83" : "#ffffff"}
                strokeWidth="3"
              />
              <path
                d={shape.inner}
                stroke={golden ? "#ffe260" : dark ? "#6582a8" : "#b7c6db"}
                fill="none"
                strokeWidth="1.5"
              />
              {i === 4 && (
                <>
                  <path
                    d={shape.shine}
                    stroke="white"
                    fill="none"
                    strokeWidth="2"
                  />
                  <g transform={"translate(500 " + slab.top + ") scale(1 .80)"}>
                    <path
                      d={coin}
                      transform="translate(2 7)"
                      fill="#0c1b38"
                      opacity=".35"
                      filter={url("soft")}
                    />
                    {Array.from({ length: 13 }, (_, j) => (
                      <path
                        key={j}
                        d={coin}
                        transform={"translate(0 " + -j + ")"}
                        fill={j === 12 ? url("navy") : url("dark")}
                      />
                    ))}
                    <path
                      d="M-2 -72L27 -104L62 -104L33 -72Z"
                      fill={lit ? "white" : "#ffcc00"}
                    />
                  </g>
                </>
              )}
              {shape.dots.map(([x, y]) => {
                return (
                  <circle
                    key={x}
                    cx={x}
                    cy={y}
                    r="3.3"
                    fill={dark ? "#ffd41d" : golden ? "#b48109" : "#93a7c3"}
                  />
                );
              })}
              {i !== 3 && (
                <g transform={`translate(${shape.slot}) skewY(-30)`}>
                  <rect
                    width="52"
                    height="5"
                    rx="2.5"
                    fill={dark ? "#ffcc00" : "#8399b7"}
                  />
                </g>
              )}
            </g>
          );
        })}
      </svg>
      <div className={styles.tiles}>
        {tiles.map(([x, y, angle], i) => (
          <Tile key={x} x={x} y={y} angle={angle} kind={i} url={url} />
        ))}
      </div>
      <svg className={cn(styles.sheet, styles.links)} viewBox="0 0 1000 850">
        {Array.from({ length: 5 }, (_, i) => {
          const y = 128 + 156 * i,
            right = i % 2;
          return (
            <g
              key={i}
              stroke={step === i ? "#cf9900" : "#91a4c5"}
              strokeWidth="2.5"
              fill="#fff"
            >
              <path
                d={
                  "M" +
                  (right ? 642 : 358) +
                  " " +
                  y +
                  "h" +
                  (right ? 100 : -100)
                }
              />
              <circle cx={right ? 642 : 358} cy={y} r="7" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
