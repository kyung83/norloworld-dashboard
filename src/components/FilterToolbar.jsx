import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { ChevronDownIcon, FunnelIcon } from "@heroicons/react/24/outline";

export default function FilterToolbar({ scope, children, onSubmit, onClear, disabled, extra, leading, periodControl, summary }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { setOpen(false); }, [scope]);
  return <div className={leading ? "filter-toolbar incident-toolbar" : "filter-toolbar"}>
    <div className="toolbar-line">
    {leading && <div className="driver-search" role="search" aria-label="Driver search">{leading}</div>}
    {periodControl}
    <button className="primary-button filter-toggle" type="button" aria-expanded={open} aria-controls="coaching-filters"
      onClick={() => setOpen(!open)}>
      <FunnelIcon aria-hidden="true" /> Filters <ChevronDownIcon className="chevron" aria-hidden="true" />
    </button>
    </div>
    {summary}
    <form key={scope} id="coaching-filters" className={open ? "filter-form is-open" : "filter-form"} onSubmit={event => {
      event.preventDefault();
      if (onSubmit()) setOpen(false);
    }}>
      <div className="filter-fields">{children}
        <div className="form-actions">
          <button type="submit" className="primary-button" disabled={disabled}>Apply filters</button>
          <button type="button" className="secondary-button" onClick={onClear}>Clear</button>
        </div>
      </div>
      {extra}
    </form>
  </div>;
}
FilterToolbar.propTypes = {
  children: PropTypes.node.isRequired, onSubmit: PropTypes.func.isRequired, onClear: PropTypes.func.isRequired,
  scope: PropTypes.string, disabled: PropTypes.bool, extra: PropTypes.node, leading: PropTypes.node, periodControl: PropTypes.node, summary: PropTypes.node
};
