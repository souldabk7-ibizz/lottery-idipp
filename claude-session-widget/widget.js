// A 5-hour session timer and session count that the person starts by hand. It reads no account data.
const HOURS = 5, HOUR = 3600000, SPAN = HOURS * HOUR, STEP = 15 * 60000;
const P = (light, dark) => ({ light, dark });
const GROUND = [P("#FFFFFF", "#343841"), P("#D6E4F4", "#15171C")], INK = P("#1C1C1E", "#FFFFFF"), BLUE = "#0066E0", TINT = P(BLUE, "#6CB8FF");
const GLASS = P("#FFFFFF99", "#FFFFFF24"), RIM = P("#FFFFFF", "#FFFFFF59"), SPENT = P("#1C1C1E24", "#FFFFFF2E"); // a frosted surface, its light edge, an hour that is gone
const WEDGES = ["#5AC8FA", "#32ADE6", "#0A84FF", "#0070F0", "#0058CC"];
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const daysFrom = (first, n) => Array.from({ length: n }, (_, i) => first + i);
const weekOf = (day, firstWeekday = 0) => daysFrom(day - (partsOf(day).weekday - firstWeekday + 7) % 7, 7);
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });
const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"], DAYNAMES = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];

const info = ctx => {
  const log = ctx.state.log, last = log.length ? log[log.length - 1] : 0, end = last ? last + SPAN : 0, on = end > ctx.now;
  const today = dayOf(ctx.now, ctx.timeZone), counts = {};
  for (const at of log) { const d = dayOf(at, ctx.timeZone); counts[d] = (counts[d] || 0) + 1; }
  const clock = ms => formatOf(ctx.units?.hours === 12 ? "en-US" : "en-GB", { timeZone: ctx.timeZone, hour: ctx.units?.hours === 12 ? "numeric" : "2-digit", minute: "2-digit" }).format(new Date(ms));
  return { on, last, end, left: on ? Math.min(end - ctx.now, SPAN) : SPAN, today, counts, n: counts[today] || 0, clock };
};
const t = (s, font, weight = "regular", o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const soft = (s, font = 15, o = {}) => t(s, font, "regular", { opacity: 0.78, ...o });

// The prize wheel: 1 wedge for each hour. It empties clockwise from the pointer.
const wedge = (from, to, fill, opacity = 1) => Path({ d: [["M", 0.5, 0.5], ["A", 0.5, 0.5, 0.5, from - 90, to - 90], ["Z"]], fill, opacity });
const wheel = (d, i) => {
  const gone = (1 - i.left / SPAN) * 360, a = 360 / HOURS, tip = d * 0.13, disc = d - tip * 0.6, r = disc * 0.88;
  return ZStack({ align: "bottom", width: d, height: d, label: i.on ? "เวลาที่เหลือ" : "วงล้อเต็ม", accentable: true },
    ZStack({ width: disc, height: disc },
      Circle({ width: disc, height: disc, fill: GLASS, border: { color: RIM, width: 1 }, clip: "circle" }),
      ZStack({ width: r, height: r },
      WEDGES.map((c, k) => wedge(k * a + 1.5, (k + 1) * a - 1.5, SPENT)),
      WEDGES.map((c, k) => (gone < (k + 1) * a - 3 ? wedge(Math.max(gone, k * a) + 1.5, (k + 1) * a - 1.5, c) : null)),
      Circle({ width: r * 0.26, height: r * 0.26, fill: P("#FFFFFF", "#3A3F49") }))),
    VStack({ spacing: 0, width: d, height: d }, Path({ d: [["M", 0, 0], ["L", 1, 0], ["L", 0.5, 1], ["Z"]], width: tip * 1.2, height: tip * 1.3, fill: INK }), Spacer({ minLength: 0 })));
};

const main = o => Button({ action: "start" }, HStack({ spacing: 6, height: 40, padding: { horizontal: 16 }, background: BLUE, clip: "capsule", ...o },
  Icon("play", { font: 17, style: "fill", color: "#FFFFFF" }), t("เริ่มเซสชัน", 15, "semibold", { color: "#FFFFFF", padding: { trailing: 4 } })));
const outline = { background: P("#FFFFFF", "#FFFFFF33"), border: { color: P("#1C1C1E2E", "#FFFFFF59"), width: 1 }, clip: "capsule" };
const undo = h => Button({ action: "undo" }, Icon("arrow-bend-up-left", { label: "ยกเลิกเซสชันนี้", font: 17, color: INK, width: h, height: h, ...outline }));
const earlier = (i, ctx, h) => Button({ action: "earlier", hidden: i.end - ctx.now <= STEP }, t("เร็วขึ้น 15 นาที", 13, "semibold", { height: h, padding: { horizontal: 12 }, ...outline }));
const controls = (i, ctx, h = 40) => HStack({ spacing: 8, height: h, margin: { leading: -4 } }, i.on ? [earlier(i, ctx, h), undo(h)] : main({ height: h }));
const time = (i, ctx, font, wide = true) => {
  const face = { font, weight: "bold", color: INK, lineLimit: 1, height: Math.ceil(font * 1.2), maxWidth: "infinity", frameAlign: "leading", accentable: true };
  return i.on ? Text({ timerInterval: [ctx.now, i.end], countsDown: true, monospacedDigit: true, ...face }) : Text("พร้อมเริ่ม", { ...face, font: font > 34 ? 34 : wide ? 28 : 20 });
};
const resetLine = (i, font = 15) => soft(i.on ? "รีเซ็ต " + i.clock(i.end) : "รอบ 5 ชม.", font);

const week = (i, h) => {
  const days = weekOf(i.today, 1), max = Math.max(4, ...days.map(d => i.counts[d] || 0)), sum = days.reduce((s, d) => s + (i.counts[d] || 0), 0);
  return VStack({ align: "leading", spacing: 12, maxWidth: "infinity" },
    HStack({ spacing: 8 }, t("สัปดาห์นี้", 17, "semibold", { maxWidth: "infinity", frameAlign: "leading" }), t(sum + " ครั้ง", 15, "semibold", { color: TINT })),
    HStack({ spacing: 0, align: "bottom" }, days.map(d => {
      const v = i.counts[d] || 0, now = d === i.today;
      return VStack({ spacing: 4, maxWidth: "infinity" },
        VStack({ spacing: 4, height: h + 20, frameAlign: "bottom" }, v ? t(v, 13, "semibold", { height: 16 }) : null,
          Capsule({ fill: v || now ? TINT : { color: INK, opacity: 0.25 }, width: 16, height: Math.max(16, v / max * h) })),
        t(WEEKDAYS[partsOf(d).weekday], 13, now ? "bold" : "regular", { height: 18, opacity: now ? 1 : 0.78, label: "วัน" + DAYNAMES[partsOf(d).weekday] + " " + v + " ครั้ง" }));
    })));
};
const rounds = (i, ctx, pitch) => {
  const from = i.on ? i.end : Math.ceil(ctx.now / STEP) * STEP; // a quarter hour ahead, so it is never past
  return VStack({ align: "leading", spacing: 4, maxWidth: "infinity" },
    t(i.on ? "รอบถัดไป" : "ถ้าเริ่ม " + i.clock(from), 17, "semibold", { height: 24 }),
    [0, 1, 2].map(k => HStack({ spacing: 8, height: pitch, maxWidth: "infinity" },
      Circle({ width: 10, height: 10, fill: WEDGES[k] }),
      t("รอบที่ " + (k + 1), 15, "semibold", { maxWidth: "infinity", frameAlign: "leading" }),
      soft(i.clock(from + k * SPAN) + " – " + i.clock(from + (k + 1) * SPAN), 13, { layoutPriority: 1 }))));
};

widget = {
  layout: 2,
  initialState: { log: [] }, // the start of each session, in ms
  refreshMinutes: 120,
  actions: {
    start(ctx) { const log = ctx.state.log; if (!log.length || log[log.length - 1] + SPAN <= ctx.now) ctx.state.log = [...log, ctx.now].slice(-300); },
    undo(ctx) { const log = ctx.state.log; if (log.length && log[log.length - 1] + SPAN > ctx.now) ctx.state.log = log.slice(0, -1); },
    earlier(ctx) { const log = ctx.state.log, last = log[log.length - 1]; if (log.length && last + SPAN - STEP > ctx.now) ctx.state.log = [...log.slice(0, -1), last - STEP]; },
  },
  leftOut: { small: ["earlier"] },
  timeline(ctx) {
    const { on, end } = info(ctx), at = Array.from({ length: 24 }, (_, k) => ctx.now + (k + 1) * STEP);
    if (on) at.push(end - 2 * STEP, end, end + STEP);
    at.push(midnights(ctx.now, 1)[0].at);
    return [...new Set(at)].filter(ms => ms > ctx.now).sort((a, b) => a - b).map(ms => ({ at: ms, state: {} }));
  },
  relevantNow(ctx) { const { last, end } = info(ctx); return !!last && ctx.now >= end - 2 * STEP && ctx.now < end + STEP; },
  render(ctx) {
    const i = info(ctx), f = ctx.family, gap = Spacer({ minLength: 0 });
    const root = { containerBackground: { linear: GROUND, from: "topLeading", to: "bottomTrailing" }, tint: TINT, color: INK, padding: 4, ...FULL };
    const count = "วันนี้ " + i.n + " ครั้ง";
    if (f === "small") return VStack({ ...root, align: "leading", spacing: 0 },
      HStack({ spacing: 4, align: "top" }, VStack({ align: "leading", spacing: 6, maxWidth: "infinity", frameAlign: "leading" }, t("Claude", 15, "semibold"), soft(i.on ? "ถึง " + i.clock(i.end) : "รอบ 5 ชม.", 13, { minScale: 0.8 })), wheel(40, i)),
      gap, time(i, ctx, 28, false), gap,
      i.on ? Button({ action: "undo", margin: { horizontal: -4, bottom: -4 } }, t("ยกเลิก", 15, "semibold", { height: 36, maxWidth: "infinity", ...outline }))
        : HStack({ margin: { horizontal: -4, bottom: -4 } }, main({ height: 36, padding: 0, maxWidth: "infinity" })));
    const head = (font, h) => VStack({ align: "leading", spacing: 2, maxWidth: "infinity", frameAlign: "leading" }, t("เซสชัน Claude", 15, "semibold"), time(i, ctx, font), resetLine(i, h));
    if (f === "medium") return HStack({ ...root, spacing: 12 },
      VStack({ align: "leading", spacing: 0, maxWidth: "infinity" }, t("Claude · " + count, 15, "semibold", { padding: { top: 4 } }), Spacer({ minLength: 4 }), time(i, ctx, 28), resetLine(i, 15), gap, HStack({ margin: { bottom: -4 } }, controls(i, ctx, 36))),
      wheel(114, i));
    if (f === "extraWide") return HStack({ ...root, spacing: 32 },
      VStack({ align: "leading", spacing: 0, ...FULL }, head(48, 15), gap,
        HStack({ align: "bottom", spacing: 0 }, VStack({ align: "leading", spacing: 8 }, t(count, 20, "semibold"), Spacer({ height: 4 }), i.on ? VStack({ align: "leading", spacing: 8, margin: { leading: -4 } }, earlier(i, ctx, 40), undo(40)) : controls(i, ctx)), gap, wheel(176, i))),
      VStack({ align: "leading", spacing: 0, ...FULL }, VStack({ padding: { top: 4 } }, week(i, 60)), gap, rounds(i, ctx, 32)));
    const top = HStack({ spacing: 8, height: 120 },
      VStack({ align: "leading", spacing: 0, ...FULL }, head(34, 15), gap, t(count, 17, "semibold")), wheel(120, i));
    return VStack({ ...root, align: "leading", spacing: 0 }, top, Spacer({ height: 12 }), controls(i, ctx), gap, week(i, f === "large" ? 44 : 72), f === "extraLarge" ? [gap, rounds(i, ctx, 32)] : null);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const i = info(ctx); return Gauge({ value: i.left / HOUR, max: HOURS, valueLabel: String(Math.ceil(i.left / HOUR)), label: "ชม.", style: "circularCapacity" }); },
    rectangular: ctx => { const i = info(ctx); return VStack({ align: "leading", spacing: 4, maxWidth: "infinity", frameAlign: "leading" },
      Text("เซสชัน Claude", { font: 15, weight: "semibold", lineLimit: 1 }),
      Text(i.on ? "รีเซ็ต " + i.clock(i.end) : "พร้อม · วันนี้ " + i.n, { font: 15, lineLimit: 1 }),
      i.on ? Progress({ timerInterval: [i.last, i.end] }) : null); },
    inline: ctx => { const i = info(ctx); return Text(i.on ? "Claude รีเซ็ต " + i.clock(i.end) : "Claude พร้อมเริ่ม"); },
  },
  control: ctx => { const i = info(ctx); return { title: "เริ่มเซสชัน", value: i.on ? "ถึง " + i.clock(i.end) : "พร้อมเริ่ม", icon: "timer", action: "start" }; },
};
