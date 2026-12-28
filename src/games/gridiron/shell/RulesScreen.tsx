/** League rules, sliders and season settings. The same editor is used in a career and while starting one. */
import { DEFAULT_RULES, PLAYOFF_SIZES, presetOf, RULE_PRESETS, rulesPreset, validateRules, type GameRules } from "../gmRules";
import { Btn, Slab, Title } from "./parts";
import { useGm } from "../screens/ui";
import "./rules.css";

type Key = keyof GameRules;
type Row = { key: Key; label: string } & (
  | { min: number; max: number; step?: number; show?: (v: number) => string }
  | { options: Array<[string | number, string]> }
  | { toggle: true }
);
const pct = (v: number) => `${Math.round(v * 100)}%`;
const slider = (key: Key, label: string, min = 0.5, max = 1.5): Row => ({ key, label, min, max, step: 0.05, show: pct });

const SECTIONS: Array<{ title: string; note?: string; rows: Row[] }> = [
  { title: "Clock and downs", rows: [
    { key: "quarterMinutes", label: "Quarter length", min: 1, max: 15, show: (v) => `${v} min` },
    { key: "clockMode", label: "Clock between plays", options: [["normal", "Normal"], ["accelerated", "Accelerated"], ["running", "Mostly running"]] },
    { key: "playClock", label: "Time to call a play", min: 10, max: 60, step: 5, show: (v) => `${v} s` },
    { key: "twoMinuteWarning", label: "Two-minute warning", toggle: true },
    { key: "timeoutsPerHalf", label: "Timeouts a half", min: 0, max: 6 },
    { key: "challenges", label: "Challenges a game", min: 0, max: 5 },
    { key: "downs", label: "Downs in a series", min: 2, max: 6 },
    { key: "yardsToGain", label: "Yards for a first down", min: 5, max: 20 },
  ] },
  { title: "Scoring", rows: [
    { key: "touchdown", label: "Touchdown", min: 1, max: 8 },
    { key: "fieldGoal", label: "Field goal", min: 1, max: 6 },
    { key: "safety", label: "Safety", min: 1, max: 4 },
    { key: "extraPoint", label: "Extra point", min: 1, max: 3 },
    { key: "extraPointYards", label: "Extra point spot", min: 2, max: 35, show: (v) => `${v} yd line` },
    { key: "twoPointRule", label: "Two-point try", options: [["normal", "From the 2"], ["from-5", "From the 5"], ["from-10", "From the 10"]] },
  ] },
  { title: "Overtime", rows: [
    { key: "overtimeRegular", label: "Regular season", options: [["both-possess", "Both get the ball"], ["sudden-death", "First score wins"], ["college", "College: turns from the 25"], ["ties", "None, games can tie"]] },
    { key: "overtimePlayoffs", label: "Playoffs", options: [["both-possess", "Both get the ball"], ["sudden-death", "First score wins"], ["college", "College: turns from the 25"]] },
  ] },
  { title: "Kickoffs", rows: [
    { key: "noKickoff", label: "Skip kickoffs", toggle: true },
    { key: "kickoffSpot", label: "Kick from", min: 20, max: 50, step: 5, show: (v) => `${v} yd line` },
    { key: "touchbackSpot", label: "Touchback to", min: 20, max: 35, step: 5, show: (v) => `${v} yd line` },
    { key: "onsideKicks", label: "Onside kicks", toggle: true },
  ] },
  { title: "Penalties", rows: [
    { key: "penalties", label: "Penalties", toggle: true },
    { key: "penaltyRate", label: "How often", min: 0, max: 3, step: 0.1, show: pct },
    { key: "holding", label: "Holding", toggle: true },
    { key: "falseStart", label: "False starts", toggle: true },
    { key: "passInterference", label: "Pass interference", toggle: true },
    { key: "roughing", label: "Roughing the passer", toggle: true },
  ] },
  { title: "Injuries, fatigue and weather", rows: [
    slider("injuries", "Injury chance", 0, 3),
    { key: "injurySeverity", label: "Time missed", options: [["light", "Shorter"], ["standard", "Standard"], ["severe", "Longer"]] },
    { key: "fatigue", label: "Fatigue in games", toggle: true },
    { key: "weatherMode", label: "Weather", options: [["dynamic", "Changes by week"], ["stormy", "Stormy: weather in nearly every game"], ["clear", "Always clear"], ["rain", "Always rain"], ["snow", "Always snow"], ["wind", "Always windy"], ["dome", "Indoors"]] },
  ] },
  { title: "Personalities", note: "Who a player is decides when he rises, how he takes what you tell him and what makes the news.", rows: [
    { key: "personas", label: "How much it shows", options: [["off", "Off"], ["subtle", "A little"], ["standard", "Standard"], ["wild", "Drama"]] },
  ] },
  { title: "Difficulty and sliders", note: "100% is the standard game. Difficulty raises or lowers every opponent you face.", rows: [
    slider("difficulty", "Difficulty", 0.5, 2),
    slider("homeField", "Home field", 0, 2),
    slider("userOffense", "Your offense"), slider("userDefense", "Your defense"),
    slider("cpuOffense", "Other offenses"), slider("cpuDefense", "Other defenses"),
    slider("passing", "Passing"), slider("rushing", "Running"), slider("defense", "All defenses"),
    slider("sacks", "Pass rush"), slider("turnover", "Turnovers"), slider("kicking", "Kicking"),
  ] },
  { title: "Season and club", note: "Season length starts with the next schedule.", rows: [
    { key: "seasonLength", label: "Season length", min: 14, max: 18, show: (v) => `${v} weeks` },
    { key: "playoffTeams", label: "Playoff field", options: PLAYOFF_SIZES.map((n) => [n, `${n} teams`]) },
    { key: "salaryCap", label: "Salary cap", toggle: true },
    { key: "salaryCapAmount", label: "Starting cap", min: 150, max: 400, step: 5, show: (v) => `$${v}M` },
    { key: "salaryCapGrowth", label: "Cap growth a year", min: 0, max: 12, step: 0.5, show: (v) => `${v}%` },
    slider("tradeDifficulty", "Trade price", 0.5, 2),
    { key: "rosterSize", label: "Active roster", min: 46, max: 60 },
  ] },
];

