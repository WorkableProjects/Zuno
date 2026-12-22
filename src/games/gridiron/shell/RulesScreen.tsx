import { useMemo, useState, type ReactNode } from "react";
import { DEFAULT_RULES, RULE_PRESETS, rulesPreset, validateRules, type GameRules } from "../gmRules";
import { Btn, Choice, Slab, Title } from "./parts";
import { useGm } from "../screens/ui";
import { gmUi } from "../gmUiSfx";
import "./rules.css";

const fieldKeys = (Object.keys(DEFAULT_RULES) as Array<keyof GameRules>).filter((key) => key !== "runningClock" && key !== "overtime" && key !== "penaltyProfile" && key !== "injuryFrequency");

function NumberRow({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (value: number) => void }) {
  return (
    <label className="gr-rule-row">
      <span>{label}{value !== (DEFAULT_RULES[label.replaceAll(" ", "") as keyof GameRules] as number) ? " *" : ""}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{step < 1 ? value.toFixed(step === 0.05 ? 2 : 1) : value}</output>
    </label>
  );
}

function ToggleRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <label className="gr-rule-row gr-toggle"><span>{label}{checked !== (DEFAULT_RULES[label.toLowerCase().replaceAll(" ", "") as keyof GameRules] as boolean) ? " *" : ""}</span><input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} /></label>;
}

function Section({ title, changed, onReset, children }: { title: string; changed: boolean; onReset: () => void; children: ReactNode }) {
  return <Slab title={<>{title}{changed && <span className="gr-changed">Changed</span>}</>} aside={<Btn small look="quiet" onClick={() => { onReset(); gmUi("confirm"); }}>Reset section</Btn>}><div className="gr-rule-grid">{children}</div></Slab>;
}

