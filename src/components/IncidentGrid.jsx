import { useId, useState, useSyncExternalStore } from "react";
import PropTypes from "prop-types";
import { ChevronRightIcon, PaperClipIcon } from "@heroicons/react/20/solid";

const columns = ["Driver", "Date & time", "Coaching type", "Description", "Submitted by", "Status"];
const monthlyDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const display = value => value === "" || value == null ? "—" : value;
const smallScreen = window.matchMedia("(max-width: 800px)");
function subscribeScreen(listener) {
  smallScreen.addEventListener("change", listener);
  return () => smallScreen.removeEventListener("change", listener);
}
const isSmallScreen = () => smallScreen.matches;

function dateParts(value) {
  const match = /^(\d{4}-\d{2}-\d{2})(?: (\d{2}):(\d{2})(?::\d{2})?)?$/.exec(value);
  if (!match) return [display(value), ""];
  const date = new Date(match[1] + "T00:00:00Z");
  if (Number.isNaN(date.valueOf())) return [value, ""];
  if (!match[2]) return [monthlyDate.format(date), ""];
  const hour = Number(match[2]);
  return [monthlyDate.format(date), (hour % 12 || 12) + ":" + match[3] + (hour < 12 ? " AM" : " PM")];
}

function IncidentDetails({ record, mobile }) {
  const links = (record.attachments || []).filter(url => /^https?:\/\//i.test(url));
  const amount = record.amount;
  return <dl className="detail-grid">
    <div className="detail-wide"><dt>Description</dt><dd>{display(record.incident)}</dd></div>
    <div className="detail-wide"><dt>Action</dt><dd>{display(record.action)}</dd></div>
    {mobile && <><div><dt>Submitted by</dt><dd>{display(record.author)}</dd></div>
      <div><dt>Status</dt><dd>{display(record.status)}</dd></div></>}
    <div><dt>Ticket or damage cost</dt><dd>{typeof amount === "number" ? dollars.format(amount) : display(amount)}</dd></div>
    <div><dt>CSA BASIC category</dt><dd>{display(record.category)}</dd></div>
    <div><dt>CSA points</dt><dd>{display(record.points)}</dd></div>
    <div><dt>Attachments</dt><dd>{links.length ? links.map((url, i) =>
      <a key={i} href={url} target="_blank" rel="noreferrer"><PaperClipIcon aria-hidden="true" />File {i + 1}</a>) : "—"}</dd></div>
  </dl>;
}
IncidentDetails.propTypes = { record: PropTypes.object.isRequired, mobile: PropTypes.bool };

function IncidentRow({ record, driverView, mobile, onSelectDriver }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const [date, time] = dateParts(record.date);
  const identity = driverView ? record.terminal || "Unassigned terminal" : record.driver;
  const nameButton = !driverView && <button type="button" className="driver-name" onClick={() => onSelectDriver(record.driver)}>{identity}</button>;
  const disclosure = <button type="button" className={driverView ? "driver-button" : "incident-chevron"}
    aria-label={(open ? "Collapse" : "Expand") + " coaching record for " + record.driver + ", " + record.date}
    aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
    <ChevronRightIcon aria-hidden="true" />{driverView && <span>{identity}</span>}
  </button>;
  if (mobile) return <li className="incident-item">
    {driverView ? <button className="summary-button" aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)}>
      <span className="summary-meta"><strong>{identity}</strong><span>{date} {time}</span></span>
      <span className="summary-type">{display(record.type)}</span>
      <ChevronRightIcon aria-hidden="true" />
    </button> : <div className="terminal-incident-mobile">
      {nameButton}<span className="incident-time">{date} {time}</span>
      <span className="summary-type">{display(record.type)}</span>{disclosure}
    </div>}
    {open && <div id={id}><IncidentDetails record={record} mobile /></div>}
  </li>;
  return <>
    <tr className="incident-row">
      <th scope="row"><div className="incident-actions">{disclosure}{nameButton}</div></th>
      <td className="date-cell">{date} <span>{time}</span></td><td>{display(record.type)}</td>
      <td className="preview-cell"><span>{display(record.incident)}</span></td><td>{display(record.author)}</td>
      <td>{record.status ? <span className={String(record.status).toLowerCase() === "active" ? "status active-status" : "status"}>{record.status}</span> : "—"}</td>
    </tr>
    {open && <tr id={id} className="detail-row"><td colSpan={columns.length}><IncidentDetails record={record} /></td></tr>}
  </>;
}
IncidentRow.propTypes = { record: PropTypes.object.isRequired, driverView: PropTypes.bool, mobile: PropTypes.bool, onSelectDriver: PropTypes.func };


export default function IncidentGrid({ records, driverView, onSelectDriver, sort, onSort }) {
  const mobile = useSyncExternalStore(subscribeScreen, isSmallScreen);
  const headers = driverView ? ["Terminal", ...columns.slice(1)] : columns;
  const rows = records.map(record => <IncidentRow key={record.id} record={record} driverView={driverView} mobile={mobile} onSelectDriver={onSelectDriver} />);
  const sortColumns = { "Date & time": "date", "Coaching type": "type" };
  function sortButton(label) {
    const column = sortColumns[label];
    const active = sort?.startsWith(column);
    const arrow = active ? (sort.endsWith("asc") ? "↑" : "↓") : "↕";
    return <button className="grid-sort" type="button" onClick={() => onSort(column)}
      aria-label={"Sort by " + label + (active ? (sort.endsWith("asc") ? ", currently ascending" : ", currently descending") : "")}>
      {label} <span aria-hidden="true">{arrow}</span></button>;
  }
  return <div className="grid-scroll" role="region" aria-label="Coaching record details" tabIndex={mobile ? undefined : 0}>
    {mobile && onSort && <div className="mobile-sorts" role="group" aria-label="Sort records">
      {sortButton("Date & time")}{sortButton("Coaching type")}</div>}
    {mobile ? <ul className="incident-list">{rows}</ul> :
      <table className="incident-grid" aria-label="Coaching records">
        <colgroup>{headers.map((label, i) => <col className={"col-" + i} key={label} />)}</colgroup>
        <thead><tr>{headers.map(label => <th scope="col" key={label}
          aria-sort={onSort && sortColumns[label] && sort.startsWith(sortColumns[label]) ? (sort.endsWith("asc") ? "ascending" : "descending") : undefined}>
          {onSort && sortColumns[label] ? sortButton(label) : label}</th>)}</tr></thead>
        <tbody>{rows}</tbody>
      </table>}
  </div>;
}
IncidentGrid.propTypes = { records: PropTypes.array.isRequired, driverView: PropTypes.bool, onSelectDriver: PropTypes.func, sort: PropTypes.string, onSort: PropTypes.func };
