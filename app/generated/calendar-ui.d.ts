import type { ReactElement, ReactNode } from "react";
import type { RosterShiftTone } from "../roster-domain";

export function WorkShiftMeter(props: {
  counts: Record<RosterShiftTone, number>;
  selected: RosterShiftTone | null;
  onSelect: (tone: RosterShiftTone | null) => void;
}): ReactElement | null;

export function ChecklistMeter(props: {
  total: number;
  done: number;
  filter: "all" | "pending" | "done";
  onFilter: (value: "all" | "pending" | "done") => void;
}): ReactElement;

export function CalendarSearch(props: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onExitComplete: () => void;
  calendar: "personal" | "work";
  children: ReactNode;
}): ReactElement;