export function RulesEditor({ rules, onChange }: { rules: GameRules; onChange: (rules: GameRules) => void }) {
  const [preset, setPreset] = useState("Pro default");
  const set = <K extends keyof GameRules>(key: K, value: GameRules[K]) => onChange(validateRules({ ...rules, [key]: value }));
  const sections: Array<{ title: string; keys: Array<keyof GameRules> }> = [
    { title: "Clock and series", keys: ["quarterMinutes", "clockMode", "playClock", "twoMinuteWarning", "timeoutsPerHalf", "challenges", "downs", "yardsToGain"] },
    { title: "Scoring", keys: ["touchdown", "fieldGoal", "safety", "extraPoint", "extraPointYards", "twoPointRule"] },
    { title: "Overtime", keys: ["overtimeRegular", "overtimePlayoffs"] },
    { title: "Kicks", keys: ["kickoffSpot", "touchbackSpot", "onsideKicks", "noKickoff"] },
    { title: "Penalties and health", keys: ["penalties", "penaltyRate", "holding", "falseStart", "passInterference", "roughing", "injuries", "injurySeverity", "fatigue"] },
    { title: "Sliders and presentation", keys: ["weatherMode", "turnover", "passing", "rushing", "defense", "kicking", "sacks", "difficulty", "userOffense", "cpuOffense", "userDefense", "cpuDefense", "homeField"] },
    { title: "Season and franchise", keys: ["seasonLength", "playoffTeams", "salaryCap", "salaryCapAmount", "salaryCapGrowth", "tradeDifficulty", "rosterSize"] },
  ];
  const reset = (keys: Array<keyof GameRules>) => onChange(validateRules(keys.reduce((next, key) => ({ ...next, [key]: DEFAULT_RULES[key] }), { ...rules })));
  const changedKeys = useMemo(() => fieldKeys.filter((key) => rules[key] !== DEFAULT_RULES[key]), [rules]);

  return (
    <div className="gr-rules">
      <div className="gr-rules-toolbar">
        <label><span>Preset</span><select value={preset} onChange={(e) => { setPreset(e.target.value); onChange(rulesPreset(e.target.value, rules)); gmUi("confirm"); }}>{Object.keys(RULE_PRESETS).map((name) => <option key={name}>{name}</option>)}</select></label>
        <Btn look="quiet" onClick={() => { onChange(validateRules()); gmUi("save"); }}>Reset overall</Btn>
      </div>
      {sections.map((section) => (
        <Section key={section.title} title={section.title} changed={section.keys.some((key) => rules[key] !== DEFAULT_RULES[key])} onReset={() => reset(section.keys)}>
          {section.keys.includes("quarterMinutes") && <NumberRow label="Quarter length" value={rules.quarterMinutes} min={1} max={15} onChange={(v) => set("quarterMinutes", v)} />}
          {section.keys.includes("clockMode") && <label className="gr-rule-row"><span>Clock</span><Choice value={rules.clockMode} options={[["normal", "Normal"], ["accelerated", "Accelerated"], ["running", "Running"]]} onChange={(v) => set("clockMode", v)} label="Clock mode" /></label>}
          {section.keys.includes("playClock") && <NumberRow label="Play clock" value={rules.playClock} min={10} max={60} onChange={(v) => set("playClock", v)} />}
          {section.keys.includes("twoMinuteWarning") && <ToggleRow label="Two-minute warning" checked={rules.twoMinuteWarning} onChange={(v) => set("twoMinuteWarning", v)} />}
          {section.keys.includes("timeoutsPerHalf") && <NumberRow label="Timeouts per half" value={rules.timeoutsPerHalf} min={0} max={10} onChange={(v) => set("timeoutsPerHalf", v)} />}
          {section.keys.includes("challenges") && <NumberRow label="Challenges" value={rules.challenges} min={0} max={5} onChange={(v) => set("challenges", v)} />}
          {section.keys.includes("downs") && <NumberRow label="Downs per series" value={rules.downs} min={1} max={6} onChange={(v) => set("downs", v)} />}
          {section.keys.includes("yardsToGain") && <NumberRow label="Yards to gain" value={rules.yardsToGain} min={1} max={30} onChange={(v) => set("yardsToGain", v)} />}
          {section.keys.includes("touchdown") && <NumberRow label="Touchdown" value={rules.touchdown} min={0} max={8} onChange={(v) => set("touchdown", v)} />}
          {section.keys.includes("fieldGoal") && <NumberRow label="Field goal" value={rules.fieldGoal} min={0} max={6} onChange={(v) => set("fieldGoal", v)} />}
          {section.keys.includes("safety") && <NumberRow label="Safety" value={rules.safety} min={0} max={4} onChange={(v) => set("safety", v)} />}
          {section.keys.includes("extraPoint") && <NumberRow label="Extra point" value={rules.extraPoint} min={0} max={3} onChange={(v) => set("extraPoint", v)} />}
          {section.keys.includes("extraPointYards") && <NumberRow label="Extra-point distance" value={rules.extraPointYards} min={1} max={40} onChange={(v) => set("extraPointYards", v)} />}
          {section.keys.includes("twoPointRule") && <label className="gr-rule-row"><span>Two-point try</span><select value={rules.twoPointRule} onChange={(e) => set("twoPointRule", e.target.value as GameRules["twoPointRule"])}><option value="normal">Normal (2 yd)</option><option value="from-5">From the 5</option><option value="from-10">From the 10</option></select></label>}
          {section.keys.includes("overtimeRegular") && <label className="gr-rule-row"><span>Regular-season overtime</span><select value={rules.overtimeRegular} onChange={(e) => set("overtimeRegular", e.target.value as GameRules["overtimeRegular"])}><option value="sudden-death">Sudden death</option><option value="both-possess">Both possess</option><option value="college">College style</option><option value="ties">Ties</option></select></label>}
          {section.keys.includes("overtimePlayoffs") && <label className="gr-rule-row"><span>Playoff overtime</span><select value={rules.overtimePlayoffs} onChange={(e) => set("overtimePlayoffs", e.target.value as GameRules["overtimePlayoffs"])}><option value="sudden-death">Sudden death</option><option value="both-possess">Both possess</option><option value="college">College style</option><option value="ties">Ties</option></select></label>}
          {section.keys.includes("kickoffSpot") && <NumberRow label="Kickoff spot" value={rules.kickoffSpot} min={20} max={50} onChange={(v) => set("kickoffSpot", v)} />}
          {section.keys.includes("touchbackSpot") && <NumberRow label="Touchback spot" value={rules.touchbackSpot} min={20} max={35} onChange={(v) => set("touchbackSpot", v)} />}
          {section.keys.includes("onsideKicks") && <ToggleRow label="Onside kicks" checked={rules.onsideKicks} onChange={(v) => set("onsideKicks", v)} />}
          {section.keys.includes("noKickoff") && <ToggleRow label="No kickoffs" checked={rules.noKickoff} onChange={(v) => set("noKickoff", v)} />}
          {section.keys.includes("penalties") && <ToggleRow label="Penalties" checked={rules.penalties} onChange={(v) => set("penalties", v)} />}
          {section.keys.includes("penaltyRate") && <NumberRow label="Penalty frequency" value={rules.penaltyRate} min={0} max={3} step={0.1} onChange={(v) => set("penaltyRate", v)} />}
          {section.keys.includes("holding") && <ToggleRow label="Holding" checked={rules.holding} onChange={(v) => set("holding", v)} />}
          {section.keys.includes("falseStart") && <ToggleRow label="False start" checked={rules.falseStart} onChange={(v) => set("falseStart", v)} />}
          {section.keys.includes("passInterference") && <ToggleRow label="Pass interference" checked={rules.passInterference} onChange={(v) => set("passInterference", v)} />}
          {section.keys.includes("roughing") && <ToggleRow label="Roughing" checked={rules.roughing} onChange={(v) => set("roughing", v)} />}
          {section.keys.includes("injuries") && <NumberRow label="Injury frequency" value={rules.injuries} min={0} max={3} step={0.05} onChange={(v) => set("injuries", v)} />}
          {section.keys.includes("injurySeverity") && <label className="gr-rule-row"><span>Injury severity</span><select value={rules.injurySeverity} onChange={(e) => set("injurySeverity", e.target.value as GameRules["injurySeverity"])}><option value="light">Light</option><option value="standard">Standard</option><option value="severe">Severe</option></select></label>}
          {section.keys.includes("fatigue") && <ToggleRow label="Fatigue" checked={rules.fatigue} onChange={(v) => set("fatigue", v)} />}
          {section.keys.includes("weatherMode") && <label className="gr-rule-row"><span>Weather</span><select value={rules.weatherMode} onChange={(e) => set("weatherMode", e.target.value as GameRules["weatherMode"])}><option value="dynamic">Dynamic</option><option value="clear">Clear</option><option value="rain">Rain</option><option value="snow">Snow</option><option value="wind">Wind</option><option value="dome">Dome</option></select></label>}
          {(["turnover", "passing", "rushing", "defense", "kicking", "sacks", "difficulty", "userOffense", "cpuOffense", "userDefense", "cpuDefense", "homeField"] as Array<keyof GameRules>).map((key) => section.keys.includes(key) && typeof rules[key] === "number" && <NumberRow key={key} label={key.replace(/([A-Z])/g, " $1").replace(/^./, (x) => x.toUpperCase()).replace("Cpu", "CPU").replace("User", "User")} value={rules[key] as number} min={key === "homeField" ? 0 : 0.5} max={key === "difficulty" ? 2 : key === "homeField" ? 2 : 1.5} step={0.05} onChange={(v) => set(key, v as never)} />)}
          {section.keys.includes("seasonLength") && <NumberRow label="Season length" value={rules.seasonLength} min={14} max={18} onChange={(v) => set("seasonLength", v)} />}
          {section.keys.includes("playoffTeams") && <NumberRow label="Playoff teams" value={rules.playoffTeams} min={4} max={14} step={2} onChange={(v) => set("playoffTeams", v)} />}
          {section.keys.includes("salaryCap") && <ToggleRow label="Salary cap" checked={rules.salaryCap} onChange={(v) => set("salaryCap", v)} />}
          {section.keys.includes("salaryCapAmount") && <NumberRow label="Salary cap amount" value={rules.salaryCapAmount} min={150} max={400} onChange={(v) => set("salaryCapAmount", v)} />}
          {section.keys.includes("salaryCapGrowth") && <NumberRow label="Cap growth percent" value={rules.salaryCapGrowth} min={0} max={12} step={0.5} onChange={(v) => set("salaryCapGrowth", v)} />}
          {section.keys.includes("tradeDifficulty") && <NumberRow label="Trade difficulty" value={rules.tradeDifficulty} min={0.5} max={2} step={0.05} onChange={(v) => set("tradeDifficulty", v)} />}
          {section.keys.includes("rosterSize") && <NumberRow label="Roster size" value={rules.rosterSize} min={40} max={60} onChange={(v) => set("rosterSize", v)} />}
        </Section>
      ))}
      {changedKeys.length > 0 && <p className="gr-changed-count">{changedKeys.length} setting{changedKeys.length === 1 ? "" : "s"} changed from the Pro default.</p>}
    </div>
  );
}

export function RulesScreen() {
  const { c, update } = useGm();
  const rules = validateRules(c.rules);
  return <div className="gx-page"><Title>Rules and options</Title><RulesEditor rules={rules} onChange={(next) => { c.rules = next; update("Rules updated"); }} /></div>;
}
