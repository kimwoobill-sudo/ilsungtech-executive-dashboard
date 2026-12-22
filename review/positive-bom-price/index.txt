// supabase/functions/production/attendance.mjs
function attendancePayload(message, date, standard = null) {
  if (message?.period !== "day" || message.date !== date || message.from_date !== date || message.to_date !== date || !Array.isArray(message.current) || !Array.isArray(message.daily)) throw Error("Invalid attendance period");
  const count3 = (n) => {
    if (!Number.isSafeInteger(n) || n < 0) throw Error("Invalid attendance count");
    return n;
  };
  const text2 = (s) => {
    if (typeof s !== "string" || s.length > 300) throw Error("Invalid attendance label");
    return s;
  };
  const rows = message.current.map((r) => {
    const active2 = count3(r.total), working2 = count3(r.work);
    if (working2 > active2) throw Error("Invalid attendance totals");
    return { department: text2(r.dept), type: text2(r.etype), shift: text2(r.shift), working: working2, off: active2 - working2 };
  });
  const sum2 = (k) => rows.reduce((n, r) => count3(n + r[k]), 0);
  const working = sum2("working"), off = sum2("off"), active = count3(working + off);
  const days = message.daily.filter((r) => r.key === date);
  if (days.length !== 1 || count3(days[0].total) !== active || count3(days[0].work) !== working) throw Error("Attendance totals disagree");
  let target = null, warning = "Kh\xF4ng t\u1EA3i \u0111\u01B0\u1EE3c \u0111\u1ECBnh bi\xEAn theo b\u1ED9 ph\u1EADn t\u1EEB NextERP.";
  if (standard?.from_date === date && standard?.to_date === date && Array.isArray(standard.current) && standard.current.length) {
    const shift = (s) => {
      const value = s.trim().toLocaleLowerCase("vi");
      return { "ca ng\xE0y": "day", "day": "day", "ca \u0111\xEAm": "night", "night": "night", "hc": "hc" }[value] || value;
    };
    const key = (d, s) => JSON.stringify([d.trim().toLocaleLowerCase("vi"), shift(s)]);
    const known = /* @__PURE__ */ new Set(), required = new Set(rows.filter((r) => r.working + r.off > 0).map((r) => key(r.department, r.shift)));
    let total = 0, complete = true;
    for (const r of standard.current) {
      const id = key(text2(r.dept), text2(r.shift));
      if (known.has(id) || !Number.isFinite(r.standard) || r.standard < 0) {
        complete = false;
        break;
      }
      known.add(id);
      total += r.standard;
      if (!Number.isFinite(total)) {
        complete = false;
        break;
      }
    }
    if (complete && [...required].every((id) => known.has(id))) {
      target = total;
      warning = null;
    } else warning = "Ch\u01B0a \u0111\u1EE7 \u0111\u1ECBnh bi\xEAn theo b\u1ED9 ph\u1EADn v\xE0 ca, kh\xF4ng t\xEDnh thi\u1EBFu h\u1EE5t.";
  }
  return { date, rows, working, off, active, target, attendance: active ? 100 * working / active : null, warning, source: "attendance_report" };
}
function activeAttendance(message, date, standard, now = /* @__PURE__ */ new Date()) {
  const today = new Date(now.getTime() - 36e5).toISOString().slice(0, 10);
  const hour = new Date(now.getTime() + 7 * 36e5).getUTCHours();
  const scope = date === today && (hour >= 20 || hour < 8) ? "night" : "day";
  const normalize = (s) => ({ "ca ng\xE0y": "day", "day": "day", "ca \u0111\xEAm": "night", "night": "night", "hc": "hc" })[String(s).trim().toLocaleLowerCase("vi")] || "unknown";
  const all = attendancePayload(message, date, null);
  const byType = /* @__PURE__ */ new Map();
  for (const r of all.rows) byType.set(r.type, (byType.get(r.type) || 0) + r.working + r.off);
  const structure = Array.from(byType, ([type, active]) => ({ type, active }));
  const hasNight = message.current.some((r) => normalize(r.shift) === "night" && r.total > 0);
  const historicalTotal = date < today && hasNight;
  const chosen = (r) => historicalTotal || normalize(r.shift) === scope || scope === "day" && normalize(r.shift) === "hc";
  if (message.current.some((r) => normalize(r.shift) === "unknown" && (r.total || r.work))) throw Error("Unknown attendance shift");
  const current = message.current.filter(chosen);
  const work = current.reduce((a, r) => a + r.work, 0), total = current.reduce((a, r) => a + r.total, 0);
  const filtered = { ...message, current, daily: [{ key: date, work, total }] };
  const standards = standard && { ...standard, current: standard.current?.filter(chosen) };
  const result = attendancePayload(filtered, date, standards);
  const label2 = historicalTotal ? "Total \xB7 T\u1EA5t c\u1EA3 ca" : scope === "day" ? "Ca ng\xE0y + HC" : "Ca \u0111\xEAm";
  const staffing = [];
  if (result.target != null) {
    const departments = new Set(result.rows.map((r) => r.department));
    for (const department of departments) staffing.push({
      date,
      department,
      working: result.rows.filter((r) => r.department === department).reduce((n, r) => n + r.working, 0),
      target: (standards?.current || []).filter((r) => r.dept === department).reduce((n, r) => n + r.standard, 0)
    });
  }
  return { ...result, allRows: all.rows, staffing, structure, scope, warning: [date < today && !hasNight ? "Ch\u01B0a c\xF3 ca C, \u0111ang hi\u1EC3n th\u1ECB ca A + HC." : null, result.warning].filter(Boolean).join(" ") || null, scopeLabel: label2 };
}