function Field({ row, rules, set }: { row: Row; rules: GameRules; set: (key: Key, value: unknown) => void }) {
  const value = rules[row.key];
  const name = <b>{row.label}{value !== DEFAULT_RULES[row.key] && <em>Changed</em>}</b>;
  if ("toggle" in row) return <label className="gr-row is-toggle">{name}<input type="checkbox" checked={value as boolean} onChange={(e) => set(row.key, e.target.checked)} /></label>;
  if ("options" in row) {
    return (
      <label className="gr-row">{name}
        <select value={String(value)} onChange={(e) => set(row.key, row.options.find(([v]) => String(v) === e.target.value)![0])}>{row.options.map(([v, text]) => <option key={v} value={String(v)}>{text}</option>)}</select>
      </label>
    );
  }
  const text = row.show ? row.show(value as number) : String(value);
  return <label className="gx-slide gr-row is-range"><span>{name}<strong>{text}</strong></span><input type="range" min={row.min} max={row.max} step={row.step ?? 1} value={value as number} aria-valuetext={text} onChange={(e) => set(row.key, Number(e.target.value))} /></label>;
}

export function RulesEditor({ rules, onChange, school }: { rules: GameRules; onChange: (rules: GameRules) => void; /** A school keeps its own calendar and pays nobody. */ school?: boolean }) {
  const set = (key: Key, value: unknown) => onChange(validateRules({ ...rules, [key]: value }));
  const changed = (keys: Key[]) => keys.filter((k) => rules[k] !== DEFAULT_RULES[k]).length;
  const total = changed(Object.keys(DEFAULT_RULES) as Key[]);
  const preset = presetOf(rules);
  return (
    <div className="gr-rules">
      <div className="gr-top">
        <label className="gr-row"><b>Preset</b>
          <select value={preset ?? ""} onChange={(e) => onChange(rulesPreset(e.target.value))}>
            {preset === null && <option value="" disabled>Custom</option>}
            {Object.keys(RULE_PRESETS).map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <span className="gx-dim" aria-live="polite">{total ? `${total} changed from the standard game` : "The standard game"}</span>
        <Btn look="quiet" disabled={!total} onClick={() => onChange(validateRules())}>Reset all</Btn>
      </div>
      {SECTIONS.filter((s) => !school || s.title !== "Season and club").map(({ title, note, rows }) => {
        const keys = rows.map((r) => r.key);
        return (
          <Slab key={title} title={title} aside={changed(keys) > 0 && <Btn small look="quiet" aria-label={`Reset ${title.toLowerCase()}`} onClick={() => onChange(validateRules({ ...rules, ...Object.fromEntries(keys.map((k) => [k, DEFAULT_RULES[k]])) }))}>Reset</Btn>}>
            {note && <p className="gx-dim gr-note">{note}</p>}
            <div className="gr-grid">{rows.map((row) => <Field key={row.key} row={row} rules={rules} set={set} />)}</div>
          </Slab>
        );
      })}
    </div>
  );
}

export function RulesScreen() {
  const { c, update } = useGm();
  const rules = validateRules(c.rules);
  const change = (next: GameRules) => {
    if (next.salaryCapAmount !== rules.salaryCapAmount) c.cap = Math.round((c.cap + next.salaryCapAmount - rules.salaryCapAmount) * 10) / 10;
    c.rules = next;
    update();
  };
  return <div className="gx-page"><Title note="Changes start with the next game.">Rules and options</Title><RulesEditor rules={rules} onChange={change} school={!!c.level} /></div>;
}
