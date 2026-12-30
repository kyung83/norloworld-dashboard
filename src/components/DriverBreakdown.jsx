import { useId, useLayoutEffect, useRef, useState } from "react";
import { ChevronRightIcon } from "@heroicons/react/20/solid";
import PropTypes from "prop-types";
import { Link } from "react-router-dom";
import { useDashboardRequest } from "../dashboardApi";
import { monthLabel, monthOffset } from "../reportMonths";

const sum = values => values.reduce((total, n) => total + n, 0);

function BreakdownGrid({ driver, months, rows, cellLink, linkState }) {
  const scroll = useRef(null);
  useLayoutEffect(() => { scroll.current.scrollLeft = scroll.current.scrollWidth; }, []);
  const groups = ["incident", "positive"].map(kind => ({
    kind, totals: months.map(() => 0), byType: new Map(),
  }));
  for (const { reason, month, count, kind } of rows) {
    const column = months.indexOf(month);
    if (column < 0) continue;
    const { totals, byType } = groups[kind === "positive" ? 1 : 0];
    if (!byType.has(reason)) byType.set(reason, months.map(() => 0));
    byType.get(reason)[column] += count;
    totals[column] += count;
  }
  const countCell = (month, type, count, kind) => count
    ? <Link to={cellLink(month, type, kind)} state={linkState}
        aria-label={(type || (kind === "positive" ? "Positive coaching" : "Incidents")) + ", " + monthLabel(month) + ", " + count + (count === 1 ? " record" : " records")}>{count}</Link>
    : <span className="zero">0</span>;
  return <div className="grid-scroll matrix-wrap" ref={scroll} role="region" tabIndex={0} aria-label="Monthly breakdown grid">
    <table className="stats-grid" aria-label={"Monthly coaching counts for " + driver}>
      <thead><tr><th scope="col">Coaching type</th>{months.map(month =>
        <th key={month} scope="col"><abbr title={monthLabel(month)}>{monthLabel(month).slice(0, 3)}</abbr></th>)}<th scope="col">Total</th></tr></thead>
      {groups.map(({kind, totals, byType}) => <tbody key={kind}>
        <tr className="coaching-subtotal"><th scope="row">{kind === "positive" ? "Positive coaching" : "Incidents"}</th>
          {totals.map((count, i) => <td key={months[i]}>{countCell(months[i], "", count, kind)}</td>)}<td>{sum(totals)}</td></tr>
        {[...byType].sort(([a], [b]) => a.localeCompare(b)).map(([type, counts]) =>
        <tr key={type}><th scope="row">{type}</th>{counts.map((count, i) =>
          <td key={months[i]}>{countCell(months[i], type, count, kind)}</td>)}<td>{sum(counts)}</td></tr>)}</tbody>)}
    </table>
  </div>;
}
BreakdownGrid.propTypes = { driver: PropTypes.string.isRequired, months: PropTypes.array.isRequired, rows: PropTypes.array.isRequired,
  cellLink: PropTypes.func.isRequired, linkState: PropTypes.object.isRequired };

export default function DriverBreakdown({ driver, startMonth, end, cellLink, linkState }) {
  const panelId = useId();
  const [open, setOpen] = useState(true);
  const start = startMonth || monthOffset(end, -11);
  const split = start.slice(0, 4) !== end.slice(0, 4);
  const first = useDashboardRequest("dashboardStats", { driver, start, end: split ? start.slice(0, 4) + "-12" : end });
  const second = useDashboardRequest(split ? "dashboardStats" : "", { driver, start: end.slice(0, 4) + "-01", end });
  const months = Array.from({ length: 12 }, (_, i) => monthOffset(end, i - 11)).filter(month => month >= start);
  let content;
  if (first.error || second.error) {
    content = <p role="alert" className="notice">Couldn’t load the monthly breakdown. <button className="text-link" onClick={() => {
      if (first.error) first.retry();
      if (second.error) second.retry();
    }}>Retry breakdown</button></p>;
  } else if (!first.data || (split && !second.data)) {
    content = <p role="status" className="notice">Loading monthly breakdown…</p>;
  } else {
    content = <BreakdownGrid key={[driver, start, end].join("/")} driver={driver} months={months} rows={[...first.data.rows, ...(second.data?.rows || [])]}
      cellLink={cellLink} linkState={linkState} />;
  }
  return <section className="driver-breakdown" aria-labelledby="breakdown-heading">
    <h2 id="breakdown-heading"><button type="button" className="breakdown-toggle" aria-expanded={open}
      aria-controls={panelId} onClick={() => setOpen(!open)}>
      <ChevronRightIcon aria-hidden="true" /><span>Monthly coaching stats</span>
      <span className="breakdown-period">{monthLabel(start)} – {monthLabel(end)}</span>
    </button></h2>
    <div id={panelId} hidden={!open}>{open && content}</div>
  </section>;
}
DriverBreakdown.propTypes = { driver: PropTypes.string.isRequired, startMonth: PropTypes.string, end: PropTypes.string.isRequired,
  cellLink: PropTypes.func.isRequired, linkState: PropTypes.object.isRequired };
