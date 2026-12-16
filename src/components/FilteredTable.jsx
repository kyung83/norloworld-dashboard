import { memo, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { useLocation } from "react-router-dom";
import Badge from "./Badge";
import ComboBox from "./ComboBox";
import ComboBoxGroup from "./ComboBoxGroup";
import { useDashboardRequest } from "../dashboardApi";

const columns = [
  ["driver", "Driver Name"], ["terminal", "Terminal"], ["date", "Date Time"],
  ["incident", "Incident"], ["author", "Documented by"], ["type", "Type"],
  ["amount", "Amount $ Ticket or Damage"], ["category", "CSA BASIC Category & Group Description"],
  ["points", "CSA Points"], ["attachments", "Attachment"], ["action", "Action"], ["status", "Status"]
];
const labels = { driver: "By Drivers", terminal: "By Terminal", type: "By Incident Type", status: "By Status" };
const freshFilters = () => ({ driver: [], terminal: [], type: [], status: [], start: "", end: "", period: "" });

function legacyDay(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function readFilters(search) {
  const q = new URLSearchParams(search);
  const driver = q.get("driver");
  return { ...freshFilters(), driver: driver && driver !== "undefined" ? [driver] : [],
    start: q.get("start") || legacyDay(q.get("startMonth")), end: q.get("end") || legacyDay(q.get("endMonth")),
    period: q.get("period") === "stats" ? "stats" : "" };
}
function options(names) {
  return [...new Set(names.filter(Boolean))].map(name => ({ id: name, name }));
}

const IncidentTable = memo(function IncidentTable({ records }) {
  return <div className="table-scroll"><table className="incident-table">
    <thead><tr>{columns.map(([key, label]) => <th scope="col" key={key}>{label}</th>)}</tr></thead>
    <tbody>{records.map(record => <tr key={record.id}>
      {columns.map(([key]) => <td key={key}>{key === "attachments"
        ? record.attachments.filter(url => /^https?:\/\//i.test(url)).map((url, i) =>
          <a className="block underline" key={url + i} href={url} target="_blank" rel="noreferrer">File {i + 1}</a>)
        : record[key]}</td>)}
    </tr>)}</tbody>
  </table></div>;
});
IncidentTable.propTypes = { records: PropTypes.array.isRequired };

function IncidentList({ search }) {
  const [draft, setDraft] = useState(() => readFilters(search));
  const [applied, setApplied] = useState(draft);
  const [termed, setTermed] = useState(() => new URLSearchParams(search).get("termed") === "1");
  const [page, setPage] = useState(1);
  const lookups = useDashboardRequest("getIncidentTypes");
  const history = useDashboardRequest(termed ? "dashboardDrivers" : "");
  const result = useDashboardRequest("dashboardPage", { ...applied, termed: termed ? 1 : 0, page });
  const choices = useMemo(() => {
    const drivers = lookups.data?.drivers || [];
    return { driver: options([...drivers.map(d => d[0]), ...(history.data?.drivers || [])]), terminal: options(drivers.map(d => d[1])),
      status: options(drivers.map(d => d[2])), type: (lookups.data?.types || []).map(group =>
        ({ columnName: group.columnName, items: options(group.items) })) };
  }, [lookups.data, history.data]);
  const data = result.data;
  const invalidDates = draft.start && draft.end && draft.start > draft.end;
  const first = data?.total ? (data.page - 1) * data.pageSize + 1 : 0;
  const last = first + (data?.records.length || 0) - 1;

  function add(key, item) {
    if (item && !draft[key].includes(item.name)) setDraft({ ...draft, [key]: [...draft[key], item.name] });
  }
  function clear() {
    const empty = freshFilters();
    setDraft(empty);
    setApplied(empty);
    setPage(1);
  }
  return <section aria-label="Coaching incidents">
    <form onSubmit={event => { event.preventDefault(); if (!invalidDates) { setApplied(draft); setPage(1); } }}>
      <div className="filter-grid">
        {Object.entries(labels).map(([key, label]) => {
          const Picker = key === "type" ? ComboBoxGroup : ComboBox;
          return <Picker key={key} title={label} items={choices[key]} selectedPerson={null} setSelectedPerson={item => add(key, item)} />;
        })}
        {["start", "end"].map(key => <label key={key} className="field-label">
          {key === "start" ? "Start date" : "End date"}
          <input type="date" className="field-input" value={draft[key]}
            onChange={e => setDraft({ ...draft, [key]: e.target.value, period: "" })} />
        </label>)}
      </div>
      {lookups.error && <p role="alert">Couldn’t load filter choices. <button className="text-link" type="button" onClick={lookups.retry}>Retry filters</button></p>}
      {history.error && <p role="alert">Could not load historical driver names. <button className="text-link" type="button" onClick={history.retry}>Retry driver names</button></p>}
      <div className="flex flex-wrap gap-2">
        {Object.keys(labels).flatMap(key => draft[key].map(text => <Badge key={key + text} text={text}
          onClick={() => setDraft({ ...draft, [key]: draft[key].filter(name => name !== text) })} />))}
      </div>
      {invalidDates && <p role="alert">End date must be on or after start date.</p>}
      <div className="my-4 flex flex-wrap items-center gap-3">
        <button className="primary-button" type="submit" disabled={Boolean(invalidDates)}>Filter</button>
        <button className="secondary-button" type="button" onClick={clear}>Clear</button>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" role="switch" checked={termed}
          onChange={e => { setTermed(e.target.checked); setPage(1); }} />Show termed drivers</label>
      </div>
    </form>
    {result.error ? <p role="alert">Couldn’t load incidents. <button className="text-link" onClick={result.retry}>Retry incidents</button></p>
      : !data ? <p role="status">Loading incidents…</p>
      : <><div className="table-toolbar"><p aria-live="polite">{data.total
          ? first.toLocaleString() + "–" + last.toLocaleString() + " of " + data.total.toLocaleString()
          : "0 incidents"}</p>
        <nav aria-label="Incident pages" className="flex gap-2">
          <button className="secondary-button" disabled={data.page <= 1} onClick={() => setPage(data.page - 1)}>Previous</button>
          <button className="secondary-button" disabled={last >= data.total || !data.total} onClick={() => setPage(data.page + 1)}>Next</button>
        </nav></div>
        {data.records.length ? <IncidentTable records={data.records} /> : <p>No incidents match these filters.</p>}
      </>}
  </section>;
}
IncidentList.propTypes = { search: PropTypes.string.isRequired };

export default function FilteredTable() {
  const { search } = useLocation();
  return <IncidentList key={search} search={search} />;
}
