import { useEffect, useRef, useState } from "react";
import { KITH_SPRITES } from "../art/kith";
import { spriteDataUrl } from "../art/sprite";
import { AFFINITY_NAMES } from "../data/affinities";
import { STARTERS, speciesById } from "../data/kith";
import { affinityIcon } from "../art/icons";

const SKILL: Record<string, string> = { ember: "lights dark caves", tide: "crosses shallow fords", bloom: "parts bramble" };

/** Starter choice at Elder Bryn's table (UX §4.5). Focus shows a journal page; confirm twice. */
export function Starter({ onPick }: { onPick: (id: string) => void }) {
  const [focus, setFocus] = useState(0);
  const [sure, setSure] = useState<string | null>(null);
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => first.current?.focus(), []);
  const sp = speciesById(STARTERS[focus])!;
  const aff = sp.affinities[0];
  return (
    <div className="kw-overlay" role="dialog" aria-label="Choose your first kith">
      <div className="kw-panel is-primary kw-starter">
        <h2>Elder Bryn's table</h2>
        <div className="kw-starter-row" role="listbox" aria-label="Kith">
          {STARTERS.map((id, i) => (
            <button
              key={id}
              ref={i === 0 ? first : undefined}
              role="option"
              aria-selected={focus === i}
              className="kw-btn kw-starter-pick"
              onFocus={() => { setFocus(i); setSure(null); }}
              onMouseEnter={(e) => e.currentTarget.focus()}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") (e.currentTarget.nextElementSibling as HTMLElement | null)?.focus();
                if (e.key === "ArrowLeft") (e.currentTarget.previousElementSibling as HTMLElement | null)?.focus();
              }}
              onClick={() => (sure === id ? onPick(id) : setSure(id))}
            >
              <img className={`kw-sprite kw-idle kw-d${i}`} src={spriteDataUrl(KITH_SPRITES[id].front, 2, undefined, "", id)} width={96} height={96} alt="" />
              <span>{speciesById(id)!.name}</span>
            </button>
          ))}
        </div>
        <article className="kw-page" aria-live="polite">
          <h3>
            <img className="kw-glyph" src={spriteDataUrl(affinityIcon(aff), 2, undefined, "", `aff-${aff}`)} width={24} height={24} alt="" /> {sp.name} · {AFFINITY_NAMES[aff]}
          </h3>
          <p>{sp.personality}</p>
          <p className="kw-muted">Role: {sp.role}. In the field it {SKILL[aff]}.</p>
          {sure === sp.id ? <p><b>Choose {sp.name}? Press again to confirm.</b></p> : <p className="kw-muted">Press to choose.</p>}
        </article>
      </div>
    </div>
  );
}
