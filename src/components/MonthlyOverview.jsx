import { useId, useState } from "react";
import PropTypes from "prop-types";
import { ChevronRightIcon } from "@heroicons/react/20/solid";
import IncidentGrid from "./IncidentGrid";
import TerminalTrend from "./TerminalTrend";
import { useDashboardRequest } from "../dashboardApi";

export function MonthlyHistory({ first, filters, driverView = false, onSelectDriver, onSort }) {
  const [batch, setBatch] = useState({ page: 1, previous: [], limit: 10 });
  const next = useDashboardRequest(batch.page > 1 ? "dashboardPage" : "", { ...filters, page: batch.page, pageSize: 10 });
  const current = batch.page === 1 ? first : next.data;
  const byId = new Map(batch.previous.map(record => [record.id, record]));
  for (const record of current?.records || []) byId.set(record.id, record);
  const records = [...byId.values()];
  const visible = records.slice(0, batch.limit);
  function showMore() {
    const limit = batch.limit + 10;
    if (records.length > batch.limit) setBatch({ ...batch, limit });
    else setBatch({ page: current.page + 1, previous: records, limit });
  }
  return <>
    {visible.length ? <IncidentGrid records={visible} driverView={driverView} onSelectDriver={onSelectDriver} sort={filters.sort} onSort={onSort} /> : <p className="notice">No matching records for this period.</p>}
    {next.error ? <p className="history-footer" role="alert">Couldn’t load more records. <button className="text-link" onClick={next.retry}>Retry</button></p>
      : !current ? <p className="history-footer" role="status">Loading more records…</p>
      : (visible.length < records.length || current.page * current.pageSize < current.total) && <div className="history-footer">
        <span>{visible.length} of {current.total.toLocaleString()}</span>
        <button className="secondary-button" onClick={showMore}>Show 10 more</button>
      </div>}
  </>;
}
MonthlyHistory.propTypes = { first: PropTypes.object.isRequired, filters: PropTypes.object.isRequired, driverView: PropTypes.bool, onSelectDriver: PropTypes.func, onSort: PropTypes.func };

function TerminalRecords({ filters, onSelectDriver }) {
  const result = useDashboardRequest("dashboardPage", { ...filters, pageSize: 10 });
  if (result.error) return <p role="alert" className="notice">Couldn’t load incidents. <button className="text-link" onClick={result.retry}>Retry</button></p>;
  if (!result.data) return <p role="status" className="notice">Loading incidents…</p>;
  return <MonthlyHistory first={result.data} filters={filters} onSelectDriver={onSelectDriver} />;
}
TerminalRecords.propTypes = { filters: PropTypes.object.isRequired, onSelectDriver: PropTypes.func.isRequired };

function TerminalRow({ group, filters, expanded, toggle, color, onSelectDriver }) {
  const id = useId();
  const name = group.terminal || "Unassigned terminal";
  const row = <>
    <span className="terminal-name">{group.count > 0 && <ChevronRightIcon aria-hidden="true" />}
      {color && <i className="terminal-swatch" aria-hidden="true" style={{ backgroundColor: color }} />}{name}</span>
    <span className="terminal-count">{group.count.toLocaleString()}</span>
    <span className="latest-date">{group.latest ? group.latest.slice(0, 10) : "—"}</span>
  </>;
  return <li>
    {group.count ? <button className="terminal-line" aria-expanded={expanded} aria-controls={expanded ? id : undefined}
      aria-label={name + ", " + group.count + " incidents, latest " + (group.latest.slice(0, 10) || "unknown")} onClick={toggle}>{row}</button>
      : <div className="terminal-line terminal-empty">{row}</div>}
    {expanded && group.count > 0 && <div id={id} className="terminal-records">
      <TerminalRecords onSelectDriver={onSelectDriver} filters={{ ...filters, terminal: group.terminal ? [group.terminal] : [], unassigned: group.terminal ? "" : 1 }} />
    </div>}
  </li>;
}
TerminalRow.propTypes = { group: PropTypes.object.isRequired, filters: PropTypes.object.isRequired, expanded: PropTypes.bool.isRequired, toggle: PropTypes.func.isRequired, color: PropTypes.string, onSelectDriver: PropTypes.func.isRequired };

const palette = ["#287345", "#4786b1", "#c67d36", "#876393", "#488a88", "#ba6264", "#737c42", "#637695"];

export default function MonthlyOverview({ data, filters, opened, onOpen, onViewMonth, onSelectDriver }) {
  const { groups, trend } = data;
  // The API returns the same full terminal list for every month and filter.
  const colors = new Map([["", "#6b7280"]]);
  data.terminals.forEach((terminal, i) => {
    const color = terminal.trim().toLowerCase() === "clare" ? "#2455c3"
      : palette[i] || "hsl(" + Math.round(i * 137.508 % 360) + " 46% 43%)";
    colors.set(terminal, color);
  });
  return <div className={trend ? "monthly-workspace" : undefined}><div className="terminal-overview">
    <div className="terminal-line overview-columns"><span>Terminal</span><span>Incidents</span><span>Latest incident</span></div>
    <ul aria-label="Terminal summaries">{groups.map(group => <TerminalRow key={group.terminal} group={group} filters={filters} onSelectDriver={onSelectDriver}
      color={trend ? colors.get(group.terminal) : undefined}
      expanded={opened === group.terminal} toggle={() => onOpen(opened === group.terminal ? null : group.terminal)} />)}</ul>
    {!groups.length && <p className="notice">No terminals match these filters.</p>}
  </div>
    {trend && <TerminalTrend months={trend} groups={groups} colors={colors} currentMonth={data.currentMonth} onView={onViewMonth} />}
  </div>;
}
MonthlyOverview.propTypes = { data: PropTypes.object.isRequired, filters: PropTypes.object.isRequired, opened: PropTypes.string,
  onOpen: PropTypes.func.isRequired, onViewMonth: PropTypes.func.isRequired, onSelectDriver: PropTypes.func.isRequired };
