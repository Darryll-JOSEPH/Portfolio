const GOAL = 8;
const P = (light, dark) => ({ light, dark });
const GROUND = P("#FFFFFF", "#12161B"), INK = P("#1B2733", "#EEF3F8"), GRAY = P("#1B2733B3", "#EEF3F8B3"), MUTED = P("#1B27339E", "#EEF3F88C");
const BLUE = P("#1F6FB8", "#4DA3F0"), EMPTY = P("#1F6FB833", "#4DA3F040"), INK25 = P("#1B273340", "#EEF3F840");

// from start.js, as they are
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

const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: INK, lineLimit: 1, ...o });
const second = (s, font = 15, o = {}) => t(s, font, "regular", { color: GRAY, ...o });

const keyOf = day => new Date(day * DAY).toISOString().slice(0, 10);
const todayDay = ctx => dayOf(ctx.now, ctx.timeZone);
const got = (ctx, day) => ctx.state.log[keyOf(day)] ?? 0;
const today = ctx => got(ctx, todayDay(ctx));
const hourOf = (ms, tz) => Number(new Intl.DateTimeFormat("en-US", { timeZone: tz, hour: "numeric", hourCycle: "h23" }).format(new Date(ms)));
const due = ctx => Math.max(0, Math.min(GOAL, Math.floor(((hourOf(ctx.now, ctx.timeZone) - 8) / 14) * GOAL) + 1));
const amount = n => n + " sur " + GOAL;