// supabase/functions/production/oqc.mjs
var count = (value) => {
  if (!Number.isSafeInteger(value) || value < 0) throw Error("Invalid OQC count");
  return value;
};
var label = (value) => {
  if (typeof value !== "string" || value.length > 300) throw Error("Invalid OQC label");
  return value.trim() || "Ch\u01B0a x\xE1c \u0111\u1ECBnh";
};
var ratio = (n, d) => n != null && d > 0 ? 100 * n / d : null;
var sum = (rows, key) => rows.reduce((total, row) => count(total + row[key]), 0);
var dayBefore = (date) => new Date(Date.parse(date) - 864e5).toISOString().slice(0, 10);
function counters(r) {
  const ng = count(r.ng), output = count(r.out), scrap = r.scrap == null ? null : count(r.scrap);
  const matchedNg = r.mng == null ? null : count(r.mng);
  if (matchedNg > ng) throw Error("Invalid matched OQC count");
  return { ng, output, matchedNg, scrapCount: scrap, rate: ratio(ng, output), scrap: ratio(scrap, output) };
}
function aggregate(rows) {
  const output = sum(rows, "output"), ng = sum(rows, "ng"), scrapCount = sum(rows, "scrapCount");
  const matched = rows.filter((r) => r.matched);
  const matchedNg = sum(matched, "ng");
  const goal = output && rows.every((r) => !r.output || r.goal != null) ? rows.reduce((n, r) => n + r.output * (r.goal ?? 0), 0) / output : null;
  return { output, ng, matchedNg, scrapCount, rate: ratio(ng, output), scrap: ratio(scrapCount, output), goal };
}
function groups(rows, key, prior) {
  const map = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const name = row[key];
    if (!map.has(name)) map.set(name, []);
    map.get(name).push(row);
  }
  return [...map].map(([name, items]) => {
    const old = prior && Object.hasOwn(prior, name) ? prior[name] : null;
    const prev = old?.out != null && old.ng != null ? counters(old) : null;
    return { label: name, ...aggregate(items), previous: prev?.rate ?? null, previousScrap: prev?.scrap ?? null };
  });
}
function nativeQuality(m, date) {
  if (m?.period !== "day" || m.from_date !== date || m.to_date !== date || !Array.isArray(m.rows))
    throw Error("Invalid OQC period");
  const previousDay = dayBefore(date);
  const prior = m.previous_from === previousDay && m.previous_to === previousDay ? m.previous : null;
  const previous = prior?.ng != null && prior.out != null ? counters(prior) : null;
  const items = m.rows.map((r) => {
    if (r.date !== date) throw Error("Wrong OQC row date");
    const matched = r.match_status === "matched";
    const output = r.output == null && !matched ? 0 : count(r.output);
    const goal = m.targets_available === true && !r.target_error && Number.isFinite(r.target) && r.target >= 0 && r.target <= 100 ? r.target : null;
    return {
      team: label(r.team ?? ""),
      line: label(r.line || r.production_line || ""),
      model: label(r.model ?? ""),
      output,
      ng: count(r.ng),
      scrapCount: count(r.scrap),
      matched,
      goal
    };
  });
  const rows = groups(items, "line", prior?.by_line).map((r) => ({ ...r, line: r.label }));
  const models = groups(items, "model", prior?.by_model);
  const teams = groups(items, "team", prior?.by_team);
  const hours = (m.hourly ?? []).map((r) => ({ label: label(r.key), ...counters(r) }));
  const seen = /* @__PURE__ */ new Set();
  const daily = (m.trend ?? []).filter((r) => r.has !== false).map((r) => {
    if (!/^20\d\d-\d\d-\d\d$/.test(r.key) || !Number.isFinite(Date.parse(r.key)) || new Date(r.key).toISOString().slice(0, 10) !== r.key || r.key > date || seen.has(r.key)) throw Error("Invalid OQC history");
    seen.add(r.key);
    return { date: r.key, goal: Number.isFinite(r.target) && r.target >= 0 && r.target <= 100 ? r.target : null, ...counters(r) };
  }).sort((a, b) => a.date.localeCompare(b.date));
  const total = aggregate(items);
  const current = m.trend?.find((r) => r.key === date && r.has !== false);
  const aligned = current && current.ng === total.ng && current.out === total.output;
  if (aligned && current.mng != null) total.matchedNg = count(current.mng);
  if (aligned && m.targets_available === true && Number.isFinite(current.target) && current.target >= 0 && current.target <= 100)
    total.goal = current.target;
  const defectGroups = aligned ? Object.entries(current.by_group ?? {}).map(([name, n]) => ({ label: label(name), ng: count(n) })) : [];
  const month = daily.filter((r) => r.date.slice(0, 7) === date.slice(0, 7) && r.date < date);
  const mtdRate = items.length && month.length === Number(date.slice(-2)) - 1 ? ratio(sum([...month, total], "ng"), sum([...month, total], "output")) : null;
  return {
    date,
    basis: "ng/output",
    ...total,
    previous,
    previousRate: previous?.rate ?? null,
    mtdRate,
    rows,
    models,
    teams,
    hours,
    daily,
    items,
    defectGroups,
    scrapModels: models.map((r) => ({ label: r.label, rate: r.scrap, previous: r.previousScrap }))
  };
}
function nativeQualityMonth(message, date, day) {
  const start = date.slice(0, 8) + "01";
  const last = new Date(Date.UTC(+date.slice(0, 4), +date.slice(5, 7), 0)).toISOString().slice(0, 10);
  if (message?.period !== "month" || message.from_date !== start || message.to_date !== last || !Array.isArray(message.rows)) throw Error("Invalid OQC month");
  const rows = message.rows.map((r) => {
    if (typeof r.date !== "string" || r.date < start || r.date > last || !/^20\d\d-\d\d-\d\d$/.test(r.date) || !Number.isFinite(Date.parse(r.date)) || new Date(r.date).toISOString().slice(0, 10) !== r.date) throw Error("Invalid OQC month row");
    const matched = r.match_status === "matched";
    return { date: r.date, ng: count(r.ng), output: r.output == null && !matched ? 0 : count(r.output) };
  });
  const today = rows.filter((r) => r.date === date);
  if (sum(today, "ng") !== day.ng || sum(today, "output") !== day.output) throw Error("OQC snapshots differ");
  const included = rows.filter((r) => r.date <= date);
  return ratio(sum(included, "ng"), sum(included, "output"));
}

