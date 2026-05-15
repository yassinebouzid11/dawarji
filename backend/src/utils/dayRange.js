// Parse a 'YYYY-MM-DD' string as LOCAL midnight of that calendar day.
//
// `new Date('2026-05-15')` is parsed by JS as UTC midnight, so reading
// getFullYear/Month/Date back in a non-UTC timezone shifts the day.
// We avoid that by parsing the parts ourselves and constructing the
// Date in local time.
function dayRange(dateStr) {
  let y, m, d;
  if (dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    [y, m, d] = dateStr.split('-').map(Number);
  } else {
    const now = new Date();
    y = now.getFullYear();
    m = now.getMonth() + 1;
    d = now.getDate();
  }
  const start = new Date(y, m - 1, d, 0, 0, 0, 0);
  const end   = new Date(y, m - 1, d + 1, 0, 0, 0, 0);
  return { start, end };
}

function fmtDay(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

module.exports = { dayRange, fmtDay };
