from pathlib import Path

p = Path(r"src\lib\reporting\operational.ts")
s = p.read_text(encoding="utf-8")

old_doc = """ * 2. `overdue` means `dueDate < asOf` AND status is actionable (`pending` or
 *    `in_progress`). Cancelled work is never overdue. Tasks without a
 *    `dueDate` are never overdue (the schema makes the due date optional; we
 *    do not invent a default)."""
new_doc = """ * 2. `overdue` means the due *calendar day* is before asOf's UTC day AND status
 *    is actionable (`pending` or `in_progress`). A task due 01:00 today is
 *    `dueToday` at noon, not overdue — the day has not rolled yet. Cancelled
 *    work is never overdue. Tasks without a `dueDate` are never overdue (the
 *    schema makes the due date optional; we do not invent a default)."""
assert old_doc in s, "doc block not found"
s = s.replace(old_doc, new_doc)

old_if = """      if (dueMs !== null) {
        withDueDate += 1;
        if (dueMs < asOfMs) {
          row.overdue += 1;
          overdue += 1;
          typeRow.overdue += 1;
          const daysPast = Math.floor((asOfMs - dueMs) / DAY_MS);
          if (daysPast <= 2) aging.d0_2 += 1;
          else if (daysPast <= 7) aging.d3_7 += 1;
          else if (daysPast <= 14) aging.d8_14 += 1;
          else aging.d15plus += 1;
        } else if (dueMs >= dayStart && dueMs < dayEnd) {
          row.dueToday += 1;
          dueToday += 1;
          typeRow.dueToday += 1;
        } else if (dueMs > asOfMs && dueMs <= weekEnd) {
          row.dueThisWeek += 1;
          dueThisWeek += 1;
          typeRow.dueThisWeek += 1;
        }
      }"""
new_if = """      if (dueMs !== null) {
        withDueDate += 1;
        // Calendar-day buckets, not timestamp buckets: a task due 01:00 today
        // is dueToday at noon (the day has not rolled). Overdue means the due
        // day itself is behind us.
        if (dueMs < dayStart) {
          row.overdue += 1;
          overdue += 1;
          typeRow.overdue += 1;
          const daysPast = Math.floor((dayStart - dueMs) / DAY_MS);
          if (daysPast <= 2) aging.d0_2 += 1;
          else if (daysPast <= 7) aging.d3_7 += 1;
          else if (daysPast <= 14) aging.d8_14 += 1;
          else aging.d15plus += 1;
        } else if (dueMs < dayEnd) {
          row.dueToday += 1;
          dueToday += 1;
          typeRow.dueToday += 1;
        } else if (dueMs <= weekEnd) {
          row.dueThisWeek += 1;
          dueThisWeek += 1;
          typeRow.dueThisWeek += 1;
        }
      }"""
assert old_if in s, "if-block not found"
s = s.replace(old_if, new_if)

old_over = "  /** Actionable and dueDate < asOf. */"
new_over = "  /** Actionable and dueDate is on a UTC calendar day before asOf's. */"
assert old_over in s
s = s.replace(old_over, new_over)

old_week = "  /** Actionable and dueDate within (asOf, asOf + 7d]. */"
new_week = "  /** Actionable and dueDate is on a UTC calendar day after today, within 7d of asOf. */"
assert old_week in s
s = s.replace(old_week, new_week)

p.write_text(s, encoding="utf-8", newline="\n")
print("patched ok")
