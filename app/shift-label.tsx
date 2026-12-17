import { mobileEventCode, rosterShiftModifier } from "./roster-domain";

/** Both calendar views use the same responsive label, including compact EXT and RDOT codes. */
export function ShiftLabel({ title, show = true }: { title?: string; show?: boolean }) {
  const shiftModifier = title && rosterShiftModifier(title);
  const code = title ? mobileEventCode(title) : "?";
  return (
    <>
      <span className="mobile-event-summary" aria-hidden="true">
        <span className={`mobile-event-code${shiftModifier ? " mobile-event-code-modified" : ""}`}>{show ? code : ""}</span>
      </span>
      <span className="event-title">{show ? code : ""}</span>
    </>
  );
}
