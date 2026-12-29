import { useState } from "react";
import {
  SegmentedMeter, SegmentedMeterTrack, SegmentedMeterLegend, SegmentedMeterTooltip,
} from "./.beui/components/charts/segmented-meter";
import {
  AnimatedModal, AnimatedModalBody, AnimatedModalHeader, AnimatedModalTitle,
} from "./.beui/components/motion/animated-modal";
import { MorphicTooltipProvider } from "./.beui/components/premium/morphic-tooltip";

const shiftKinds = [
  { id: "early", label: "Early", color: "pika-early" },
  { id: "late", label: "Late", color: "pika-late" },
  { id: "night", label: "Night", color: "pika-night" },
  { id: "rest", label: "Rest", color: "pika-rest" },
];

function Breakdown({ label, segments, selected, onSelect, children }) {
  const [active, setActive] = useState(null);
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <SegmentedMeter
      label={label}
      className="pika-breakdown"
      segments={segments}
      max={total}
      selectedId={selected}
      activeId={active}
      onActiveChange={setActive}
      onSelect={(id) => {
        setActive(null);
        onSelect(id);
      }}
    >
      <SegmentedMeterTrack className="pika-meter-track">
        <SegmentedMeterTooltip edgeInset={26} className="pika-meter-tip">
          {segment => <span>{segment.label} · {segment.value} ({Math.round(segment.share * 100)}%)</span>}
        </SegmentedMeterTooltip>
      </SegmentedMeterTrack>
      {children}
    </SegmentedMeter>
  );
}

export function WorkShiftMeter({ counts, selected, onSelect }) {
  const segments = shiftKinds.map(kind => ({ ...kind, value: counts[kind.id] }))
    .filter(segment => segment.value > 0);
  if (!segments.length) return null;
  return (
    <div className="pika-shift-meter">
      <Breakdown label="Highlight shifts on the calendar" segments={segments}
        selected={selected} onSelect={id => onSelect(id === selected ? null : id)}>
        <SegmentedMeterLegend className="pika-shift-keys" />
      </Breakdown>
    </div>
  );
}

export function ChecklistMeter({ total, done, filter, onFilter }) {
  const segments = [
    { id: "done", label: "Done", value: done, color: "pika-done" },
    { id: "pending", label: "Pending", value: total - done, color: "pika-pending" },
  ].filter(segment => segment.value > 0);
  return (
    <div className="pika-checklist-meter">
      <div role="progressbar" className="visually-hidden" aria-label="Checklist completion"
        aria-valuemin={0} aria-valuemax={total || 1} aria-valuenow={done}
        aria-valuetext={total ? done + " of " + total + " tasks done" : "No tasks"} />
      {total > 0 ? (
        <Breakdown label="Filter checklist by progress" segments={segments}
          selected={filter === "all" ? null : filter}
          onSelect={id => onFilter(filter === id ? "all" : id)} />
      ) : <div className="pika-empty-track" aria-hidden="true" />}
    </div>
  );
}

export function CalendarSearch({ open, onOpenChange, onExitComplete, calendar, children }) {
  return (
    <AnimatedModal
      open={open}
      onOpenChange={onOpenChange}
      onExitComplete={onExitComplete}
      className={"pika-search-layer pika-search-" + calendar}
      panelClassName="pika-search-panel"
      backdropClassName="pika-search-scrim"
      viewportClassName="pika-search-viewport"
    >
      <MorphicTooltipProvider className="pika-action-tip">
        <AnimatedModalHeader className="pika-search-heading" closeLabel="Close search">
          <p className="eyebrow">{calendar} calendar</p>
          <AnimatedModalTitle>Find an event</AnimatedModalTitle>
        </AnimatedModalHeader>
      </MorphicTooltipProvider>
      <AnimatedModalBody className="pika-search-body">{children}</AnimatedModalBody>
    </AnimatedModal>
  );
}
