/** The hands of the playtests: they build with a real mouse or finger, on the places the stage says things are. */
export function handsOn(page, touch = false) {
  const spot = (name, run) => page.evaluate(([n, r]) => { const p = window.caStage.spot(n, r); return p && { x: p.x, y: p.y }; }, [name, run]);
  const drag = async (from, to, steps = 8) => {
    if (!touch) { await page.mouse.move(from.x, from.y); await page.mouse.down(); await page.mouse.move(to.x, to.y, { steps }); await page.waitForTimeout(60); await page.mouse.up(); return; }
    const cdp = await page.context().newCDPSession(page), at = (type, p) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: p ? [p] : [] });
    await at("touchStart", from);
    // Straight up first: sideways would scroll the row of parts.
    for (let i = 1; i <= steps; i++) { const u = i / steps, v = Math.min(1, u * 1.6); await at("touchMove", { x: from.x + (to.x - from.x) * u * u, y: from.y + (to.y + 46 - from.y) * v }); await page.waitForTimeout(16); }
    await page.waitForTimeout(60); await at("touchEnd"); await cdp.detach();
  };
  const hit = (p) => (touch ? page.touchscreen.tap(p.x, p.y) : page.mouse.click(p.x, p.y));
  const next = () => page.locator(".ca-bench-jobs .is-now span").textContent({ timeout: 4000 }).catch(() => null);
  const card = async (slot) => {
    const c = page.locator(`.ca-bench [data-coach="part-${slot}"]`).first(); await c.waitFor({ timeout: 4000 }); await c.scrollIntoViewIfNeeded(); await page.waitForTimeout(280);
    const b = await c.boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  };
  const SLOT = { Case: "chassis", Motherboard: "board", Processor: "processor", Cooler: "cooler", Memory: "memory", Drive: "drive", "Power supply": "psu", "Cable kit": "cable" };
  /** Does the job that is next. `buy` is called when a part has to be bought first. */
  const job = async (buy) => {
    const name = await next();
    if (!name) return null;
    const slot = SLOT[name];
    if (slot) {
      if (!(await page.locator(`.ca-bench [data-coach="part-${slot}"]`).count())) await buy(slot, name);
      await drag(await card(slot), await spot(slot));
    } else if (name === "Paste") {
      await page.waitForTimeout(500);
      const m = await spot("paste"), r = await page.evaluate(() => innerHeight * 0.075);
      if (touch) { for (let row = -3; row <= 3; row++) await drag({ x: m.x - r * 1.6, y: m.y + (row / 4) * r }, { x: m.x + r * 1.6, y: m.y + (row / 4) * r - 46 }, 7); }
      else { await page.mouse.move(m.x - r, m.y - r); await page.mouse.down(); for (let row = -4; row <= 4; row++) await page.mouse.move(m.x + (row % 2 ? r : -r) * 1.4, m.y + (row / 4) * r * 1.4, { steps: 5 }); await page.mouse.up(); }
    } else if (name === "Cables") {
      const run = await page.evaluate(() => ["boardPower", "cpuPower", "drivePower", "driveData", "frontPanel", "acceleratorPower", "network"].find((r) => { const a = window.caStage.spot("plugs"), t = a && window.caStage.touch(a.x, a.y); return t?.kind === "plug" && t.run === r; }));
      const from = await spot("plugs"), to = await spot("plugs", run);
      await drag(from, touch ? { x: to.x, y: to.y - 46 } : to);
    } else if (name === "System") await drag(await card("usb"), await spot("usb"));
    else if (name === "Power on") await hit(await spot("button"));
    else await hit(await spot("lid"));
    await page.waitForTimeout(650);
    return name;
  };
  return { spot, drag, hit, next, job };
}
