import { HashRouter, Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { FilteredTable } from "./components";
import { queryString } from "./dashboardApi";
import { reportRange } from "./reportMonths";

function StatsBookmark() {
  const { search, state } = useLocation();
  const query = new URLSearchParams(search);
  const driver = query.get("driver")?.trim();
  if (!driver) return <Navigate replace to="/" state={{ focusDriver: true }} />;
  const year = query.get("year") || String(new Date().getFullYear());
  const first = query.get("first") || "01", last = query.get("last") || "12";
  const range = reportRange(year, first, last);
  const params = range ? { month: range.end, reportYear: year, reportFirst: first, reportLast: last } : {};
  return <Navigate replace to={"/?" + queryString({ driver, ...params })} state={state} />;
}

export default function App() {
  return <HashRouter>
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault();
      document.getElementById("main-content").focus();
    }}>Skip to content</a>
    <header className="app-header">
      <Link className="brand" to="/" aria-label="Coaching Dashboard home">
        <span className="brand-logo"><img src={import.meta.env.BASE_URL + "northern-logistics-logo.png"} alt="Northern Logistics" /></span>
        <span className="brand-title">Coaching Dashboard</span>
      </Link>
      <a className="site-switch" href="../norloworld/"><span aria-hidden="true">📝</span> Coaching form</a>
    </header>
    <main id="main-content" tabIndex={-1}>
      <Routes>
        <Route path="/" element={<FilteredTable />} />
        <Route path="/stats" element={<StatsBookmark />} />
      </Routes>
    </main>
  </HashRouter>;
}
