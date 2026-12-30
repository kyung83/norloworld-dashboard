import { useEffect, useMemo, useRef, useState } from "react";
import PropTypes from "prop-types";
import { useLocation, useNavigate } from "react-router-dom";
import ComboBox from "./ComboBox";
import ComboBoxGroup from "./ComboBoxGroup";
import FilterToolbar from "./FilterToolbar";
import MonthlyOverview, { MonthlyHistory } from "./MonthlyOverview";
import DriverBreakdown from "./DriverBreakdown";
import ReportingMonth from "./ReportingMonth";
import { currentMonth, incidentMonthDates, monthLabel, reportRange, validMonth } from "../reportMonths";
import { queryString, useDashboardRequest } from "../dashboardApi";

const labels = { terminal: "Terminal", type: "Coaching type", status: "Status" };
const placeholders = { terminal: "All terminals", type: "All types", status: "All statuses" };
const freshFilters = () => ({ driver: [], terminal: [], type: [], status: [], start: "", end: "", period: "" });
const normalized = value => value.trim().replace(/\s+/g, " ").toLowerCase();

function legacyDay(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-");
}
function readFilters(q) {
  const filters = freshFilters();
  for (const key of ["driver", ...Object.keys(labels)]) {
    filters[key] = [...new Set(q.getAll(key).filter(value => value && value !== "undefined"))];
  }
  filters.start = q.get("start") || legacyDay(q.get("startMonth"));
  filters.end = q.get("end") || legacyDay(q.get("endMonth"));
  filters.period = q.get("period") === "stats" ? "stats" : "";
  if (filters.period && q.get("kind") === "positive") filters.kind = "positive";
  return filters;
}
function options(names) {
  return [...new Set(names.filter(Boolean))].sort((a, b) => a.localeCompare(b)).map(name => ({ id: name, name }));
}
function dateRangeLabel({ start, end }) {
  if (start && end) return start + " – " + end;
  if (start) return "From " + start;
  if (end) return "Through " + end;
  return "";
}
function IncidentList({ search, scope, lookups }) {
  const navigate = useNavigate();
  const { state, key } = useLocation();
  const listHeading = useRef(null);
  const driverHeading = useRef(null);
  const query = new URLSearchParams(search);
  const applied = readFilters(query);
  const [edit, setEdit] = useState(null);
  if (edit && edit.scope !== scope) setEdit(null);
  const draft = edit?.scope === scope ? edit.values : applied;
  const setDraft = values => setEdit({ scope, values });
  const single = applied.driver.length === 1;
  const customRange = Boolean(applied.start || applied.end || applied.period);
  const allHistory = single && !customRange && (!query.has("month") || query.get("history") === "all");
  const sort = ["date-asc", "type-asc", "type-desc"].includes(query.get("sort")) ? query.get("sort") : "date-desc";
  const month = query.get("month") || (customRange ? "" : currentMonth());
  const rangeMonth = applied.start && applied.end && applied.start.slice(0, 7) === applied.end.slice(0, 7)
    ? applied.start.slice(0, 7) : "";
  const selectedMonth = month || rangeMonth;
  // Earlier API deployments filter by explicit dates and ignore the month parameter.
  const monthDates = single && validMonth(month) && !applied.start && !applied.end
    ? incidentMonthDates(month, applied.period === "stats") : {};
  const criteria = { ...applied, ...(!allHistory && { ...monthDates, month }), sort };
  const result = useDashboardRequest(single ? "dashboardPage" : "", { ...criteria, pageSize: 10 });
  const data = result.data;
  const positive = (data?.kind || applied.kind) === "positive";
  const registerSearch = single ? state?.registerSearch ?? ("?" + queryString({ month: query.get("breakdownEnd") || selectedMonth || currentMonth() })) : search;
  const overviewQuery = new URLSearchParams(registerSearch);
  const overviewFilters = readFilters(overviewQuery);
  const overviewMonth = overviewQuery.get("month") || (overviewFilters.start || overviewFilters.end || overviewFilters.period ? "" : currentMonth());
  const overviewCriteria = { ...overviewFilters, month: overviewMonth };
  const overview = useDashboardRequest("dashboardSummary", overviewCriteria);
  const choices = useMemo(() => {
    const drivers = lookups.data?.drivers || [];
    return { driver: options(drivers.map(d => d[0])), terminal: options([...drivers.map(d => d[1]), ...(overview.data?.terminals || [])]),
      status: options(drivers.map(d => d[2])), type: (lookups.data?.types || []).filter(group =>
        normalized(group.columnName) !== "gold star").map(group =>
        ({ columnName: group.columnName, items: options(group.items) })) };
  }, [lookups.data, overview.data?.terminals]);
  const driver = single && choices.driver.find(item => normalized(item.name) === normalized(applied.driver[0]));
  const report = { reportFirst: query.get("reportFirst"), reportLast: query.get("reportLast"), reportYear: query.get("reportYear") };
  const range = reportRange(report.reportYear, report.reportFirst, report.reportLast);
  const end = range?.end || [query.get("breakdownEnd"), selectedMonth, applied.end.slice(0, 7)].find(validMonth) || currentMonth();
  const windowParams = range ? report : { breakdownEnd: end };
  const ordinaryFilters = applied.period === "stats" ? state?.ordinaryFilters || { ...applied, type: [] } : applied;
  const driverPeriodLabel = allHistory ? "All dates" : dateRangeLabel(applied) || (validMonth(selectedMonth) ? monthLabel(selectedMonth) : "");
  const overviewPeriodLabel = dateRangeLabel(overviewFilters) || (validMonth(overviewMonth) ? monthLabel(overviewMonth) : "");
  const invalidDates = draft.start && draft.end && draft.start > draft.end;
  function show(filters, nextMonth = month, breakdown = windowParams) {
    navigate({ pathname: "/", search: queryString({ ...filters, month: allHistory && filters.driver.length === 1 ? "" : nextMonth, ...breakdown, sort: single ? sort : "" }) },
      { state: single ? { registerSearch, ordinaryFilters: filters.period === "stats" ? ordinaryFilters : undefined } : null });
  }
  function changeReportingMonth(nextMonth) {
    const clean = filters => ({ ...filters, start: "", end: "", period: "", kind: "", month: nextMonth });
    const overviewSearch = queryString({ ...clean(overviewFilters), opened: overviewQuery.get("opened") });
    const driverFilters = { ...clean(ordinaryFilters), month: allHistory ? "" : nextMonth, breakdownEnd: nextMonth, sort };
    navigate({ pathname: "/", search: single ? queryString(driverFilters) : overviewSearch },
      { state: single ? { registerSearch: "?" + overviewSearch } : null });
  }
  function cellLink(period, type, kind) {
    return "/?" + queryString({ driver: driver.name, month: period, period: "stats", kind, type, sort, ...windowParams });
  }
  function showAll() {
    navigate({ pathname: "/", search: queryString({ driver: applied.driver, sort, ...windowParams }) },
      { state: { registerSearch, focusIncidents: true } });
  }
  function changeSort(column) {
    const next = new URLSearchParams(search);
    const ascending = sort === column + "-desc" || (!sort.startsWith(column) && column === "type");
    next.set("sort", column + (ascending ? "-asc" : "-desc"));
    navigate({ pathname: "/", search: next.toString() }, { state: { ...state, registerSearch, focusSelection: false, focusIncidents: true } });
  }
  function updateOverview(next) {
    if (single) navigate({ pathname: "/", search }, { replace: true, state: { registerSearch: "?" + next.toString() } });
    else navigate({ pathname: "/", search: next.toString() }, { replace: true });
  }
  function openTerminal(terminal) {
    const next = new URLSearchParams(registerSearch);
    if (terminal === null) next.delete("opened");
    else next.set("opened", terminal);
    updateOverview(next);
  }
  function selectDriver(name, nextMonth) {
    if (!name) return;
    navigate({ pathname: "/", search: queryString({ driver: name, breakdownEnd: nextMonth || currentMonth() }) },
      { state: { registerSearch, focusSelection: true } });
  }
  useEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => {
    if (state?.focusDriver) document.querySelector(".driver-search input")?.focus();
    if (state?.focusSelection && driverHeading.current) {
      driverHeading.current.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    if (state?.focusIncidents && listHeading.current) {
      const heading = listHeading.current;
      heading.focus({ preventScroll: true });
      const toolbar = document.querySelector(".incident-toolbar");
      window.scrollBy(0, heading.getBoundingClientRect().top - toolbar.offsetHeight - document.querySelector(".app-header").offsetHeight - 8);
    }
  }, [key, state]);
  function chip(key, name, label) {
    return <button key={key + name} type="button" className="filter-chip" aria-label={"Remove " + label}
      onClick={() => show({ ...applied, [key]: Array.isArray(applied[key]) ? applied[key].filter(v => v !== name) : "" })}>
      {label} <span aria-hidden="true">×</span></button>;
  }
  const chips = Object.keys(labels).flatMap(key => applied[key].map(name => chip(key, name, name)));
  if (!single) for (const name of applied.driver) {
    if (choices.driver.some(item => normalized(item.name) === normalized(name))) chips.push(chip("driver", name, name));
  }
  if (applied.start) chips.push(chip("start", applied.start, "From " + applied.start));
  if (applied.end) chips.push(chip("end", applied.end, "Through " + applied.end));

  return <section aria-labelledby="overview-title">
    <FilterToolbar scope={scope} leading={<ComboBox title="Find a driver" placeholder="Enter a driver’s name" items={choices.driver}
      selectedPerson={driver || null} setSelectedPerson={item => selectDriver(item?.name, end)} />}
      periodControl={<ReportingMonth value={end} onChange={changeReportingMonth} />} summary={<>
      {chips.length > 0 && <div className="filter-chips" aria-label="Applied filters">{chips}</div>}
      {lookups.error && <p role="alert">Couldn’t load driver and filter choices. <button className="text-link" onClick={lookups.retry}>Retry</button></p>}
    </>} onClear={() => { const empty = { ...freshFilters(), driver: single ? applied.driver : [] }; setDraft(empty); show(empty, single ? end : selectedMonth || currentMonth()); }}
      disabled={Boolean(invalidDates)} onSubmit={() => {
        if (invalidDates) return false;
        show(draft, draft.start || draft.end ? "" : month || end);
        return true;
      }} extra={invalidDates && <p role="alert">End date must be on or after start date.</p>}>
      {Object.entries(labels).map(([key, label]) => {
        const Picker = key === "type" ? ComboBoxGroup : ComboBox;
        return <div key={key}><Picker title={label} placeholder={placeholders[key]} items={choices[key]} selectedPerson={null}
          setSelectedPerson={item => { if (item && !draft[key].includes(item.name)) setDraft({ ...draft, [key]: [...draft[key], item.name] }); }} />
          {draft[key].length > 0 && <div className="filter-chips">{draft[key].map(name =>
            <button className="filter-chip" type="button" key={name} aria-label={"Deselect " + name}
              onClick={() => setDraft({ ...draft, [key]: draft[key].filter(v => v !== name) })}>{name} ×</button>)}</div>}
        </div>;
      })}
      <fieldset className="custom-date-range"><legend>Custom date range</legend><div>{["start", "end"].map(key => <label key={key} className="field-label">{key === "start" ? "Start date" : "End date"}
        <input type="date" className="field-input" value={draft[key]} onChange={e => setDraft({ ...draft, [key]: e.target.value, period: "" })} />
      </label>)}</div></fieldset>
    </FilterToolbar>
    <div className="board">
      {single && <section aria-labelledby="driver-title" className="selected-driver">
      <div className="board-heading">
        <h1 id="driver-title" ref={driverHeading} tabIndex={-1}>{driver?.name || "Driver history"}</h1>
          <button className="secondary-button" type="button" onClick={() => navigate({ pathname: "/", search: registerSearch },
            { state: { focusDriver: true } })}>Clear driver</button>
      </div>
      {driver && <DriverBreakdown key={[driver.name, range?.start, end].join("/")} driver={driver.name}
        startMonth={range?.start} end={end}
        cellLink={cellLink} linkState={{ registerSearch, ordinaryFilters, focusIncidents: true }} />}
      <div className="driver-list-heading"><h2 ref={listHeading} tabIndex={-1}>{positive ? "Positive coaching" : "Incidents"}
        {driverPeriodLabel && " · " + driverPeriodLabel}{applied.type.length === 1 && " · " + applied.type[0]}</h2>
        {data && <span aria-live="polite">{data.total.toLocaleString()} {positive ? "record" : "incident"}{data.total === 1 ? "" : "s"}</span>}
        {(!allHistory || applied.type.length > 0 || applied.terminal.length > 0 || applied.status.length > 0) &&
          <button type="button" className="secondary-button" onClick={showAll}>Show all incidents</button>}</div>
      {result.error ? <p className="notice" role="alert">Couldn’t load records. <button className="text-link" onClick={result.retry}>Retry</button></p>
        : !data ? <p className="notice" role="status">Loading records…</p>
        : <MonthlyHistory key={scope} first={data} filters={criteria} driverView onSort={changeSort} />}
      </section>}
      <div className="board-heading"><div><h1 id="overview-title">Terminal overview</h1>
        <p>{[overviewPeriodLabel, overview.data && overview.data.total.toLocaleString() + (overview.data.total === 1 ? " incident" : " incidents")].filter(Boolean).join(" · ")}</p>
      </div></div>
      {overview.error ? <p className="notice" role="alert">Couldn’t load the terminal overview. <button className="text-link" onClick={overview.retry}>Retry overview</button></p>
        : !overview.data ? <p className="notice" role="status">Loading terminal overview…</p>
        : <MonthlyOverview data={overview.data} filters={overviewCriteria} opened={overviewQuery.get("opened")} onOpen={openTerminal}
            onSelectDriver={name => selectDriver(name, overviewMonth || overviewFilters.end.slice(0, 7))}
            onViewMonth={changeReportingMonth} />}
    </div>
  </section>;
}
IncidentList.propTypes = { search: PropTypes.string.isRequired, scope: PropTypes.string.isRequired, lookups: PropTypes.object.isRequired };

export default function FilteredTable() {
  const { search } = useLocation();
  const lookups = useDashboardRequest("getIncidentTypes");
  const scope = new URLSearchParams(search);
  scope.delete("opened");
  return <IncidentList scope={scope.toString()} search={search} lookups={lookups} />;
}