// supabase/functions/production/operations.mjs
var number = (v) => {
  if (!Number.isFinite(v)) throw Error("Invalid ERP number");
  return v;
};
var count2 = (v) => {
  number(v);
  if (v < 0 || !Number.isSafeInteger(v)) throw Error("Invalid ERP count");
  return v;
};
var text = (v) => {
  if (typeof v !== "string" || v.length > 300) throw Error("Invalid ERP label");
  return v;
};
function reconcileSaving(m, total) {
  const rows = Array.isArray(m.saving_by_type) ? m.saving_by_type : [];
  const positive = m.positive_used?.amount;
  const summary = { version: 3, groups: rows.length, positive: Number.isFinite(positive) ? positive : null };
  const result = (status, savingParts = null) => ({ savingParts, savingCheck: { ...summary, status } });
  if (m.saving_error) return result("source_error");
  const names = /* @__PURE__ */ new Map([
    ["unplan", "unplan"],
    ["unplansamsung", "unplan"],
    ["samsungunplan", "unplan"],
    ["claimfee", "claim"],
    ["vendor", "vendor"],
    ["vendorsupport", "vendor"],
    ["supportvendor", "vendor"],
    ["rework", "rework"],
    ["qcrework", "rework"],
    ["reworkqc", "rework"],
    ["reworkgiamloss", "rework"]
  ]);
  const category = (name) => names.get(String(name).normalize("NFD").toLowerCase().replace(/[^a-z]/g, "").replace(/^saving/, "").replace(/amount$/, ""));
  const matches = (n) => Math.abs(n - total) < 5e-3;
  const amountOK = (n) => Number.isFinite(n) && n >= 0;
  const sum2 = (p) => Object.values(p).reduce((a, b) => a + b, 0);
  if (rows.length) {
    const candidates = [];
    for (const field of ["matched", "amount"]) {
      if (!rows.every((row) => amountOK(row?.[field]) && (row.currency == null || row.currency === "USD"))) continue;
      const parts = {};
      for (const row of rows) {
        const k = category(row.key ?? row.type ?? row.source ?? row.label) ?? "other";
        parts[k] = (parts[k] ?? 0) + row[field];
      }
      const subtotal = sum2(parts);
      summary[field] = subtotal;
      candidates.push({ field, parts, subtotal });
    }
    for (const { field, parts, subtotal } of candidates) {
      if (amountOK(positive) && positive > 0 && matches(subtotal + positive)) return result(field + "_positive", { ...parts, positive });
      if (matches(subtotal)) return result(field, parts);
    }
    return result(candidates.length ? "mismatch" : "invalid");
  }
  if (amountOK(positive) && positive > 0 && matches(positive)) return result("positive", { positive });
  for (const source of [m.saving_breakdown, m.saving?.breakdown, m.saving_by_type, m.saving_details, m.saving, m.dashboard?.savingBreakdown, m]) {
    if (!source || typeof source !== "object") continue;
    const items = Array.isArray(source) ? source.map((r) => [r?.key ?? r?.type ?? r?.source ?? r?.label, r]) : Object.entries(source);
    const parts = {};
    let valid = true;
    for (const [name, item] of items) {
      const k = category(name);
      if (!k) continue;
      const amount = item?.amount ?? item;
      if (!amountOK(amount) || item?.currency != null && item.currency !== "USD" || !Array.isArray(source) && k in parts) {
        valid = false;
        break;
      }
      parts[k] = (parts[k] ?? 0) + amount;
    }
    if (valid && ["rework", "vendor", "unplan"].every((k) => k in parts) && matches(sum2(parts))) return result("breakdown", parts);
  }
  return result("empty");
}
function pendingPayload(m, start, date) {
  if (m?.currency != null && m.currency !== "USD") throw Error("Unexpected loss currency");
  const periodError = (message) => Object.assign(Error(message), { pendingPeriod: { from: m?.from_date, to: m?.to_date, period: m?.period } });
  if (m?.period != null && !["closing", "custom"].includes(m.period)) throw periodError("Invalid ERP closing period");
  if (m?.from_date !== start) throw periodError("Invalid ERP pending start");
  if (m?.to_date !== date) throw periodError("Invalid ERP pending end");
  if (!Array.isArray(m?.codes)) throw Error("Invalid ERP pending codes");
  const totals = Object.fromEntries(["opening", "issued", "saving", "adjust", "offset", "current"].map((k) => [k, ["adjust", "offset"].includes(k) && m[k] == null ? 0 : number(m[k]?.amount)]));
  if (Math.abs(totals.opening + totals.issued - totals.saving - totals.offset + totals.adjust - totals.current) > 0.05) throw Error("Unbalanced loss");
  const today = Array.isArray(m.series) ? m.series.filter((r) => r?.key === date) : [];
  const dailyIssued = today.length === 1 && Number.isFinite(today[0].issued?.amount) ? today[0].issued.amount : null;
  const series = Array.isArray(m.series) ? m.series.filter((r) => typeof r?.key === "string" && /^20\d\d-\d\d-\d\d$/.test(r.key) && r.key >= start && r.key <= date).map((r) => ({ date: r.key, issued: Number.isFinite(r.issued?.amount) ? r.issued.amount : null, current: Number.isFinite(r.current?.amount) ? r.current.amount : null, ...Number.isFinite(r.current?.rear) && Number.isFinite(r.current?.vl) ? { rear: r.current.rear, vl: r.current.vl } : {}, ...Number.isFinite(r.saving?.amount) ? { saving: r.saving.amount } : {} })) : [];
  if (new Set(series.map((r) => r.date)).size !== series.length) series.length = 0;
  const lineDaily = Array.isArray(m.daily?.series) ? m.daily.series.flatMap((r) => {
    if (typeof r?.key !== "string" || !/^20\d\d-\d\d-\d\d$/.test(r.key) || r.key < start || r.key > date || !r.by_line || typeof r.by_line !== "object") return [];
    return Object.entries(r.by_line).map(([line, amount]) => ({ date: r.key, line: text(line), amount: number(amount) }));
  }) : null;
  const positiveCodes = Array.isArray(m.positive_rows) ? m.positive_rows.filter((r) => r?.state === "C\xF2n d\u01B0\u01A1ng" && Number.isFinite(r.left) && r.left > 0).map((r) => ({ code: text(r.code), name: text(r.name), models: text(r.model), kind: text(r.kind), qty: number(r.left), fileDate: isoDate(r.file_date), value: optional(r.left_amount, (v) => {
    number(v);
    if (v < 0) throw Error("Invalid positive value");
    return v;
  }) })) : null;
  return {
    ...lossExtras(m.dashboard ?? {}),
    start,
    date,
    currency: "USD",
    lineDaily,
    positiveCodes,
    currencyConfirmed: m.currency === "USD",
    totals,
    ...reconcileSaving(m, totals.saving),
    dailyIssued,
    series,
    countedFrom: text(m.counted_from),
    generatedAt: text(m.generated_at),
    warning: m.saving_error ? "Ngu\u1ED3n saving ch\u01B0a \u0111\u1EA7y \u0111\u1EE7; c\u1EA7n \u0111\u1ED1i chi\u1EBFu tr\xEAn NextERP." : null,
    codes: m.codes.map((r) => ({ code: text(r.code), name: text(r.name), kind: text(r.kind), models: text(r.models), opening: number(r.opening), issued: number(r.issued), saving: number(r.saving), adjust: number(r.adjust), remaining: number(r.remaining), qty: number(r.remaining_qty), openingQty: optional(r.opening_qty, number), issuedQty: optional(r.issued_qty, number), savingQty: optional(r.saving_qty, number), adjustQty: optional(r.adjust_qty, number), price: optional(r.price, number), unit: optional(r.unit, text), line: typeof r.line === "string" ? text(r.line) : null, plans: optional(r.plans, (a) => a.map(isoDate)), idle: optional(r.idle_days) })),
    trend: (m.trend || []).map((r) => ({ from: text(r.from), to: text(r.to), current: r.current == null ? null : number(r.current), issued: number(r.issued) }))
  };
}
function qualityPayload(m, date) {
  if (m?.date !== date || !Array.isArray(m.rows)) throw Error("Invalid OQC snapshot");
  let inspected = 0, defective = 0;
  const seen = /* @__PURE__ */ new Set();
  const rows = m.rows.map((r) => {
    const line = text(r.line).trim(), key = line.toLowerCase();
    const n = count2(r.inspected), bad = count2(r.defective);
    if (!line || seen.has(key) || bad > n) throw Error("Invalid OQC line");
    seen.add(key);
    inspected = count2(inspected + n);
    defective = count2(defective + bad);
    return { line, previous: optional(r.previous, percent), inspected: n, defective: bad, rate: n ? 100 * bad / n : null };
  });
  return { ...qualityExtras(m.dashboard ?? {}, date), date, rows, inspected, defective, rate: inspected ? 100 * defective / inspected : null };
}
var optional = (v, check = count2) => v == null ? null : check(v);
function percent(v) {
  if (number(v) < 0 || v > 100) throw Error("Invalid ERP percentage");
  return v;
}
function isoDate(v) {
  if (!/^20\d\d-\d\d-\d\d$/.test(text(v)) || new Date(v).toISOString().slice(0, 10) !== v) throw Error("Invalid ERP date");
  return v;
}
function rates(rows) {
  return (rows ?? []).map((r) => ({ label: text(r.label), rate: optional(r.rate, percent), previous: optional(r.previous, percent) }));
}
function qualityExtras(d, date) {
  const daily = (d.daily ?? []).map((r) => ({
    date: isoDate(r.date),
    rate: optional(r.rate, percent),
    scrap: optional(r.scrap, percent),
    model: optional(r.model, text)
  }));
  if (daily.some((r) => r.date > date || r.date < date.slice(0, 8) + "01")) throw Error("Invalid daily OQC period");
  return {
    lossGoal: optional(d.lossGoal, percent),
    goal: optional(d.goal, percent),
    mtdRate: optional(d.mtdRate, percent),
    previousRate: optional(d.previousRate, percent),
    priorMtdRate: optional(d.priorMtdRate, percent),
    lossRate: optional(d.lossRate, percent),
    models: rates(d.models),
    hours: rates(d.hours),
    scrapModels: rates(d.scrapModels),
    daily
  };
}
function lossExtras(d) {
  const ea = d.ea == null ? null : Object.fromEntries(["opening", "issued", "reduced", "current", "forecast", "goal"].map((k) => [k, optional(d.ea[k])]));
  if (ea && [ea.opening, ea.issued, ea.reduced, ea.current].every(Number.isFinite) && ea.opening + ea.issued - ea.reduced !== ea.current) throw Error("Unbalanced EA");
  return { ea, lossModels: rates(d.lossModels) };
}

