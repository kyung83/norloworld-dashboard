import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ComboBox from "./ComboBox";
import { queryString, useDashboardRequest } from "../dashboardApi";

const months = Array.from({ length: 12 }, (_, i) => ({
  value: String(i + 1).padStart(2, "0"), name: new Date(2000, i, 1).toLocaleString("en-US", { month: "long" })
}));
const currentYear = new Date().getFullYear();
const years = Array.from({ length: 20 }, (_, i) => currentYear - i);
const initial = { driver: "", year: String(currentYear), first: "01", last: "12" };

export default function StatsTable() {
  const [draft, setDraft] = useState(initial);
  const [selection, setSelection] = useState(null);
  const [message, setMessage] = useState("");
  const roster = useDashboardRequest("dashboardDrivers");
  const choices = useMemo(() => (roster.data?.drivers || []).map(name => ({ id: name, name })), [roster.data]);
  const result = useDashboardRequest(selection ? "dashboardStats" : "", selection || {});
  const change = (key, value) => {
    setDraft(prev => ({ ...prev, [key]: value }));
    setMessage("");
    setSelection(null);
  };
  const params = { driver: draft.driver, start: draft.year + "-" + draft.first, end: draft.year + "-" + draft.last };
  const valid = draft.driver && draft.first <= draft.last;
  const endDay = new Date(Number(draft.year), Number(draft.last), 0).getDate();
  const drilldown = "/?" + queryString({ driver: draft.driver, start: params.start + "-01",
    end: params.end + "-" + endDay, period: "stats", termed: 1 });

  return <section aria-label="Driver statistics">
    <form onSubmit={e => { e.preventDefault();
      if (valid) setSelection(params);
      else setMessage(draft.driver ? "Check the month range." : "Select a driver.");
    }}>
      <div className="filter-grid stats-filters">
        <ComboBox title="Driver" items={choices} selectedPerson={draft.driver ? { name: draft.driver } : null}
          setSelectedPerson={value => change("driver", value?.name || "")} />
        <label className="field-label">Year<select aria-label="Year" className="field-input" value={draft.year}
          onChange={e => change("year", e.target.value)}>{years.map(y => <option key={y}>{y}</option>)}</select></label>
        {["first", "last"].map(key => <label className="field-label" key={key}>
          {key === "first" ? "Start month" : "End month"}
          <select aria-label={key === "first" ? "Start month" : "End month"} className="field-input" value={draft[key]} onChange={e => change(key, e.target.value)}>
            {months.map(m => <option key={m.value} value={m.value}>{m.name}</option>)}
          </select>
        </label>)}
      </div>
      {roster.error && <p role="alert">Couldn’t load drivers. <button type="button" className="text-link" onClick={roster.retry}>Retry drivers</button></p>}
      <div className="my-4 flex flex-wrap items-center gap-3">
        <button className="primary-button" type="submit">Filter</button>
        <button className="secondary-button" type="button" onClick={() => { setDraft(initial); setSelection(null); setMessage(""); }}>Clear</button>
        {valid && <Link className="text-link" to={drilldown}>Go to Dashboard</Link>}
      </div>
    </form>
    {message && <p role="alert">{message}</p>}
    {selection && (result.error ? <p role="alert">Couldn’t load stats. <button className="text-link" onClick={result.retry}>Retry stats</button></p>
      : !result.data ? <p role="status">Loading stats…</p>
      : result.data.rows.length ? <div className="table-scroll"><table className="stats-table">
        <thead><tr>{["Year", "Month", "Reason", "Count"].map(label => <th scope="col" key={label}>{label}</th>)}</tr></thead>
        <tbody>{result.data.rows.map(r => <tr key={r.month + r.reason}><td>{r.month.slice(0, 4)}</td>
          <td>{months[Number(r.month.slice(5)) - 1].name}</td><td>{r.reason}</td><td>{r.count}</td></tr>)}</tbody>
      </table></div> : <p>No incidents match this selection.</p>)}
  </section>;
}
