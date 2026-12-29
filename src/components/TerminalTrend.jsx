import { useId, useRef, useState } from "react";
import PropTypes from "prop-types";

const formats = Object.fromEntries(["short", "long"].map(month => [
  month, new Intl.DateTimeFormat("en-US", { month, year: "numeric", timeZone: "UTC" })
]));
const monthOnly = new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" });
const sum = counts => counts.reduce((total, count) => total + count, 0);

function chartCeiling(max) {
  const step = 10 ** Math.floor(Math.log10(Math.max(1, max)));
  return [2, 4, 6, 8, 10].find(n => n * step >= max) * step;
}

export default function TerminalTrend({ months, groups, colors, currentMonth, onView }) {
  const [inspected, setInspected] = useState(months.length - 1);
  const buttons = useRef([]);
  const titleId = useId();
  const breakdownId = useId();
  const selected = months.length - 1;
  const dates = months.map(item => new Date(item.month + "-01T00:00:00Z"));
  const totals = months.map(item => sum(item.counts));
  const ceiling = chartCeiling(Math.max(...totals));
  const inspectedLabel = formats.long.format(dates[inspected]);
  function moveFocus(event, index) {
    let next;
    if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
    else if (event.key === "ArrowRight") next = Math.min(selected, index + 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = selected;
    else return;
    event.preventDefault();
    buttons.current[next].focus();
  }
  return <section className="trend-panel" aria-labelledby={titleId}>
    <header className="trend-header">
      <div><h2 id={titleId}>Incidents by terminal</h2>
        <p>{formats.short.format(dates[0])} – {formats.short.format(dates[selected])}</p></div>
      <div className="trend-total"><strong>{sum(totals).toLocaleString()}</strong><span>12-month total</span></div>
    </header>
    <div className="trend-plot">
      <div className="trend-axis" aria-hidden="true">{[ceiling, ceiling / 2, 0].map(value =>
        <span key={value}>{value.toLocaleString()}</span>)}</div>
      <div className="trend-bars" role="group" aria-label="Monthly counts. Use the left and right arrow keys to inspect a month.">
        {months.map(({ month, counts }, i) => {
          const name = formats.long.format(dates[i]);
          return <button type="button" key={month} ref={node => { buttons.current[i] = node; }}
            className={"trend-column" + (i === selected ? " selected-month" : "")}
            aria-current={i === selected ? "true" : undefined} aria-pressed={i === inspected}
            aria-label={name + ", " + totals[i] + " incidents" + (month === currentMonth ? ", month to date" : "")}
            aria-controls={breakdownId} tabIndex={i === inspected ? 0 : -1}
            onPointerEnter={event => { if (event.pointerType === "mouse") setInspected(i); }}
            onFocus={() => setInspected(i)} onClick={() => setInspected(i)} onKeyDown={event => moveFocus(event, i)}>
            <span className="trend-stack" aria-hidden="true">{counts.map((count, j) => count > 0 &&
              <span key={groups[j].terminal} style={{ height: (100 * count / ceiling) + "%", backgroundColor: colors.get(groups[j].terminal) }} />)}</span>
            <span className="trend-label" aria-hidden="true">{monthOnly.format(dates[i])}</span>
          </button>;
        })}
      </div>
    </div>
    <div id={breakdownId} className="trend-breakdown">
      <div className="trend-breakdown-title"><h3>{inspectedLabel}</h3>
        {months[inspected].month === currentMonth && <span className="trend-mtd">Month to date</span>}
        <strong>{totals[inspected].toLocaleString()} {totals[inspected] === 1 ? "incident" : "incidents"}</strong>
      </div>
      <ul aria-live="polite" aria-atomic="true" aria-label={"Terminal counts for " + inspectedLabel}>{groups.map(({ terminal }, i) =>
        <li key={terminal}><i aria-hidden="true" className="terminal-swatch" style={{ backgroundColor: colors.get(terminal) }} />
          {terminal || "Unassigned terminal"} <b>{months[inspected].counts[i].toLocaleString()}</b></li>)}</ul>
      <button type="button" className="secondary-button" disabled={inspected === selected}
        onClick={() => onView(months[inspected].month)}>View this month</button>
    </div>
  </section>;
}

TerminalTrend.propTypes = { months: PropTypes.array.isRequired, groups: PropTypes.array.isRequired,
  colors: PropTypes.instanceOf(Map).isRequired, currentMonth: PropTypes.string.isRequired, onView: PropTypes.func.isRequired };
