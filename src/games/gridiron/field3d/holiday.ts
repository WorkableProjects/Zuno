/** The holiday or championship ornament painted on the grass, one flat colour like any other field paint. */
export type Ornament = "none" | "pumpkin" | "leaf" | "snowflake" | "clover" | "firework" | "star" | "trophy";

const S = 512;
export function ornamentArt(kind: Ornament, paint: string): HTMLCanvasElement | null {
  if (kind === "none" || !paint) return null;
  const art = document.createElement("canvas");
  art.width = art.height = S;
  const c = art.getContext("2d");
  if (!c) return null;
  c.fillStyle = c.strokeStyle = paint;
  c.lineCap = c.lineJoin = "round";
  c.translate(S / 2, S / 2);
  const cut = (draw: () => void) => {
    c.globalCompositeOperation = "destination-out";
    draw();
    c.globalCompositeOperation = "source-over";
  };
  const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => {
    c.beginPath();
    c.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2);
    c.fill();
  };
  const shape = (pts: number[][]) => {
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
  };
  if (kind === "pumpkin") {
    for (const x of [-120, 0, 120]) oval(x, 35, 100, 150);
    shape([[-22, -100], [-6, -190], [44, -180], [26, -100]]);
    cut(() => {
      shape([[-120, 10], [-50, 10], [-85, -55]]);
      shape([[120, 10], [50, 10], [85, -55]]);
      shape([[-140, 60], [-80, 85], [-50, 60], [0, 90], [50, 60], [80, 85], [140, 60], [80, 145], [0, 160], [-80, 145]]);
    });
  } else if (kind === "leaf") {
    shape([[0, -220], [45, -130], [105, -165], [92, -70], [200, -60], [140, 10], [180, 70], [70, 90], [16, 110], [16, 220], [-16, 220], [-16, 110], [-70, 90], [-180, 70], [-140, 10], [-200, -60], [-92, -70], [-105, -165], [-45, -130]]);
  } else if (kind === "snowflake") {
    c.lineWidth = 30;
    for (let i = 0; i < 6; i++) {
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, -205);
      c.moveTo(-55, -175);
      c.lineTo(0, -120);
      c.lineTo(55, -175);
      c.stroke();
      c.rotate(Math.PI / 3);
    }
  } else if (kind === "clover") {
    for (let i = 0; i < 3; i++) {
      oval(-48, -125, 72, 86, -0.35);
      oval(48, -125, 72, 86, 0.35);
      shape([[-110, -95], [110, -95], [0, 20]]);
      c.rotate((Math.PI * 2) / 3);
    }
    c.lineWidth = 34;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(20, 130, 70, 215);
    c.stroke();
  } else if (kind === "firework") {
    c.lineWidth = 17;
    for (let i = 0; i < 16; i++) {
      const long = i % 2 ? 0.72 : 1;
      c.beginPath();
      c.moveTo(0, -62);
      c.lineTo(0, -170 * long);
      c.stroke();
      oval(0, -215 * long, 17, 17);
      c.rotate(Math.PI / 8);
    }
    shape(Array.from({ length: 10 }, (_, i) => { const r = i % 2 ? 18 : 44; return [Math.sin((i * Math.PI) / 5) * r, -Math.cos((i * Math.PI) / 5) * r]; }));
  } else if (kind === "star") {
    shape(Array.from({ length: 10 }, (_, i) => {
      const r = i % 2 ? 92 : 225;
      return [Math.sin((i * Math.PI) / 5) * r, -Math.cos((i * Math.PI) / 5) * r];
    }));
  } else {
    oval(0, -120, 62, 108, 0.35);
    shape([[-34, -40], [34, -40], [70, 150], [-70, 150]]);
    shape([[-110, 150], [110, 150], [125, 215], [-125, 215]]);
    cut(() => {
      c.lineWidth = 12;
      c.beginPath();
      c.moveTo(-28, -170);
      c.lineTo(28, -76);
      c.stroke();
    });
  }
  return art;
}