// supabase/functions/production/reader.mjs
var oqcDashboard = "ilsungtech_erp.il_sung_tech_erp.page.oqc_dashboard.oqc_dashboard.get_report";
var reports = ["quality", "pending", "manpower"];
function validDay(date) {
  return /^20\d\d-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
}
function operationsReader(env2, request = fetch) {
  const method = env2("ERP_OQC_METHOD") || "";
  const nativeOqc = method === oqcDashboard;
  const available = /^ilsungtech_erp(?:\.[a-zA-Z_]\w*)+$/.test(method) ? reports : reports.slice(1);
  const key = env2("ERP_KEY"), secret = env2("ERP_SECRET");
  async function get(path, params) {
    const post = path === "ilsungtech_erp.api.workforce_report.get_department_standard_report" || path === "ilsungtech_erp.api.workforce_report.get_attendance_report" || path === oqcDashboard || path === "ilsungtech_erp.api.unplan_loss.get_unplan_loss" || path === "ilsungtech_erp.api.bom_manager.get_materials_info";
    const form = new URLSearchParams(params);
    const url = "https://next.il-sungtech.com/api/method/" + path + (post ? "" : "?" + form);
    const response = await request(url, {
      method: post ? "POST" : "GET",
      body: post ? form : void 0,
      headers: { Authorization: "token " + key + ":" + secret, Accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(25e3)
    });
    if (!response.ok) throw new Error("ERP HTTP " + response.status);
    const result = await response.json();
    if (!result.message || result.exc) throw new Error("Invalid ERP response");
    return result.message;
  }
  async function employeeMovement(date) {
    const monday = new Date(Date.parse(date));
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    const start = [date.slice(0, 8) + "01", monday.toISOString().slice(0, 10)].sort()[0];
    const events = /* @__PURE__ */ new Map();
    const official = (value) => /^(ct|chinhthuc|official|permanent|fulltime)$/.test(String(value).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, ""));
    for (const field of ["date_of_joining", "relieving_date"]) {
      let offset = 0;
      for (; ; ) {
        const params = new URLSearchParams({
          fields: JSON.stringify(["employment_type", field, ...field === "relieving_date" ? ["status"] : []]),
          filters: JSON.stringify([[field, "between", [start, date]], ...field === "relieving_date" ? [["status", "=", "Left"]] : []]),
          limit_start: String(offset),
          limit_page_length: "500",
          order_by: "name asc"
        });
        const response = await request("https://next.il-sungtech.com/api/resource/Employee?" + params, {
          headers: { Authorization: "token " + key + ":" + secret, Accept: "application/json" },
          redirect: "error",
          signal: AbortSignal.timeout(25e3)
        });
        if (!response.ok) throw Error("Employee source unavailable");
        const payload = await response.json();
        if (!Array.isArray(payload.data)) throw Error("Invalid Employee response");
        for (const row of payload.data) {
          if (!official(row.employment_type)) continue;
          const d = row[field];
          if (!validDay(d) || d < start || d > date) throw Error("Invalid Employee date");
          const value = events.get(d) || { date: d, joined: 0, left: 0 };
          value[field === "date_of_joining" ? "joined" : "left"]++;
          events.set(d, value);
        }
        if (payload.data.length < 500) break;
        offset += 500;
        if (offset >= 1e4) throw Error("Employee pagination incomplete");
      }
    }
    return { start, end: date, source: "Employee", basis: "official-effective-date", events: [...events.values()].sort((a, b) => a.date.localeCompare(b.date)) };
  }
  async function read(report, date) {
    if (!validDay(date)) throw new Error("Invalid date");
    if (!available.includes(report)) throw new Error("Unavailable report");
    if (!key || !secret) throw new Error("Missing ERP credentials");
    if (report === "quality" && nativeOqc) {
      const message = await get(method, { period: "day", date, team: "[]", line: "[]", model: "[]", group: "[]", refresh: "0" });
      const quality = nativeQuality(message, date);
      try {
        const monthly = await get(method, { period: "month", date: date.slice(0, 8) + "01", team: "[]", line: "[]", model: "[]", group: "[]", refresh: "0" });
        quality.mtdRate = nativeQualityMonth(monthly, date, quality);
        quality.mtdStatus = quality.mtdRate == null ? "no_output" : "ready";
      } catch (error) {
        quality.mtdRate = null;
        quality.mtdStatus = error?.message === "OQC snapshots differ" ? "snapshots_differ" : error?.message === "Invalid OQC month" ? "invalid_period" : error?.message === "Invalid OQC month row" ? "invalid_row" : error?.message === "Invalid OQC count" ? "invalid_count" : "unavailable";
      }
      return quality;
    }
    if (report === "quality") return qualityPayload(await get(method, { date }), date);
    if (report === "pending") {
      const start = date.slice(0, 8) + "01";
      const result2 = await get("ilsungtech_erp.api.unplan_loss.get_unplan_loss", { period: "custom", date: start, to_date: date, line: "[]", model: "[]", refresh: "1" });
      const pending = pendingPayload(result2, start, date);
      const codes = [...new Set((pending.positiveCodes || []).map((r) => r.code))];
      const prices = /* @__PURE__ */ new Map();
      let priceFailed = false;
      for (let i = 0; i < codes.length; i += 100) {
        try {
          const info = await get("ilsungtech_erp.api.bom_manager.get_materials_info", { item_codes: JSON.stringify(codes.slice(i, i + 100)) });
          for (const code of codes.slice(i, i + 100)) {
            const row = info?.[code], rate = row?.rate_usd;
            if (row?.name === code && Number.isFinite(rate) && rate >= 0) prices.set(code, rate);
          }
        } catch {
          priceFailed = true;
        }
      }
      for (const row of pending.positiveCodes || []) {
        const rate = prices.get(row.code);
        row.value = rate != null && Number.isFinite(row.qty * rate) ? row.qty * rate : null;
        row.price = rate ?? null;
      }
      if (priceFailed) pending.warning = [pending.warning, "Ch\u01B0a t\u1EA3i \u0111\u01B0\u1EE3c \u0111\u01A1n gi\xE1 t\u1EEB BOM Manager; ki\u1EC3m tra quy\u1EC1n \u0111\u1ECDc c\u1EE7a t\xE0i kho\u1EA3n API."].filter(Boolean).join(" ");
      return pending;
    }
    const [attendance, standard] = await Promise.all([
      get("ilsungtech_erp.api.workforce_report.get_attendance_report", { period: "day", date, to_date: "", department: "", shift: "", employment_type: "" }),
      get("ilsungtech_erp.api.workforce_report.get_department_standard_report", { period: "day", date, to_date: "" }).catch(() => null)
    ]);
    const result = activeAttendance(attendance, date, standard);
    result.movement = await employeeMovement(date).catch(() => null);
    return result;
  }
  return { available, read };
}

