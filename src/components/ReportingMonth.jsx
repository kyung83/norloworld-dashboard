import { useEffect, useRef, useState } from "react";
import { Popover } from "@headlessui/react";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/20/solid";
import PropTypes from "prop-types";
import { currentMonth, monthLabel, monthOffset, validMonth } from "../reportMonths";

const numbers = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const names = numbers.map(n => monthLabel("2000-" + n).split(" ")[0]);

function MonthChoices({ value, choose }) {
  const [year, setYear] = useState(value.slice(0, 4));
  const buttons = useRef([]);
  const selectedIndex = Number(value.slice(5)) - 1;
  useEffect(() => { buttons.current[selectedIndex]?.focus(); }, [selectedIndex]);
  function move(event, index) {
    const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 }[event.key];
    if (!offset) return;
    event.preventDefault();
    buttons.current[Math.max(0, Math.min(11, index + offset))].focus();
  }
  return <>
    <div className="month-year">
      <button type="button" aria-label="Previous year" disabled={Number(year) <= 1000}
        onClick={() => setYear(String(Number(year) - 1))}><ChevronLeftIcon /></button>
      <input type="number" aria-label="Choose year" min="1000" max="9999" value={year}
        onChange={event => setYear(event.target.value)} />
      <button type="button" aria-label="Next year" disabled={Number(year) >= 9999}
        onClick={() => setYear(String(Number(year) + 1))}><ChevronRightIcon /></button>
    </div>
    <div className="month-choices">{numbers.map((number, index) => {
      const period = year + "-" + number;
      return <button type="button" key={number} ref={el => { buttons.current[index] = el; }}
        disabled={!validMonth(period)} aria-label={names[index] + " " + year} aria-pressed={value === period}
        onKeyDown={event => move(event, index)} onClick={() => choose(period)}>{names[index].slice(0, 3)}</button>;
    })}</div>
    <button type="button" className="this-month" onClick={() => choose(currentMonth())}>This month</button>
  </>;
}
MonthChoices.propTypes = { value: PropTypes.string.isRequired, choose: PropTypes.func.isRequired };

export default function ReportingMonth({ value, onChange }) {
  const label = monthLabel(value);
  return <div className="reporting-month" role="group" aria-label="Reporting month">
    <span className="month-caption">Reporting month</span>
    <div className="month-stepper">
      <button type="button" aria-label="Previous month" disabled={value === "1000-01"}
        onClick={() => onChange(monthOffset(value, -1))}><ChevronLeftIcon /></button>
      <Popover className="month-popover">
        {({ close }) => <>
          <Popover.Button className="month-trigger" aria-label={"Choose reporting month, " + label}>
            <span className="month-full">{label}</span><span className="month-short">{label.slice(0, 3)} {value.slice(0, 4)}</span>
          </Popover.Button>
          <Popover.Panel className="month-panel" role="dialog" aria-label="Choose reporting month">
            <MonthChoices value={value} choose={period => { close(); onChange(period); }} />
          </Popover.Panel>
        </>}
      </Popover>
      <button type="button" aria-label="Next month" disabled={value === "9999-12"}
        onClick={() => onChange(monthOffset(value, 1))}><ChevronRightIcon /></button>
    </div>
  </div>;
}
ReportingMonth.propTypes = { value: PropTypes.string.isRequired, onChange: PropTypes.func.isRequired };
