import type { CSSProperties } from "react";
import "./coldaisleVista.css";

interface Props {
  /** Compact caption for the title overlay. */
  caption?: boolean;
  /** Era 1..10 adjusts leading sun/accent tint slightly. */
  era?: number;
  className?: string;
}

/**
 * Daylight diorama illustration of Cold Aisle's Era 1 machine room.
 * Serves as both the Zuno home-screen scene source (for bake-scenes.mjs) and
 * the playable backdrop when WebGL2 is unavailable.
 */
export function ColdAisleVista({ caption = false, era = 1, className = "" }: Props) {
  const warm = era >= 5 ? "#E8C39E" : era >= 3 ? "#D7E8F6" : "#FFF2D6";
  return (
    <div
      className={`ca-vista ${className}`}
      data-era={era}
      style={{ "--ca-sun-tint": warm } as CSSProperties}
      aria-hidden="true"
    >
      <svg className="ca-v-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="ca-v-wall-l" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ECE9E0" />
            <stop offset="100%" stopColor="#D3D9DC" />
          </linearGradient>
          <linearGradient id="ca-v-wall-r" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E1E6E9" />
            <stop offset="100%" stopColor="#C4CCD1" />
          </linearGradient>
          <linearGradient id="ca-v-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8EC5F0" />
            <stop offset="65%" stopColor="#D6ECFA" />
            <stop offset="100%" stopColor="#FFF5DF" />
          </linearGradient>
          <linearGradient id="ca-v-beam" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={warm} stopOpacity="0.44" />
            <stop offset="70%" stopColor={warm} stopOpacity="0.14" />
            <stop offset="100%" stopColor={warm} stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ca-v-floor" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E8ECEE" />
            <stop offset="55%" stopColor="#DCE3E6" />
            <stop offset="100%" stopColor="#C9D2D6" />
          </linearGradient>
          <linearGradient id="ca-v-desk" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D7C3A5" />
            <stop offset="100%" stopColor="#B89B75" />
          </linearGradient>
          <linearGradient id="ca-v-tower-f" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F5F2EA" />
            <stop offset="100%" stopColor="#DCD6C9" />
          </linearGradient>
          <linearGradient id="ca-v-tower-s" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#C8C4BA" />
            <stop offset="100%" stopColor="#9FA2A3" />
          </linearGradient>
        </defs>

        {/* Backdrop sky edge outside the diorama slab */}
        <rect width="1600" height="900" fill="#CFD8DD" />

        {/* Isometric machine room walls */}
        <polygon className="ca-v-far" points="160,120 820,40 820,510 160,650" fill="url(#ca-v-wall-l)" />
        <polygon className="ca-v-far" points="820,40 1480,170 1480,680 820,510" fill="url(#ca-v-wall-r)" />

        {/* High window in left wall */}
        <g className="ca-v-window">
          <polygon points="295,180 650,136 650,330 295,388" fill="#8C979E" />
          <polygon points="310,192 638,150 638,320 310,374" fill="url(#ca-v-sky)" />
          {/* Mullions */}
          <line x1="474" y1="170" x2="474" y2="348" stroke="#ECE9E0" strokeWidth="10" />
          <line x1="308" y1="286" x2="640" y2="234" stroke="#ECE9E0" strokeWidth="8" />
          {/* Window sill */}
          <polygon points="288,386 658,326 672,334 300,398" fill="#F5F2EA" />
        </g>

        {/* Pale vinyl floor plane */}
        <polygon className="ca-v-floor" points="820,510 1480,680 820,895 160,650" fill="url(#ca-v-floor)" />

        {/* Floor tile grid */}
        <g stroke="#B8C3C9" strokeWidth="1.6" opacity="0.72">
          <line x1="710" y1="533" x2="1370" y2="716" />
          <line x1="600" y1="556" x2="1260" y2="752" />
          <line x1="490" y1="580" x2="1150" y2="788" />
          <line x1="380" y1="603" x2="1040" y2="824" />
          <line x1="270" y1="626" x2="930" y2="860" />

          <line x1="930" y1="538" x2="270" y2="687" />
          <line x1="1040" y1="567" x2="380" y2="724" />
          <line x1="1150" y1="595" x2="490" y2="762" />
          <line x1="1260" y1="623" x2="600" y2="799" />
          <line x1="1370" y1="652" x2="710" y2="836" />
        </g>

        {/* Empty expansion plot markings on the floor */}
        <g className="ca-v-plots" fill="none" strokeWidth="3" strokeDasharray="10 8">
          <polygon points="1030,606 1210,654 1110,694 930,646" stroke="#2F7FD1" strokeOpacity="0.6" />
          <polygon points="430,644 610,604 710,644 530,688" stroke="#B8743A" strokeOpacity="0.55" />
          <polygon points="735,738 925,686 1045,728 855,786" stroke="#2F7FD1" strokeOpacity="0.45" />
        </g>

        {/* Baseboard trim */}
        <polyline points="160,650 820,510 1480,680" fill="none" stroke="#99A5AC" strokeWidth="10" strokeLinejoin="round" />

        {/* Wall pegboard, checklist note and conduit */}
        <g className="ca-v-conduit">
          <polygon points="945,195 1175,245 1175,390 945,334" fill="#ECE8DF" stroke="#9DA6AA" strokeWidth="3" />
          <g fill="#4A5862" opacity="0.7">
            {[0, 1, 2, 3, 4, 5].flatMap((cx) =>
              [0, 1, 2, 3].map((ry) => (
                <circle key={`${cx}-${ry}`} cx={975 + cx * 34} cy={226 + cx * 7 + ry * 32} r="2.6" />
              )),
            )}
          </g>
          <polygon points="992,226 1054,240 1054,322 992,307" fill="#F5F2EA" stroke="#B6AFA0" strokeWidth="1.5" />
          <line x1="1002" y1="248" x2="1044" y2="257" stroke="#15222B" strokeWidth="2" />
          <line x1="1002" y1="264" x2="1038" y2="272" stroke="#5A666E" strokeWidth="1.5" />
          <line x1="1002" y1="278" x2="1040" y2="286" stroke="#5A666E" strokeWidth="1.5" />
          <line x1="945" y1="450" x2="1480" y2="578" stroke="#B8743A" strokeWidth="6" />
          <line x1="945" y1="464" x2="1480" y2="594" stroke="#2F7FD1" strokeWidth="4" />
        </g>

        {/* Soft sunlight patch on floor */}
        <polygon className="ca-v-sunpatch" points="355,606 720,528 960,618 590,710" fill={warm} opacity="0.28" />

        {/* Hero workbench desk */}
        <g className="ca-v-desk">
          {/* Contact shadow */}
          <polygon points="560,628 870,564 1030,622 720,692" fill="#15222B" opacity="0.14" />
          {/* Steel legs */}
          <rect x="615" y="540" width="16" height="106" fill="#384854" />
          <rect x="820" y="492" width="16" height="100" fill="#2A3741" />
          <rect x="960" y="540" width="16" height="96" fill="#2A3741" />
          <rect x="756" y="592" width="18" height="104" fill="#465866" />
          {/* Wooden tabletop */}
          <polygon points="590,526 838,472 992,528 748,588" fill="url(#ca-v-desk)" stroke="#8A6E4D" strokeWidth="2.5" />
          <polygon points="590,526 748,588 748,608 590,544" fill="#9A7D5B" />
          <polygon points="748,588 992,528 992,548 748,608" fill="#7D6447" />
        </g>

        {/* Hero first server tower (with copper handle and label) */}
        <g className="ca-v-hero">
          <polygon points="658,528 760,504 826,530 724,556" fill="#15222B" opacity="0.18" />
          {/* Front face */}
          <polygon points="668,364 748,388 748,536 668,510" fill="url(#ca-v-tower-f)" stroke="#8B8E8D" strokeWidth="2" />
          {/* Side face */}
          <polygon points="748,388 814,370 814,516 748,536" fill="url(#ca-v-tower-s)" stroke="#757B7F" strokeWidth="2" />
          {/* Top face */}
          <polygon points="668,364 736,348 814,370 748,388" fill="#F8F6F0" stroke="#9B9E9D" strokeWidth="2" />
          {/* Copper handle on top */}
          <path d="M718,364 L718,342 L768,356 L768,376" fill="none" stroke="#B8743A" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M718,364 L718,342 L768,356 L768,376" fill="none" stroke="#D89A60" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {/* Hand-written label tape */}
          <polygon points="679,386 734,402 734,420 679,404" fill="#F5E9C8" stroke="#A69977" strokeWidth="1.2" />
          <line x1="686" y1="398" x2="722" y2="409" stroke="#15222B" strokeWidth="2.2" />
          {/* Intake vents */}
          <g stroke="#2C3A44" strokeWidth="3.5" strokeLinecap="round">
            <line x1="682" y1="448" x2="732" y2="464" />
            <line x1="682" y1="460" x2="732" y2="476" />
            <line x1="682" y1="472" x2="732" y2="488" />
            <line x1="682" y1="484" x2="732" y2="500" />
          </g>
          {/* Power lamp */}
          <circle className="ca-v-led" cx="732" cy="434" r="5" fill="#2F7FD1" />
        </g>

        {/* Small model display terminal on desk right */}
        <g className="ca-v-model">
          <polygon points="846,512 910,496 942,508 878,524" fill="#15222B" opacity="0.16" />
          <polygon points="852,442 930,424 930,496 852,516" fill="#20313D" stroke="#4D6170" strokeWidth="3" />
          <polygon points="862,452 920,438 920,486 862,500" fill="#15222B" />
          <polyline className="ca-v-wave" points="868,484 880,478 892,470 904,462 914,458" fill="none" stroke="#2F7FD1" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* Sagging data cable carrying light */}
        <g className="ca-v-cable">
          <path d="M812,482 C832,520 842,528 854,504" fill="none" stroke="#15222B" strokeWidth="6" strokeLinecap="round" />
          <path className="ca-v-flow" d="M812,482 C832,520 842,528 854,504" fill="none" stroke="#2F7FD1" strokeWidth="2.5" strokeDasharray="8 12" strokeLinecap="round" />
        </g>

        {/* Angled volumetric sunbeam */}
        <polygon className="ca-v-beam" points="310,192 638,150 960,618 355,606" fill="url(#ca-v-beam)" />

        {/* Subtle dust motes in beam */}
        <g className="ca-v-motes" fill="#FFFDF6">
          <circle className="ca-v-mote" cx="468" cy="296" r="3.2" opacity="0.6" />
          <circle className="ca-v-mote" cx="556" cy="364" r="2.6" opacity="0.45" />
          <circle className="ca-v-mote" cx="628" cy="432" r="3.4" opacity="0.52" />
          <circle className="ca-v-mote" cx="512" cy="492" r="2.4" opacity="0.4" />
        </g>
      </svg>
      {caption && <span className="ca-v-caption">Era 1: Spare Room</span>}
    </div>
  );
}