// supabase/functions/production/index.ts
var env = (key) => Deno.env.get(key) || "";
var headers = { "Access-Control-Allow-Origin": env("DASHBOARD_ORIGIN"), "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-client-info", "Access-Control-Allow-Methods": "GET,OPTIONS", "Cache-Control": "no-store", "Content-Type": "application/json" };
var reply = (status, body) => new Response(JSON.stringify(body), { headers, status });
Deno.serve(async (req) => {
  if (!headers["Access-Control-Allow-Origin"] || req.headers.get("origin") !== headers["Access-Control-Allow-Origin"]) return reply(403, {});
  if (req.method === "OPTIONS") return reply(200, {});
  if (req.method !== "GET") return reply(405, {});
  const token = req.headers.get("authorization") || "";
  if (!token.startsWith("Bearer ")) return reply(401, {});
  try {
    const auth = await fetch(env("SUPABASE_URL") + "/auth/v1/user", { headers: { apikey: env("SUPABASE_ANON_KEY"), Authorization: token }, signal: AbortSignal.timeout(8e3) });
    if (!auth.ok) return reply(401, {});
    const user = await auth.json();
    const email = user.email?.toLowerCase();
    if (!email || !user.email_confirmed_at || user.app_metadata?.provider !== "google" || !user.identities?.some((x) => x.provider === "google" && x.identity_data?.email_verified === true && x.identity_data?.email?.toLowerCase() === email) || !env("APPROVED_EMAILS").toLowerCase().split(",").map((s) => s.trim()).includes(email)) return reply(403, {});
    const date = new URL(req.url).searchParams.get("date") || "";
    if (!validDay(date)) return reply(400, {});
    if (!env("ERP_KEY") || !env("ERP_SECRET")) return reply(503, {});
    const reader = operationsReader(env);
    const query = new URL(req.url).searchParams;
    const report = query.get("report") || "";
    if (report === "line-confirm") {
      const plans = await Promise.all(["Day", "Night"].map(async (shift2) => {
        const body = new URLSearchParams({ from_date: date, to_date: date, shift: shift2, team: "All", lines: "[]", models: "[]", line_leader: "[]", shift_leader: "[]", scope: "overview" });
        const response = await fetch("https://next.il-sungtech.com/api/method/ilsungtech_erp.il_sung_tech_erp.page.production_dashboard.production_dashboard.get_dashboard", { method: "POST", headers: { Authorization: "token " + env("ERP_KEY") + ":" + env("ERP_SECRET"), Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" }, body, redirect: "error", signal: AbortSignal.timeout(2e4) });
        if (!response.ok) throw Error("Line Confirm source unavailable");
        const { message } = await response.json(), value = message?.totals?.line_confirm_qty;
        if (message?.from_date !== date || message?.to_date !== date || !Number.isFinite(value) || value < 0) throw Error("Invalid Line Confirm shift");
        return value;
      }));
      const lineConfirm = plans[0] + plans[1];
      if (!Number.isFinite(lineConfirm)) return reply(502, {});
      return reply(200, { date, lineConfirm, lineConfirmByShift: { A: plans[0], C: plans[1] } });
    }
    if (reports.includes(report)) {
      if (!reader.available.includes(report)) return reply(501, {});
      try {
        return reply(200, { date, [report]: await reader.read(report, date) });
      } catch (error) {
        if (report !== "pending") throw error;
        const err = error;
        const codes = { "Invalid ERP closing period": "PENDING_PERIOD", "Invalid ERP pending start": "PENDING_START_DATE", "Invalid ERP pending end": "PENDING_END_DATE", "Invalid ERP pending codes": "PENDING_CODES", "Unexpected loss currency": "PENDING_CURRENCY", "Unbalanced loss": "PENDING_BALANCE" };
        const code = codes[err.message || ""] || (/^ERP HTTP [45]\d\d$/.test(err.message || "") ? "PENDING_HTTP_" + err.message.slice(-3) : err.name === "TimeoutError" || err.name === "AbortError" ? "PENDING_TIMEOUT" : "PENDING_SCHEMA");
        const window = err.pendingPeriod;
        const pendingPeriod = window ? { from: validDay(window.from || "") ? window.from : null, to: validDay(window.to || "") ? window.to : null, period: ["day", "month", "closing", "custom"].includes(window.period || "") ? window.period : null } : void 0;
        console.warn(JSON.stringify({ event: "pending_read_failed", date, code }));
        return reply(502, { code, ...pendingPeriod ? { pendingPeriod } : {} });
      }
    }
    if (query.get("report") === "revenue") {
      const start2 = query.get("period") === "month" ? date.slice(0, 8) + "01" : date;
      const endpoint = "https://next.il-sungtech.com/api/method/ilsungtech_erp.il_sung_tech_erp.page.sales_forecast_dashboard.sales_forecast_dashboard.get_revenue_report";
      const res2 = await fetch(endpoint + "?period=custom&key=" + start2 + "~" + date, { headers: { Authorization: "token " + env("ERP_KEY") + ":" + env("ERP_SECRET"), Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(25e3) });
      if (!res2.ok) return reply(502, {});
      const { message: m2 } = await res2.json();
      const c = m2?.cur;
      if (c?.from !== start2 || c?.to !== date || !Number.isFinite(c.revenue) || !Array.isArray(m2.models)) return reply(502, {});
      return reply(200, { date, revenue: {
        amount: c.revenue,
        qty: c.qty,
        price: c.price,
        missing: c.no_price_qty,
        models: m2.models.filter((x) => x.qty).map((x) => ({ model: x.model, group: x.group, output: x.revenue / 1e6 })),
        daily: m2.trend.filter((x) => x.from === x.to && x.from >= start2 && x.to <= date && x.qty).map((x) => ({ date: x.from, amount: x.revenue }))
      } });
    }
    if (query.get("report") === "forecast") {
      const get = async (path) => {
        const response = await fetch("https://next.il-sungtech.com/api/method/ilsungtech_erp.api.sales_forecast_board." + path, { headers: { Authorization: "token " + env("ERP_KEY") + ":" + env("ERP_SECRET"), Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(14e3) });
        if (!response.ok) throw Error();
        return (await response.json()).message;
      };
      const { weeks } = await get("get_weeks");
      const matches = weeks.filter((w) => /^\d{4}-\d\d-\d\d$/.test(w.week_start) && w.week_start <= date && Date.parse(date) - Date.parse(w.week_start) < 7 * 864e5);
      if (!matches.length) return reply(200, { date, forecast: null });
      if (matches.length !== 1) return reply(409, {});
      const week = await get("get_week_data?week_start=" + matches[0].week_start);
      if (!week.exists || week.name !== matches[0].name || week.dates.length !== 7 || !week.dates.includes(date) || ![0, 1].includes(week.docstatus)) return reply(502, {});
      const days = week.dates.map((day) => {
        let qty = 0, seen = false;
        for (const row of week.rows) {
          const cell = row.days[day];
          if (!cell) continue;
          if (!Number.isFinite(cell.qty)) throw Error();
          qty += cell.qty;
          seen = true;
        }
        return { day, qty: seen ? qty : null };
      });
      const total = days.reduce((a, r) => a + (r.qty ?? 0), 0);
      if (!Number.isFinite(week.total_demand) || Math.abs(total - week.total_demand) > 0.01) return reply(502, {});
      return reply(200, { date, forecast: { days, total, draft: week.docstatus === 0 } });
    }
    const start = query.get("period") === "month" ? date.slice(0, 8) + "01" : date;
    const shift = query.get("shift") ?? "All";
    if (!["All", "Day", "Night"].includes(shift)) return reply(400, {});
    const params = new URLSearchParams({ shift, team: shift === "All" ? "All" : "Auto", plan_date: start, to_date: date });
    for (const field of ["model", "line"]) {
      const value = query.get(field);
      if (value) {
        if (value.length > 180 || value === "All" || value.trim() !== value) return reply(400, {});
        params.set(field, JSON.stringify([value]));
      }
    }
    const res = await fetch("https://next.il-sungtech.com/api/method/ilsungtech_erp.api.production_progress.get_report?" + params, { headers: { Authorization: "token " + env("ERP_KEY") + ":" + env("ERP_SECRET"), Accept: "application/json" }, redirect: "error", signal: AbortSignal.timeout(2e4) });
    if (!res.ok) return reply(502, {});
    const { message: m } = await res.json();
    if (shift !== "All" && m?.shift !== shift || m?.plan_date !== start || start !== date && m.to_date !== date || !Number.isFinite(m.kpi?.output) || !Array.isArray(m.hourly) || !Array.isArray(m.line_models)) return reply(502, {});
    const { output, eff_st, lines_running, models_running, last_update } = m.kpi;
    return reply(200, { date, operationsReports: reader.available, revenueAvailable: true, forecastAvailable: true, version: 2, shift, team: m.team, start, kpi: last_update ? { target: m.kpi.output_target, output, eff_st, lines_running, models_running, last_update } : null, rows: m.line_models.map(({ line, model, output: output2 }) => ({ line, model, output: output2 })), hours: m.hourly.filter((x) => x.has_data).map(({ label: label2, output: output2, eff_st: eff_st2 }) => ({ label: label2, output: output2, eff_st: eff_st2 })) });
  } catch {
    return reply(502, {});
  }
});
