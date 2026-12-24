/** The owner's office: what a day at the stadium costs, who comes, what gets built and what is in the bank. */
import { clubOf, fairPrice, fairPrices, gate, leagueShare, PLACES, PRICES, setPrice, startUpgrade, TOP, upgradeCost, upgradeWeeks, weeklyBills, type PlaceId, type PriceId } from "../gmOwner";
import { userTeam } from "../gmCareer";
import { useGm } from "../screens/ui";
import { Bar, Btn, Empty, Slab, Title, useDeal } from "./parts";
import { cash, plural } from "./selectors";

const mood = (v: number) => (v >= 80 ? "In love with this team" : v >= 60 ? "Behind you" : v >= 40 ? "Waiting to be convinced" : v >= 20 ? "Losing patience" : "Staying home");
const priceWord = (v: number, fair: number) => { const r = fair ? v / fair : 1; return r > 1.3 ? "Far too dear" : r > 1.1 ? "Dear" : r < 0.75 ? "A bargain" : r < 0.92 ? "Cheap" : "Fair"; };

export function OwnerOffice() {
  const { c, update } = useGm();
  const club = clubOf(c), t = userTeam(c);
  const day = gate(c, club), bills = weeklyBills(c, club), tv = leagueShare(c);
  const root = useDeal("", 60);
  const season = club.books.filter((b) => b.year === c.year);
  const sum = (k: "in" | "out") => season.reduce((s, b) => s + b[k], 0);
  const most = Math.max(1, ...season.map((b) => Math.max(b.in, b.out)));
  return (
    <div className="gx-page gx-own" ref={root}>
      <Title note={<span>{t.stadium}</span>}>Owner's office</Title>
      <div className="gx-own-top">
        <div data-deal><span>In the bank</span><strong className={club.cash < 0 ? "is-bad" : ""}>{cash(club.cash)}</strong><em>{season.length ? `${cash(sum("in") - sum("out"))} this season` : "New books this season"}</em></div>
        <div data-deal><span>The fans</span><strong>{Math.round(club.fans)}</strong><Bar value={club.fans} label="Fan support" /><em>{mood(club.fans)}</em></div>
        <div data-deal><span>Next home game</span><strong>{day.crowd.toLocaleString("en-US")}</strong><Bar value={day.full * 100} label="Seats filled" /><em>{Math.round(day.full * 100)}% full, {cash(day.total)} at the gate</em></div>
        <div data-deal><span>A week without a home game</span><strong>{cash(tv - bills.total)}</strong><em>{cash(tv)} from television, {cash(bills.players)} players, {cash(bills.staff)} coaches, {cash(bills.upkeep)} upkeep</em></div>
      </div>
      <div className="gx-own-grid">
        <Slab title="Prices" aside={<Btn small onClick={() => { fairPrices(c); update("Prices set to what the town thinks is fair."); }}>Set fair prices</Btn>}>
          {(Object.keys(PRICES) as PriceId[]).map((k) => {
            const p = PRICES[k], fair = fairPrice(t, club.fans, k), v = club.prices[k];
            return (
              <label key={k} className="gx-slide" data-deal>
                <span><b>{p.name}</b><i className="gx-dim">{priceWord(v, fair)}. The town expects ${fair}</i><strong>${v}</strong></span>
                <input type="range" min={p.min} max={p.max} step={p.step} value={v} aria-label={`${p.name} price`} aria-valuetext={`$${v}, ${priceWord(v, fair)}`} onChange={(e) => { setPrice(c, k, Number(e.target.value)); update(); }} />
                <span className="gx-dim">{p.note} Brings in {cash(day[k])} a game.</span>
              </label>
            );
          })}
        </Slab>
        <Slab title="Build" aside={<span className="gx-dim">{club.building ? `${PLACES[club.building.what].name}: ${plural(club.building.weeks, "week")} left` : "The builders are free"}</span>}>
          <ul className="gx-own-build">
            {(Object.keys(PLACES) as PlaceId[]).map((k) => {
              const n = club.built[k], cost = upgradeCost(k, n), on = club.building?.what === k, full = n >= TOP;
              return (
                <li key={k} data-deal>
                  <p><b>{PLACES[k].name}</b><span className="gx-pips" role="img" aria-label={`Level ${n} of ${TOP}`}>{Array.from({ length: TOP }, (_, i) => <i key={i} className={i < n ? "is-on" : i === n && on ? "is-next" : ""} />)}</span></p>
                  <p className="gx-dim">Now: {PLACES[k].does(n)}.{full ? "" : ` Next: ${PLACES[k].does(n + 1)}.`}</p>
                  {full ? <em>Finished</em> : on ? <em>{plural(club.building!.weeks, "week")} left</em> : <Btn small look={club.cash >= cost && !club.building ? "main" : "line"} disabled={!!club.building || club.cash < cost} aria-label={`Upgrade ${PLACES[k].name} for ${cost} million`} onClick={() => update(startUpgrade(c, k).message)}>${cost}M, {plural(upgradeWeeks(n), "week")}</Btn>}
                </li>
              );
            })}
          </ul>
        </Slab>
        <Slab title="The books" className="gx-own-books">
          {season.length ? (
            <ol className="gx-ledger" aria-label="Money in and out, week by week">
              {season.map((b) => <li key={b.week} title={`Week ${b.week}: ${cash(b.in)} in, ${cash(b.out)} out${b.crowd ? `, ${b.crowd.toLocaleString("en-US")} fans` : ""}`}><span className="gx-ledger-b"><i style={{ height: `${(b.in / most) * 100}%` }} /><i className="is-out" style={{ height: `${(b.out / most) * 100}%` }} /></span><span>{b.week}</span><span className="sr-only">{b.what}: {cash(b.in)} in, {cash(b.out)} out</span></li>)}
            </ol>
          ) : <Empty>The first week closes when you advance.</Empty>}
          <p className="gx-dim">Bright is money in, dark is money out. Home games stand tall. This money builds the club; the salary cap still decides who you can sign. A club in debt costs you job security every week.</p>
        </Slab>
      </div>
    </div>
  );
}
