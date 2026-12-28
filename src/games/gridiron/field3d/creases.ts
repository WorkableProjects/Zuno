/**
 * The small relief on a player: folds in the shirt, the pads under it, muscle, veins, ribs in a sock, laces. It is height, worked
 * out for every pixel from where on the body it is, and it only bends the light. It costs no triangles and is gone far away.
 */
export const RELIEF_HEAD = /* glsl */ `
uniform float uTone; // how much muscle shows
float ridge(float n) { return 1. - abs(2. * n - 1.); }
float plate(vec2 p, vec2 size, float soft) { vec2 d = abs(p) - size; float r = length(max(d, 0.)) + min(max(d.x, d.y), 0.); return 1. - smoothstep(-soft, soft, r); }
/** Height in metres. */
float relief(vec3 p, float zone) {
  float x = abs(p.x), h = 0., pads = 1. - uOwn.z;
  if (zone > 20.5 && zone < 21.5) {
    float side = p.z < 0. ? 11. : 0.;
    float cup = smoothstep(.245, .3, x) * smoothstep(1.13, 1.19, p.y);
    {
      // Pulled tight over the pads, loose below them: drag lines from the armpit to the belt, and it bunches where it is tucked.
      float warp = lnoise(vec2(p.x * 6. + side, p.y * 7.));
      float a = ridge(lnoise(vec2(p.x * 4.5 + side, p.y * 15. - sqrt(x * x + .0009) * 7. + warp * 2.6)));
      float b = ridge(lnoise(vec2(p.x * 15. + side + warp * 1.2, p.y * 3.)));
      h += pow(a, 3.) * .0118 * smoothstep(1.27, 1.12, p.y) * (.55 + smoothstep(.06, .2, x));
      h += pow(b, 2.) * .0082 * smoothstep(1.06, .97, p.y);
      // The lower rim of the pads, the channel down the breastbone and the strap line over each shoulder.
      h += pads * .0098 * smoothstep(1.185, 1.215, p.y + .25 * x) * smoothstep(.255, .2, x);
      h -= pads * .006 * exp(-pow(x / .014, 2.)) * smoothstep(1.2, 1.26, p.y) * step(0., p.z);
      h += pads * .005 * smoothstep(.168, .182, x) * smoothstep(1.3, 1.35, p.y);
      h *= 1. - cup;
    }
    {
      // Sleeve: a cup of hard plastic under it, creases at the hem.
      float v = atan(p.z, p.y - 1.343);
      h += cup * (pads * .004 * smoothstep(.345, .33, x) + pow(ridge(lnoise(vec2(x * 24., v * 2.4 + 3.))), 3.) * .0066);
    }
    // Clothes somebody goes to work in are pressed, and lie flat.
    if (uOwn.y > .5) h *= .5;
  } else if (zone > 21.5) {
    float a = atan(p.x - sign(p.x) * .104, p.z) * sign(p.x);
    // Pads in their pockets, over the thigh and the knee.
    h += pads * (.0065 * plate(vec2(a * .1, p.y - .7), vec2(.042, .072), .006) + .0055 * plate(vec2(a * .08, p.y - .487), vec2(.036, .04), .006));
    float knee = exp(-pow((p.y - .5) / .055, 2.)) * smoothstep(.6, 2.4, abs(a)), hip = exp(-pow((p.y - .885) / .045, 2.));
    h += pow(ridge(lnoise(vec2(a * 1.8, p.y * 46.))), 3.) * .0085 * knee + pow(ridge(lnoise(vec2(p.x * 9., p.y * 34. - x * 22.))), 3.) * .0085 * hip;
    h += pow(ridge(lnoise(vec2(a * 3. + 9., p.y * 9.))), 4.) * .0034;
    h -= .0026 * exp(-pow((a - 1.57) / .03, 2.)); // the seam
  } else if (zone > 1.5 && zone < 5.5) {
    float v = atan(p.z, p.y - 1.343);
    bool up = x < .455;
    // Biceps from triceps, the long muscles of the forearm, tendons at the wrist and a vein or two.
    if (up) h -= uTone * 1.35 * (.0045 * exp(-pow((v - .62) / .13, 2.)) + .0045 * exp(-pow((v + .55) / .13, 2.)) + .003 * exp(-pow((v + 1.62) / .1, 2.))) * smoothstep(.26, .32, x) * smoothstep(.455, .42, x);
    else h -= uTone * 1.35 * (.0036 * exp(-pow((v - .15 - (x - .5) * 2.) / .12, 2.)) + .0032 * exp(-pow((v - 1.75) / .13, 2.)) + .0028 * exp(-pow((v + 1.1) / .12, 2.))) * smoothstep(.65, .56, x);
    h += uTone * pow(ridge(lnoise(vec2(x * 11., v * 1.4 + 4.))), 9.) * .0009 * smoothstep(.3, .6, x);
  } else if (zone > 7.5 && zone < 8.5) {
    h += (1. - step(.5, uOwn.y)) * sin(atan(p.x - sign(p.x) * .104, p.z) * 46.) * .00026 + pow(ridge(lnoise(vec2(p.x * 22. + p.z * 22., p.y * 60.))), 3.) * .0035 * smoothstep(.17, .1, p.y);
  } else if (zone > 8.5 && zone < 9.5) {
    // Laces across the tongue, a stitched toe cap and a panel round the heel.
    float mid = 1. - smoothstep(.018, .023, abs(x - .104));
    h += .0032 * mid * step(.055, p.y) * smoothstep(-.01, .0, p.z) * smoothstep(.09, .08, p.z) * (.5 + .5 * sin(p.z * 390.));
    h -= .002 * exp(-pow((p.z - .112 - .06 * abs(x - .104)) / .003, 2.)) + .002 * exp(-pow((p.z + .035 + p.y * .4) / .003, 2.));
  }
  return h;
}
`;
/** Bends the normal by the slope of the relief, and lets a little less light into the folds. */
export const RELIEF_NORMAL = /* glsl */ `
{
  float near = clamp(1.6 - length(vViewPosition) / 34., 0., 1.), fine = closeUp();
  if (near > 0. && vZone > .5) {
    vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), rx = dFdx(vRest), ry = dFdy(vRest);
    // From afar the slope is read off the neighbouring pixels. Up close that shows as steps, so it is worked out for each.
    float h = relief(vRest, vZone), hx = dFdx(h), hy = dFdy(h);
    if (fine > 0.) {
      float k = h + grain(vRest);
      hx = mix(hx, relief(vRest + rx, vZone) + grain(vRest + rx) - k, step(.001, fine));
      hy = mix(hy, relief(vRest + ry, vZone) + grain(vRest + ry) - k, step(.001, fine));
    }
    vec3 r1 = cross(py, normal), r2 = cross(normal, px);
    float det = dot(px, r1) * faceDirection;
    vec3 slope = sign(det) * (clamp(hx * near, -.0058, .0058) * r1 + clamp(hy * near, -.0058, .0058) * r2);
    normal = normalize(abs(det) * normal - slope * 1.75);
    if (fine > 0. && vZone > 20.5) { vec2 t = weave(vRest) * fine * 1.5; normal = normalize(normal + (normalize(px) * t.x + normalize(py) * t.y) * .32); }
  }
}
`;
/** Skin has a little sweat on it, leather and rubber shine, cotton does not. */
export const RELIEF_ROUGHNESS = "if (vZone > 1.5 && vZone < 7.5) roughnessFactor = mix(.52, .43, uTone * .5); else if (vZone > 8.5 && vZone < 10.5) roughnessFactor = .42; else if (vZone > 7.5 && vZone < 8.5) roughnessFactor = .95;\n";