function verdict(ctx, n) {
  if (n >= GOAL) return "Objectif atteint";
  if (n === 0) return "Premier verre";
  return n >= due(ctx) ? "Dans les temps" : due(ctx) - n + " de retard";
}
function nextBy(ctx, n) {
  if (n >= GOAL) return "À demain";
  const d = new Date(ctx.now); d.setHours(8 + Math.ceil(((n + 1) * 14) / GOAL), 0, 0, 0);
  if (d.getTime() <= ctx.now) return "Buvez-en un";
  return "Prochain à " + new Intl.DateTimeFormat("fr-FR", ctx.units.hours === 12 ? { hour: "numeric", hour12: true } : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}

const hero = (n, font) => VStack({ align: "leading", spacing: 2, ...LEFT },
  second("Verres d'eau"),
  t(n ? amount(n) : GOAL + " par jour", font, "bold", { contentTransition: "numericText", accentable: true, minScale: 0.85, ...LEFT }));
const pair = (ctx, n) => VStack({ align: "leading", spacing: 6, ...LEFT }, t(verdict(ctx, n), 15, "semibold"), second(nextBy(ctx, n)));

// The motif: 8 drops, one for each glass. Drunk = solid blue, to drink = pale blue.
const hourLabel = (ctx, i) => { const at = 8 + 2 * i; return ctx.units.hours === 12 ? String(((at + 11) % 12) + 1) : at + "h"; };
const drop = (n, i, size, ctx) => VStack({ spacing: 4, maxWidth: ctx ? "infinity" : undefined },
  Icon("drop", { font: size, style: "fill", color: i < n ? BLUE : EMPTY, accentable: i < n, label: "Verre " + (i + 1) + (i < n ? ", bu" : ", à boire") }),
  ctx ? Text(hourLabel(ctx, i), { font: 13, color: MUTED, lineLimit: 1 }) : null);
const drops = (n, size, spacing, ctx) => HStack({ spacing, ...(ctx ? { maxWidth: "infinity" } : {}) }, Array.from({ length: GOAL }, (_, i) => drop(n, i, size, ctx)));
const dropGrid = (n, size) => VStack({ spacing: 4, align: "leading" },
  HStack({ spacing: 1 }, [0, 1, 2, 3].map(i => drop(n, i, size))), HStack({ spacing: 1 }, [4, 5, 6, 7].map(i => drop(n, i, size))));
const dotRow = n => Dots({ data: Array.from({ length: GOAL }, (_, i) => (i < n ? 1 : 0)), columns: GOAL, gap: 0.5, shape: "circle", color: BLUE, empty: EMPTY, maxWidth: "infinity", label: amount(n) + " verres" });

const add = word => Button({ action: "add" }, HStack({ spacing: 6, maxWidth: "infinity", height: 40, background: INK, clip: "capsule" },
  Icon("plus", { ...(word ? {} : { label: "Ajouter un verre" }), font: 17, weight: "semibold", color: GROUND }),
  word ? t("Verre", 15, "semibold", { color: GROUND, padding: { trailing: 4 } }) : null));
const undo = n => Button({ action: "undo", hidden: n === 0 }, Icon("arrow-bend-up-left", { label: "Annuler", font: 17, weight: "semibold", color: INK, width: 40, height: 40, border: { color: INK25, width: 1 }, clip: "circle" }));
const buttons = (n, word, o) => HStack({ spacing: 8, margin: { horizontal: -4, bottom: -4 }, ...o }, [undo(n), add(word)]);

// The week, Monday first: a dot on the base line for an empty day, a bar that grows with the glasses.
function week(ctx, n, h) {
  const now = todayDay(ctx);
  return HStack({ spacing: 0, maxWidth: "infinity" }, weekOf(now, 1).map((day, i) => {
    const v = day === now ? n : day < now ? got(ctx, day) : 0, d = new Date(day * DAY);
    const name = formatOf("fr-FR", { weekday: "long", timeZone: "UTC" }).format(d);
    return [i ? Spacer({ minLength: 0 }) : null, VStack({ spacing: 6, width: 30 },
      ZStack({ align: "bottom", width: 18, height: h }, Capsule({ fill: v > 0 || day === now ? BLUE : INK25, width: 12, height: Math.max(12, h * Math.min(v, GOAL) / GOAL) })),
      Text(formatOf("fr-FR", { weekday: "narrow", timeZone: "UTC" }).format(d), { font: 13, weight: day === now ? "semibold" : "regular", color: day === now ? INK : MUTED, label: name + ", " + amount(v) }))];
  }));
}
const fullDays = ctx => Object.values(ctx.state.log).filter(v => v >= GOAL).length;
const stats = ctx => {
  const k = fullDays(ctx), past = Object.keys(ctx.state.log).some(key => key < keyOf(todayDay(ctx)));
  return HStack({ spacing: 8 }, t("2 L par jour", 15, "semibold", LEFT),
    second(k ? k + (k === 1 ? " jour complet" : " jours complets") : past ? "Aucun jour complet" : "Jour 1 du suivi"));
};

widget = {
  layout: 2,
  initialState: { log: {} },
  refreshMinutes: 360,
  timeline(ctx) {
    const d = new Date(ctx.now);
    return Array.from({ length: 24 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours() + i + 1))
      .filter(at => at.getHours() === 0 || at.getHours() >= 8).map(at => ({ at: at.getTime() + 1000, state: {} }));
  },
  actions: {
    add(ctx) { ctx.state.log[keyOf(todayDay(ctx))] = Math.min(99, today(ctx) + 1); },
    undo(ctx) { if (today(ctx) > 0) ctx.state.log[keyOf(todayDay(ctx))] = today(ctx) - 1; },
  },
  render(ctx) {
    const n = today(ctx), f = ctx.family, gap = Spacer({ minLength: 8 });
    const head = s => t(s, 17, "semibold", { ...LEFT, padding: { bottom: 12 } });
    const foot = HStack({ spacing: 16, align: "bottom" }, pair(ctx, n), buttons(n, true, { width: 156, margin: { trailing: -4, bottom: -4 } }));
    let body;
    if (f === "small") body = VStack({ align: "leading", spacing: 0, ...FULL }, hero(n, 28), Spacer({ minLength: 4 }), dotRow(n), Spacer({ minLength: 6 }), buttons(n, false));
    else if (f === "medium") body = HStack({ spacing: 16, align: "top", ...FULL },
      VStack({ align: "leading", spacing: 0, maxHeight: "infinity" }, hero(n, 34), gap, pair(ctx, n)),
      VStack({ align: "trailing", spacing: 0, width: 140, maxHeight: "infinity" }, dropGrid(n, 28), gap, buttons(n, true)));
    else if (f === "extraWide") body = HStack({ spacing: 32, align: "top", ...FULL },
      VStack({ align: "leading", spacing: 0, ...FULL }, hero(n, 34), gap, drops(n, 28, 0, ctx), gap, foot),
      VStack({ align: "leading", spacing: 0, ...FULL }, head("Cette semaine"), week(ctx, n, 150), gap, stats(ctx)));
    else {
      const big = f === "extraLarge";
      body = VStack({ align: "leading", spacing: 0, ...FULL }, hero(n, 34), gap,
        big ? head("Aujourd'hui") : null, drops(n, 28, 0, ctx), gap,
        big ? head("Cette semaine") : second("Cette semaine", 13, { padding: { bottom: 8 } }), week(ctx, n, big ? 96 : 44), gap,
        big ? [stats(ctx), gap] : null, foot);
    }
    return ZStack({ containerBackground: { linear: [GROUND, GROUND] }, tint: BLUE, color: INK, lineGap: 3, padding: 4, design: "rounded", ...FULL }, body);
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => Gauge({ value: Math.min(today(ctx), GOAL), max: GOAL, valueLabel: String(today(ctx)), label: "Verres", style: "circularCapacity" }),
    rectangular: ctx => VStack({ align: "leading", spacing: 3, maxWidth: "infinity", frameAlign: "leading" },
      HStack({ spacing: 4 }, Icon("drop", { font: 14, style: "fill" }), Text("Eau", { font: 15, weight: "semibold" })),
      Text(amount(today(ctx)) + " verres", { font: 15, lineLimit: 1 }),
      Progress({ value: Math.min(today(ctx), GOAL), total: GOAL })),
    inline: ctx => Text("Eau : " + amount(today(ctx)) + " verres"),
  },
  control: ctx => ({ title: "Boire un verre", value: amount(today(ctx)), icon: "drop", action: "add" }),
};
