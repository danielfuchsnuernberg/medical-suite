import { expiryStatus, formatCalendarDate, isCalendarDate } from "@md/core";

// B156: an expiry that isn't a real calendar date (bad, or set aside by App.jsx as expiryBad) shows as such; it never breaks the screen
export default function ExpiryBadge({ expiry, today, dateStyle = "long", bad = null }) {
  if (bad != null || (expiry != null && expiry !== "" && !(typeof expiry === "string" && isCalendarDate(expiry))))
    return <span className="badge b-danger" data-expiry="bad" title="The expiry saved for this line is not a real date. Edit the line to fix it.">Expiry not a date</span>;
  const s = expiryStatus(expiry, today);
  const map = {
    none: ["b-muted", "No expiry"], expired: ["b-danger", "Expired"], today: ["b-danger", "Expires today"],
    tomorrow: ["b-warning", "Expires tomorrow"], soon: ["b-warning", `Expires in ${s.days} days`],
    ok: ["b-success", expiry ? formatCalendarDate(expiry, dateStyle) : ""],
  };
  const [cls, text] = map[s.kind];
  return <span className={`badge ${cls}`} data-expiry={s.kind}>{text}</span>;
}
