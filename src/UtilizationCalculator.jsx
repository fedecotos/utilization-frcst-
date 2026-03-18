import { useState, useEffect } from "react";

const RED      = "#A61C00";
const RED_DARK = "#8B1700";
const GRAY_BG  = "#EFEFEF";
const BORDER   = "#ddd";
const TARGET   = 0.83;

const INITIAL_ROWS = [
  { id:  7, category: "Services - Platform Partnerships", people: "David, Beth, Rey, CC (Justin and Zach modeled as non bill)", avg: 0,    count: 4,  bench: 0,    note: "" },
  { id:  8, category: "Incubate+ Strategy",               people: "Rupa",               avg: 0.5,  count: 1,  bench: 0,    note: "Reporting to Don" },
  { id:  9, category: "Incubate+ POC Delivery",           people: "Irene",              avg: 0.5,  count: 1,  bench: 0,    note: "" },
  { id: 10, category: "Delivery Heads",                   people: "Tom, Nathan, Vijay", avg: 0.25, count: 3,  bench: 0,    note: "" },
  { id: 11, category: "Delivery Excellence",              people: "Victor",             avg: 0.25, count: 1,  bench: 0,    note: "" },
  { id: 12, category: "Workforce Management",             people: "Federico",           avg: 0,    count: 1,  bench: 0,    note: "" },
  { id: 13, category: "Team Members",                     people: "",                   avg: 1,    count: -1, bench: -1,   note: "" }, // -1 = formula-driven
  { id: 14, category: "Leadership",                       people: "Kristen",            avg: 0,    count: 1,  bench: 0,    note: "" },
  { id: 15, category: "Delivery Leads (SPM, SSA)",        people: "",                   avg: 0.75, count: 20, bench: -1,   note: "" }, // -1 = formula-driven
  { id: 16, category: "Delivery Directors",               people: "Homa, Leo",          avg: 0.75, count: 2,  bench: 0,    note: "" },
  { id: 17, category: "", people: "", avg: 0, count: 0, bench: 0, note: "" },
  { id: 18, category: "", people: "", avg: 0, count: 0, bench: 0, note: "" },
];

const TOTAL_HC = 550;

// ── Editable cell ─────────────────────────────────────────────────────────
function Cell({ value, onChange, style = {}, placeholder = "", align = "left" }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  const commit = () => { setEditing(false); onChange(draft); };

  if (editing) {
    return (
      <input autoFocus value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={e => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
        style={{ width: "100%", border: "none", outline: "2px solid #2563eb", background: "#fff",
          padding: "4px 6px", fontSize: 13, fontFamily: "inherit", boxSizing: "border-box",
          borderRadius: 2, textAlign: align, ...style }}
      />
    );
  }
  return (
    <div onClick={() => { setDraft(String(value ?? "")); setEditing(true); }}
      title="Click to edit"
      style={{ padding: "4px 6px", fontSize: 13, cursor: "pointer", minHeight: 24,
        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
        borderRadius: 2, transition: "background 0.1s", textAlign: align, ...style }}
      onMouseEnter={e => e.currentTarget.style.background = "#e8f0fe"}
      onMouseLeave={e => e.currentTarget.style.background = "transparent"}
    >
      {!value && placeholder ? <span style={{ color: "#bbb" }}>{placeholder}</span> : value}
    </div>
  );
}

// ── Number input widget ───────────────────────────────────────────────────
function NumInput({ value, onChange, suffix = "", style = {} }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
      <input type="number" value={value}
        onChange={e => onChange(parseFloat(e.target.value) || 0)}
        style={{ width: 72, border: `1px solid ${BORDER}`, borderRadius: 4, padding: "6px 8px",
          fontSize: 14, fontWeight: 600, fontFamily: "inherit", outline: "none",
          textAlign: "right", ...style }}
      />
      {suffix && <span style={{ fontSize: 12, color: "#888" }}>{suffix}</span>}
    </div>
  );
}

// ── Gauge bar ─────────────────────────────────────────────────────────────
function GaugeBar({ pct, target = TARGET }) {
  const capped = Math.min(pct, 1.2);
  const color = pct >= target ? "#16a34a" : pct >= target - 0.05 ? "#d97706" : "#dc2626";
  return (
    <div style={{ position: "relative", height: 12, background: "#e5e7eb", borderRadius: 99, overflow: "visible" }}>
      <div style={{ width: `${Math.min(capped / 1.2 * 100, 100)}%`, height: "100%",
        background: color, borderRadius: 99, transition: "width 0.4s" }} />
      {/* target marker */}
      <div style={{ position: "absolute", top: -4, left: `${(target / 1.2) * 100}%`,
        width: 2, height: 20, background: RED_DARK, borderRadius: 1 }}
        title={`Target: ${(target * 100).toFixed(0)}%`} />
    </div>
  );
}

// ── localStorage helpers ─────────────────────────────────────────────────
function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v !== null ? JSON.parse(v) : fallback;
  } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

export default function UtilizationCalculator() {
  const [rows, setRows] = useState(() => load("uc_rows", INITIAL_ROWS));
  const [ptoWeeks, setPtoWeeks] = useState(() => load("uc_ptoWeeks", 5));

  // Weekly calculator state
  const [wkCapacity, setWkCapacity]           = useState(() => load("uc_wkCapacity", 40));
  const [wkBench, setWkBench]                 = useState(() => load("uc_wkBench", 2));
  const [wkPto, setWkPto]                     = useState(() => load("uc_wkPto", 0));
  const [wkKnownBillable, setWkKnownBillable] = useState(() => load("uc_wkKnownBillable", ""));
  const [wkMode, setWkMode]                   = useState(() => load("uc_wkMode", "calc"));
  const [wkBacklog, setWkBacklog]             = useState(() => load("uc_wkBacklog", ""));

  // Underbilling summary table
  const [ubWeeks, setUbWeeks] = useState(() => load("uc_ubWeeks", [
    { id: 1, label: "02/22/2026 - 02/28/2026", capacity: 22097, billableHours: 18288, ptoHours: 1223, benchHours: 0, weekStart: "2026-02-22" },
    { id: 2, label: "03/01/2026 - 03/07/2026", capacity: 0, billableHours: 0, ptoHours: 0, benchHours: 0, weekStart: "2026-03-01" },
  ]));
  const [ubNextId, setUbNextId] = useState(() => load("uc_ubNextId", 3));
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pickedDate, setPickedDate]         = useState("");
  const [pickedMonth, setPickedMonth]       = useState("");
  const [addMode, setAddMode]               = useState("week"); // "week" | "month"

  // ── Persist to localStorage on every change ───────────────────────────
  useEffect(() => save("uc_rows",           rows),           [rows]);
  useEffect(() => save("uc_ptoWeeks",       ptoWeeks),       [ptoWeeks]);
  useEffect(() => save("uc_wkCapacity",     wkCapacity),     [wkCapacity]);
  useEffect(() => save("uc_wkBench",        wkBench),        [wkBench]);
  useEffect(() => save("uc_wkPto",          wkPto),          [wkPto]);
  useEffect(() => save("uc_wkKnownBillable",wkKnownBillable),[wkKnownBillable]);
  useEffect(() => save("uc_wkMode",         wkMode),         [wkMode]);
  useEffect(() => save("uc_wkBacklog",      wkBacklog),      [wkBacklog]);
  useEffect(() => save("uc_ubWeeks",        ubWeeks),        [ubWeeks]);
  useEffect(() => save("uc_ubNextId",       ubNextId),       [ubNextId]);


  // ── Team table calculations ─────────────────────────────────────────────
  const impactPerWeek = ptoWeeks / 52;

  const upper    = rows.filter(r => r.id >= 7  && r.id <= 12).reduce((s, r) => s + (r.count >= 0 ? r.count : 0), 0);
  const lower    = rows.filter(r => r.id >= 14 && r.id <= 18).reduce((s, r) => s + (r.count >= 0 ? r.count : 0), 0);
  const teamCount = TOTAL_HC - upper - lower;

  const getCount = (r) => (r.count === -1 || r.count === null) ? teamCount : (r.count ?? 0);
  const getG     = (r) => (r.pto !== undefined && r.pto !== null) ? r.pto : getCount(r) * impactPerWeek;
  const getH     = (r) => r.bench === -1 ? getCount(r) * 0.05 : (r.bench || 0);
  const getF     = (r) => (r.avg * getCount(r)) - getG(r) - getH(r);

  const totalE   = rows.reduce((s, r) => s + getCount(r), 0);
  const totalF   = rows.reduce((s, r) => s + getF(r), 0);
  const utilPct  = totalE > 0 ? totalF / totalE : 0;

  const updateRow = (id, field, raw) => {
    let val = raw;
    if (field === "avg") val = (parseFloat(raw) || 0) / 100;
    else if (field === "count") val = parseInt(raw) || 0;
    else if (field === "bench") val = parseFloat(raw) || 0;
    else if (field === "pto") val = parseFloat(raw) || 0;
    setRows(prev => prev.map(r => r.id === id ? { ...r, [field]: val } : r));
  };

  // ── Weekly calculator ───────────────────────────────────────────────────
  // Backlogged = known billable hours (drives utilization)
  // Capacity - Bench - PTO = available headroom (not billable itself)
  const wkBacklogHrs    = wkBacklog !== "" ? Math.max(0, parseFloat(wkBacklog) || 0) : 0;
  const wkAvailable     = Math.max(0, wkCapacity - wkBench - wkPto); // headroom, not billable
  const wkBillable      = wkMode === "known" && wkKnownBillable !== ""
                            ? Math.max(0, parseFloat(wkKnownBillable) || 0)
                            : wkBacklogHrs;  // backlog IS the known billable
  const wkUtil          = wkCapacity > 0 ? wkBillable / wkCapacity : 0;
  const wkHrsNeeded     = TARGET * wkCapacity;          // hrs needed to hit 83%
  const wkHrsDelta      = wkBillable - wkHrsNeeded;     // surplus / deficit
  const wkGap           = wkUtil - TARGET;
  const wkStillNeeded   = Math.max(0, wkHrsNeeded - wkBillable); // hrs still to find
  // Max PTO you can approve: capacity - bench - hrs needed by backlog coverage
  const wkMaxPto        = Math.max(0, wkCapacity - wkBench - wkHrsNeeded);

  // ── Styles ────────────────────────────────────────────────────────────
  const th = (align = "left") => ({
    background: RED, color: "#fff", fontWeight: 700, fontSize: 12,
    padding: "9px 10px", textAlign: align, border: `1px solid ${RED_DARK}`,
    letterSpacing: "0.04em", textTransform: "uppercase",
  });
  const td = (align = "left", bg = "#fff") => ({
    borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
    background: bg, textAlign: align, verticalAlign: "middle",
  });

  const utilColor = (p) => p >= TARGET ? "#166534" : p >= TARGET - 0.05 ? "#92400e" : "#991b1b";
  const utilBg    = (p) => p >= TARGET ? "#f0fdf4" : p >= TARGET - 0.05 ? "#fffbeb" : "#fef2f2";
  const utilBdr   = (p) => p >= TARGET ? "#86efac" : p >= TARGET - 0.05 ? "#fde68a" : "#fecaca";

  return (
    <div style={{ minHeight: "100vh", background: "#f2f2f2", fontFamily: "'Georgia','Times New Roman',serif" }}>

      {/* ── Header ── */}
      <div style={{ background: "#fff", borderBottom: `3px solid ${RED}`, padding: "16px 32px",
        display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 16 }}>
        <div>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.18em", color: RED,
            textTransform: "uppercase", marginBottom: 3 }}>Commerce · 2025</div>
          <div style={{ fontSize: 24, fontWeight: 700, color: "#111", letterSpacing: "-0.02em" }}>
            Services Utilization Calculator
          </div>
        </div>
        <div style={{ display: "flex", gap: 14, alignItems: "stretch", flexWrap: "wrap" }}>
          <div style={{ background: "#fafafa", border: `1px solid ${BORDER}`, borderRadius: 8, padding: "10px 16px" }}>
            <div style={{ fontSize: 10, color: "#888", fontWeight: 700, letterSpacing: "0.12em",
              textTransform: "uppercase", marginBottom: 6 }}>PTO Weeks / Year</div>
            <NumInput value={ptoWeeks} onChange={setPtoWeeks} />
          </div>
          <div style={{ background: "#fff8f6", border: `1px solid #f5c6bb`, borderRadius: 8,
            padding: "10px 16px", textAlign: "right", minWidth: 130 }}>
            <div style={{ fontSize: 10, color: RED, fontWeight: 700, letterSpacing: "0.12em",
              textTransform: "uppercase", marginBottom: 4 }}>Impact Per Week</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: RED_DARK }}>
              {(impactPerWeek * 100).toFixed(2)}%
            </div>
            <div style={{ fontSize: 10, color: "#bbb", marginTop: 2 }}>{ptoWeeks} ÷ 52</div>
          </div>
          <div style={{ background: utilBg(utilPct), border: `1px solid ${utilBdr(utilPct)}`,
            borderRadius: 8, padding: "10px 16px", textAlign: "right", minWidth: 170 }}>
            <div style={{ fontSize: 10, color: utilColor(utilPct), fontWeight: 700,
              letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 4 }}>
              Expected Utilization
            </div>
            <div style={{ fontSize: 22, fontWeight: 800, color: utilColor(utilPct) }}>
              {(utilPct * 100).toFixed(2)}%
            </div>
            <div style={{ fontSize: 10, color: "#bbb", marginTop: 2 }}>
              Target: {(TARGET * 100).toFixed(0)}% &nbsp;
              {utilPct >= TARGET
                ? <span style={{ color: "#16a34a" }}>✓ On track</span>
                : <span style={{ color: "#dc2626" }}>↓ {((TARGET - utilPct) * 100).toFixed(1)}% below</span>}
            </div>
          </div>
        </div>
      </div>

      <div style={{ padding: "28px 32px" }}>

        {/* ── Team Table ── */}
        <div style={{ background: "#fff", borderRadius: 8, boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
          overflow: "hidden", border: `1px solid ${BORDER}` }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ ...th("left"), width: "19%", borderLeft: `1px solid ${RED_DARK}` }}>Category</th>
                <th style={{ ...th("left"), width: "24%" }}>Team Members</th>
                <th style={{ ...th("center"), width: "6%" }}>Avg %</th>
                <th style={{ ...th("center"), width: "6%" }}>Count</th>
                <th style={{ ...th("center"), width: "8%" }}>Billable (F)</th>
                <th style={{ ...th("center"), width: "7%" }}>PTO (G)</th>
                <th style={{ ...th("center"), width: "7%" }}>Bench (H)</th>
                <th style={{ ...th("left"), width: "18%" }}>Notes</th>
                <th style={{ ...th("center"), width: "5%" }}>✕</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const cnt     = getCount(row);
                const gx      = getG(row);
                const hx      = getH(row);
                const fx      = getF(row);
                const isTeam  = row.id === 13;
                const benchAuto = row.bench === -1;
                const isEmpty = !row.category && !row.people && row.count === 0;
                const bg      = isEmpty ? "#fafafa" : "#fff";

                return (
                  <tr key={row.id}>
                    <td style={{ ...td("left", bg), borderLeft: `1px solid ${BORDER}` }}>
                      <Cell value={row.category} onChange={v => updateRow(row.id, "category", v)}
                        placeholder="—" style={{ color: isEmpty ? "#ccc" : "#1a1a1a" }} />
                    </td>
                    <td style={td("left", bg)}>
                      <Cell value={row.people} onChange={v => updateRow(row.id, "people", v)}
                        style={{ color: "#444" }} placeholder="—" />
                    </td>
                    <td style={td("center", bg)}>
                      <Cell value={`${Math.round(row.avg * 100)}%`}
                        onChange={v => updateRow(row.id, "avg", v.replace("%", ""))}
                        align="center" style={{ fontWeight: 500 }} />
                    </td>
                    <td style={td("center", bg)}>
                      <Cell
                        value={cnt}
                        onChange={v => {
                          const n = parseInt(v) || 0;
                          // If editing team members, store as positive count overriding formula
                          updateRow(row.id, "count", n);
                        }}
                        align="center"
                        placeholder={isTeam ? String(cnt) : "0"}
                        style={{ color: isTeam ? "#555" : "#333", fontStyle: isTeam ? "italic" : "normal" }}
                      />
                    </td>
                    <td style={{ ...td("center", bg), fontWeight: 600,
                      color: fx < 0 ? "#dc2626" : fx > 0 ? "#15803d" : "#999" }}>
                      <div style={{ padding: "4px 8px", fontSize: 13 }}>
                        {isEmpty ? "" : fx.toFixed(2)}
                      </div>
                    </td>
                    <td style={{ ...td("center", bg), color: "#666" }}>
                      {isEmpty ? <div style={{ padding: "4px 8px" }} /> : (
                        <Cell
                          value={row.pto !== undefined && row.pto !== null ? row.pto : gx.toFixed(2)}
                          onChange={v => updateRow(row.id, "pto", parseFloat(v) || 0)}
                          align="center"
                          placeholder={gx.toFixed(2)}
                          style={{ color: "#666" }}
                        />
                      )}
                    </td>
                    <td style={td("center", bg)}>
                      {isEmpty ? <div style={{ padding: "4px 8px" }} /> : (
                        <Cell
                          value={benchAuto ? hx.toFixed(2) : (hx > 0 ? hx.toFixed(2) : "")}
                          onChange={v => updateRow(row.id, "bench", parseFloat(v) || 0)}
                          align="center"
                          placeholder="0"
                          style={{ color: benchAuto ? "#888" : "#555", fontStyle: benchAuto ? "italic" : "normal" }}
                        />
                      )}
                    </td>
                    <td style={{ ...td("left", bg) }}>
                      <Cell value={row.note} onChange={v => updateRow(row.id, "note", v)}
                        style={{ color: "#888", fontSize: 12, fontStyle: "italic" }} />
                    </td>
                    <td style={{ ...td("center", bg), borderRight: `1px solid ${BORDER}` }}>
                      <span onClick={() => setRows(p => p.filter(r => r.id !== row.id))}
                        style={{ cursor: "pointer", color: "#ddd", fontSize: 16, userSelect: "none" }}
                        onMouseEnter={e => e.target.style.color = "#dc2626"}
                        onMouseLeave={e => e.target.style.color = "#ddd"}>×</span>
                    </td>
                  </tr>
                );
              })}

              {/* Total */}
              <tr style={{ background: GRAY_BG }}>
                <td colSpan={3} style={{ borderLeft: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`,
                  padding: "8px 10px", textAlign: "right", fontWeight: 700, fontSize: 13, color: "#333" }}>
                  Total
                </td>
                <td style={{ ...td("center", GRAY_BG), fontWeight: 800, fontSize: 15 }}>{totalE}</td>
                <td style={{ ...td("center", GRAY_BG), fontWeight: 700,
                  color: totalF < 0 ? "#dc2626" : "#15803d" }}>{totalF.toFixed(2)}</td>
                <td style={td("center", GRAY_BG)} /><td style={td("center", GRAY_BG)} />
                <td style={{ ...td("left", GRAY_BG), borderRight: `1px solid ${BORDER}` }} colSpan={2} />
              </tr>

              {/* Expected Util */}
              <tr style={{ background: GRAY_BG }}>
                <td colSpan={3} style={{ borderLeft: `1px solid ${BORDER}`, borderBottom: `1px solid ${BORDER}`,
                  padding: "10px 12px", fontWeight: 700, fontSize: 14, color: "#111" }}>
                  Expected Utilization %
                </td>
                <td style={{ ...td("center", GRAY_BG), fontWeight: 800, fontSize: 20,
                  color: utilColor(utilPct) }}>
                  {(utilPct * 100).toFixed(2)}%
                </td>
                <td colSpan={5} style={{ background: GRAY_BG, borderBottom: `1px solid ${BORDER}`,
                  borderRight: `1px solid ${BORDER}`, padding: "8px 10px", fontSize: 11, color: "#aaa" }}>
                  = Billable Total ÷ Count Total &nbsp;·&nbsp; Target: {(TARGET * 100).toFixed(0)}%
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Add row button */}
        <div style={{ marginTop: 10, display: "flex", gap: 10 }}>
          <button onClick={() => {
            const newId = Math.max(...rows.map(r => r.id)) + 1;
            setRows(p => [...p, { id: newId, category: "", people: "", avg: 0, count: 0, bench: 0, note: "" }]);
          }} style={{ padding: "7px 16px", background: "#fff", border: `1px solid ${BORDER}`,
            borderRadius: 6, fontSize: 12, cursor: "pointer", color: "#444",
            boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}
            onMouseEnter={e => e.currentTarget.style.background = "#f5f5f5"}
            onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
            + Add Row
          </button>
          <button onClick={() => setRows(INITIAL_ROWS)}
            style={{ padding: "7px 16px", background: "#fff", border: `1px solid ${BORDER}`,
              borderRadius: 6, fontSize: 12, cursor: "pointer", color: "#444",
              boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}
            onMouseEnter={e => e.currentTarget.style.background = "#f5f5f5"}
            onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
            ↺ Reset Table
          </button>
          <button onClick={() => {
            if (window.confirm("Clear all saved data and reset to defaults?")) {
              Object.keys(localStorage).filter(k => k.startsWith("uc_")).forEach(k => localStorage.removeItem(k));
              setRows(INITIAL_ROWS);
              setPtoWeeks(5);
              setWkCapacity(40); setWkBench(2); setWkPto(0);
              setWkKnownBillable(""); setWkMode("calc"); setWkBacklog("");
              setUbWeeks([
                { id: 1, label: "02/22/2026 - 02/28/2026", capacity: 22097, billableHours: 18288, ptoHours: 1223, benchHours: 0, weekStart: "2026-02-22" },
                { id: 2, label: "03/01/2026 - 03/07/2026", capacity: 0, billableHours: 0, ptoHours: 0, benchHours: 0, weekStart: "2026-03-01" },
              ]);
              setUbNextId(3);
            }
          }} style={{ padding: "7px 16px", background: "#fff", border: `1px solid #fca5a5`,
            borderRadius: 6, fontSize: 12, cursor: "pointer", color: "#dc2626",
            boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}
            onMouseEnter={e => e.currentTarget.style.background = "#fef2f2"}
            onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
            🗑 Clear All Data
          </button>
          <span style={{ marginLeft: "auto", fontSize: 11, color: "#bbb", fontStyle: "italic", alignSelf: "center" }}>
            Click any cell to edit · Italicized values are formula-driven
          </span>
        </div>

        {/* ── Weekly Calculator ── */}
        <div style={{ marginTop: 32 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.18em", color: RED, textTransform: "uppercase" }}>
              Weekly Billable Hours Calculator
            </div>
            <div style={{ fontSize: 11, color: "#aaa" }}>Target: {(TARGET * 100).toFixed(0)}%</div>
            {/* Mode toggle */}
            <div style={{ marginLeft: "auto", display: "flex", background: "#f3f4f6", borderRadius: 6, padding: 3, gap: 2 }}>
              {[["calc", "Scenario Planner"], ["known", "Enter Actuals"]].map(([mode, label]) => (
                <button key={mode} onClick={() => setWkMode(mode)}
                  style={{ padding: "5px 12px", fontSize: 11, fontWeight: 600, border: "none", cursor: "pointer",
                    borderRadius: 4, fontFamily: "inherit",
                    background: wkMode === mode ? "#fff" : "transparent",
                    color: wkMode === mode ? RED : "#888",
                    boxShadow: wkMode === mode ? "0 1px 3px rgba(0,0,0,0.1)" : "none" }}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>

            {/* ── Left: Inputs ── */}
            <div style={{ background: "#fff", borderRadius: 8, border: `1px solid ${BORDER}`,
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)", padding: "20px 24px" }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#555", letterSpacing: "0.08em",
                textTransform: "uppercase", marginBottom: 18 }}>
                {wkMode === "calc" ? "Scenario Inputs" : "Actuals"}
              </div>

              {/* Always show capacity */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid #f3f4f6` }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>Total Capacity</div>
                  <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>hours available this week</div>
                </div>
                <NumInput value={wkCapacity} onChange={setWkCapacity} suffix="hrs"
                  style={{ borderColor: "#1d4ed844", color: "#1d4ed8" }} />
              </div>

              {wkMode === "calc" ? (
                <>
                  {/* Bench */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                    marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid #f3f4f6` }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>Bench Time</div>
                      <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>non-billable hours</div>
                    </div>
                    <NumInput value={wkBench} onChange={setWkBench} suffix="hrs"
                      style={{ borderColor: "#b4530944", color: "#b45309" }} />
                  </div>
                  {/* PTO */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                    marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid #f3f4f6` }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>PTO Hours</div>
                      <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>time off this week</div>
                    </div>
                    <NumInput value={wkPto} onChange={setWkPto} suffix="hrs"
                      style={{ borderColor: "#7c3aed44", color: "#7c3aed" }} />
                  </div>

                  {/* Backlogged Hours */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                    marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid #f3f4f6` }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>Backlogged Hours</div>
                      <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>known billable hours this week</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                      <input
                        type="number"
                        placeholder="—"
                        value={wkBacklog}
                        onChange={e => setWkBacklog(e.target.value)}
                        style={{ width: 72, border: `1px solid #16a34a44`, borderRadius: 4,
                          padding: "6px 8px", fontSize: 14, fontWeight: 600, fontFamily: "inherit",
                          outline: "none", textAlign: "right", color: "#16a34a" }}
                      />
                      <span style={{ fontSize: 12, color: "#888" }}>hrs</span>
                    </div>
                  </div>

                  {/* Available headroom (informational) */}
                  <div style={{ background: "#f8f8f8", borderRadius: 6, padding: "12px 14px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 4 }}>
                      <span style={{ color: "#555", fontWeight: 600 }}>Available Hours</span>
                      <span style={{ fontWeight: 800, color: "#374151", fontSize: 15 }}>{wkAvailable} hrs</span>
                    </div>
                    <div style={{ fontSize: 11, color: "#bbb" }}>
                      {wkCapacity} capacity − {wkBench} bench − {wkPto} PTO = {wkAvailable} hrs available
                    </div>
                  </div>

                  {/* Still needed to hit target */}
                  {wkBacklogHrs > 0 && (
                    <div style={{ marginTop: 12, background: wkStillNeeded === 0 ? "#f0fdf4" : "#fef2f2",
                      border: `1px solid ${wkStillNeeded === 0 ? "#bbf7d0" : "#fecaca"}`,
                      borderRadius: 6, padding: "10px 14px" }}>
                      <div style={{ fontSize: 11, fontWeight: 700,
                        color: wkStillNeeded === 0 ? "#15803d" : "#991b1b", marginBottom: 3 }}>
                        {wkStillNeeded === 0 ? "✓ Target covered by backlog" : "Still needed to hit 83%"}
                      </div>
                      <div style={{ fontSize: 20, fontWeight: 800,
                        color: wkStillNeeded === 0 ? "#166534" : "#991b1b" }}>
                        {wkStillNeeded === 0 ? `+${Math.abs(wkHrsDelta).toFixed(0)} surplus` : `${wkStillNeeded.toFixed(0)} hrs`}
                      </div>
                      <div style={{ fontSize: 11, color: "#bbb", marginTop: 2 }}>
                        Need {wkHrsNeeded.toFixed(0)} hrs · have {wkBacklogHrs} backlogged
                      </div>
                    </div>
                  )}


                </>
              ) : (
                <>
                  {/* Known billable input */}
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between",
                    marginBottom: 14, paddingBottom: 14, borderBottom: `1px solid #f3f4f6` }}>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: "#222" }}>Known Billable Hours</div>
                      <div style={{ fontSize: 11, color: "#aaa", marginTop: 2 }}>actual billable hrs this week</div>
                    </div>
                    <NumInput
                      value={wkKnownBillable === "" ? 0 : wkKnownBillable}
                      onChange={v => setWkKnownBillable(v)}
                      suffix="hrs"
                      style={{ borderColor: "#15803d44", color: "#15803d" }}
                    />
                  </div>

                  {/* How many billable still needed */}
                  <div style={{ background: wkHrsDelta >= 0 ? "#f0fdf4" : "#fef2f2",
                    border: `1px solid ${wkHrsDelta >= 0 ? "#bbf7d0" : "#fecaca"}`,
                    borderRadius: 6, padding: "12px 14px" }}>
                    <div style={{ fontSize: 11, fontWeight: 700,
                      color: wkHrsDelta >= 0 ? "#15803d" : "#991b1b", marginBottom: 4 }}>
                      {wkHrsDelta >= 0 ? "Surplus above target" : "Still needed to hit 83%"}
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 800,
                      color: wkHrsDelta >= 0 ? "#166534" : "#991b1b" }}>
                      {wkHrsDelta >= 0 ? "+" : ""}{wkHrsDelta.toFixed(1)} hrs
                    </div>
                    <div style={{ fontSize: 11, color: "#aaa", marginTop: 4 }}>
                      Need {wkHrsNeeded.toFixed(1)} hrs to reach {(TARGET*100).toFixed(0)}% of {wkCapacity} capacity
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* ── Right: Results ── */}
            <div style={{ background: "#fff", borderRadius: 8, border: `1px solid ${BORDER}`,
              boxShadow: "0 2px 8px rgba(0,0,0,0.05)", padding: "20px 24px",
              display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#555", letterSpacing: "0.08em",
                textTransform: "uppercase" }}>Weekly Results</div>

              {/* Big util % */}
              <div style={{ background: utilBg(wkUtil), border: `1px solid ${utilBdr(wkUtil)}`,
                borderRadius: 8, padding: "16px 20px", textAlign: "center" }}>
                <div style={{ fontSize: 11, color: utilColor(wkUtil), fontWeight: 700,
                  letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 6 }}>
                  Weekly Utilization
                </div>
                <div style={{ fontSize: 52, fontWeight: 800, color: utilColor(wkUtil), lineHeight: 1 }}>
                  {(wkUtil * 100).toFixed(1)}%
                </div>
                <div style={{ marginTop: 12 }}>
                  <GaugeBar pct={wkUtil} />
                </div>
                <div style={{ fontSize: 11, color: "#999", marginTop: 8 }}>
                  {wkBillable} billable ÷ {wkCapacity} capacity
                </div>
              </div>

              {/* 3 stat cards */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                <div style={{ background: "#f9fafb", borderRadius: 6, padding: "10px 12px" }}>
                  <div style={{ fontSize: 9, color: "#888", fontWeight: 700, letterSpacing: "0.1em",
                    textTransform: "uppercase", marginBottom: 4 }}>Target Hrs</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: "#374151" }}>
                    {wkHrsNeeded.toFixed(1)}
                  </div>
                  <div style={{ fontSize: 10, color: "#bbb" }}>hrs @ 83%</div>
                </div>
                <div style={{ background: "#f9fafb", borderRadius: 6, padding: "10px 12px" }}>
                  <div style={{ fontSize: 9, color: "#888", fontWeight: 700, letterSpacing: "0.1em",
                    textTransform: "uppercase", marginBottom: 4 }}>vs Target</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: wkGap >= 0 ? "#166534" : "#991b1b" }}>
                    {wkGap >= 0 ? "+" : ""}{(wkGap * 100).toFixed(1)}%
                  </div>
                  <div style={{ fontSize: 10, color: "#bbb" }}>{wkGap >= 0 ? "above ✓" : "below"}</div>
                </div>
                <div style={{ background: "#f9fafb", borderRadius: 6, padding: "10px 12px" }}>
                  <div style={{ fontSize: 9, color: "#888", fontWeight: 700, letterSpacing: "0.1em",
                    textTransform: "uppercase", marginBottom: 4 }}>Δ Hours</div>
                  <div style={{ fontSize: 17, fontWeight: 800, color: wkHrsDelta >= 0 ? "#166534" : "#991b1b" }}>
                    {wkHrsDelta >= 0 ? "+" : ""}{wkHrsDelta.toFixed(1)}
                  </div>
                  <div style={{ fontSize: 10, color: "#bbb" }}>hrs {wkHrsDelta >= 0 ? "surplus" : "needed"}</div>
                </div>
              </div>

              {/* Advice banner */}
              <div style={{ background: wkGap >= 0 ? "#f0fdf4" : "#fef2f2",
                border: `1px solid ${wkGap >= 0 ? "#bbf7d0" : "#fecaca"}`,
                borderRadius: 6, padding: "10px 14px", fontSize: 12,
                color: wkGap >= 0 ? "#15803d" : "#991b1b" }}>
                {wkGap >= 0
                  ? `✓ On track — ${Math.abs(wkHrsDelta).toFixed(1)} hrs above the ${(TARGET*100).toFixed(0)}% target.`
                  : wkMode === "calc"
                    ? `Need ${Math.abs(wkHrsDelta).toFixed(1)} more billable hrs. You can approve up to ${wkMaxPto.toFixed(1)} hrs of PTO and still hit ${(TARGET*100).toFixed(0)}%.`
                    : `You need ${Math.abs(wkHrsDelta).toFixed(1)} more billable hrs to reach the ${(TARGET*100).toFixed(0)}% target this week.`
                }
              </div>
            </div>
          </div>
        </div>

        {/* ── Underbilling Summary Table ── */}
        <div style={{ marginTop: 40 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 14 }}>
            <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.18em", color: RED,
              textTransform: "uppercase" }}>Underbilling Summary</div>
            <div style={{ fontSize: 11, color: "#aaa" }}>Track actuals week by week · Target {(TARGET*100).toFixed(0)}%</div>
          </div>

          <div style={{ background: "#fff", borderRadius: 8, boxShadow: "0 2px 8px rgba(0,0,0,0.07)",
            overflow: "hidden", border: `1px solid ${BORDER}` }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: RED }}>
                  {["Week", "Capacity", "Billable Hours", "Billable Gap", "Billable Utilization", "PTO Hours", "Bench Hours", "Max Approvable PTO", ""].map((h, i) => (
                    <th key={i} style={{ padding: "9px 12px", textAlign: i === 0 ? "left" : "center",
                      fontWeight: 700, fontSize: 11, color: "#fff", letterSpacing: "0.04em",
                      textTransform: "uppercase", border: `1px solid ${RED_DARK}`,
                      borderLeft: i === 0 ? `1px solid ${RED_DARK}` : undefined }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ubWeeks.map((wk, i) => {
                  const effectiveBillable = Math.max(0, wk.billableHours - wk.ptoHours - wk.benchHours);
                  const billableGap  = effectiveBillable - TARGET * wk.capacity;
                  const utilPctWk    = wk.capacity > 0 ? effectiveBillable / wk.capacity : 0;
                  const maxPto       = Math.min(1200, Math.max(0, wk.capacity - wk.benchHours - TARGET * wk.capacity));
                  const bg           = i % 2 === 0 ? "#fff" : "#fafafa";
                  const updateWk     = (field, val) =>
                    setUbWeeks(prev => prev.map(w => w.id === wk.id ? { ...w, [field]: val } : w));

                  return (
                    <tr key={wk.id} style={{ background: bg }}
                      onMouseEnter={e => e.currentTarget.style.background = "#f0f7ff"}
                      onMouseLeave={e => e.currentTarget.style.background = bg}>
                      {/* Week label */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        borderLeft: `1px solid ${BORDER}`, verticalAlign: "middle", minWidth: 180 }}>
                        <Cell value={wk.label} onChange={v => updateWk("label", v)}
                          placeholder="e.g. 03/08 - 03/14/2026" style={{ color: "#333", fontSize: 12 }} />
                      </td>
                      {/* Capacity */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        verticalAlign: "middle", textAlign: "center" }}>
                        <Cell value={wk.capacity || ""} onChange={v => updateWk("capacity", parseFloat(v) || 0)}
                          placeholder="0" align="center" style={{ color: "#333" }} />
                      </td>
                      {/* Billable Hours */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        verticalAlign: "middle", textAlign: "center" }}>
                        <Cell value={wk.billableHours || ""} onChange={v => updateWk("billableHours", parseFloat(v) || 0)}
                          placeholder="0" align="center" style={{ color: "#333" }} />
                      </td>
                      {/* Billable Gap */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        padding: "6px 12px", textAlign: "center", fontWeight: 700,
                        color: billableGap >= 0 ? "#15803d" : "#dc2626", fontSize: 13 }}
                        title={`Effective Billable: ${effectiveBillable.toFixed(0)} hrs (${wk.billableHours} − ${wk.ptoHours} PTO − ${wk.benchHours} Bench)`}>
                        {wk.capacity > 0 ? (billableGap >= 0 ? "+" : "") + billableGap.toFixed(0) : "—"}
                      </td>
                      {/* Billable Utilization */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        padding: "6px 12px", textAlign: "center" }}>
                        {wk.capacity > 0 ? (
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                            <span style={{ fontWeight: 800, fontSize: 13,
                              color: utilPctWk >= TARGET ? "#166534" : utilPctWk >= TARGET - 0.05 ? "#92400e" : "#991b1b" }}>
                              {(utilPctWk * 100).toFixed(1)}%
                            </span>
                            <div style={{ width: 80, height: 6, background: "#e5e7eb", borderRadius: 99, position: "relative" }}>
                              <div style={{ width: `${Math.min(utilPctWk / 1.1 * 100, 100)}%`, height: "100%",
                                background: utilPctWk >= TARGET ? "#16a34a" : "#dc2626", borderRadius: 99 }} />
                              <div style={{ position: "absolute", top: -2, left: `${(TARGET / 1.1) * 100}%`,
                                width: 2, height: 10, background: RED_DARK, borderRadius: 1 }} />
                            </div>
                          </div>
                        ) : "—"}
                      </td>
                      {/* PTO Hours */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        verticalAlign: "middle", textAlign: "center" }}>
                        <Cell value={wk.ptoHours || ""} onChange={v => updateWk("ptoHours", parseFloat(v) || 0)}
                          placeholder="0" align="center" style={{ color: "#7c3aed" }} />
                      </td>
                      {/* Bench Hours */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        verticalAlign: "middle", textAlign: "center" }}>
                        <Cell value={wk.benchHours || ""} onChange={v => updateWk("benchHours", parseFloat(v) || 0)}
                          placeholder="0" align="center" style={{ color: "#b45309" }} />
                      </td>
                      {/* Max Approvable PTO */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        padding: "6px 12px", textAlign: "center" }}>
                        {wk.capacity > 0 ? (
                          <div>
                            <span style={{ fontWeight: 700, fontSize: 13, color: "#b45309" }}>
                              {maxPto.toFixed(0)} hrs
                            </span>
                            {maxPto >= 1200 && (
                              <div style={{ fontSize: 10, color: "#aaa", marginTop: 2 }}>cap: 1,200</div>
                            )}
                          </div>
                        ) : "—"}
                      </td>
                      {/* Delete */}
                      <td style={{ borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        padding: "6px 8px", textAlign: "center" }}>
                        <span onClick={() => setUbWeeks(p => p.filter(w => w.id !== wk.id))}
                          style={{ cursor: "pointer", color: "#e5e7eb", fontSize: 16, userSelect: "none" }}
                          onMouseEnter={e => e.target.style.color = "#dc2626"}
                          onMouseLeave={e => e.target.style.color = "#e5e7eb"}>×</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              {/* Totals footer */}
              {ubWeeks.length > 0 && (() => {
                const totCap  = ubWeeks.reduce((s, w) => s + w.capacity, 0);
                const totBill = ubWeeks.reduce((s, w) => s + w.billableHours, 0);
                const totPto  = ubWeeks.reduce((s, w) => s + w.ptoHours, 0);
                const totBench= ubWeeks.reduce((s, w) => s + w.benchHours, 0);
                const totEffective = ubWeeks.reduce((s, w) => s + Math.max(0, w.billableHours - w.ptoHours - w.benchHours), 0);
                const totGap  = totEffective - TARGET * totCap;
                const totUtil = totCap > 0 ? totEffective / totCap : 0;
                return (
                  <tfoot>
                    <tr style={{ background: GRAY_BG, borderTop: `2px solid ${BORDER}` }}>
                      <td style={{ padding: "10px 12px", fontWeight: 700, fontSize: 13, color: "#333",
                        borderBottom: `1px solid ${BORDER}`, borderLeft: `1px solid ${BORDER}`,
                        borderRight: `1px solid ${BORDER}` }}>Total</td>
                      <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: 700,
                        borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}` }}>
                        {totCap.toLocaleString()}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: 700,
                        borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}` }}>
                        {totBill.toLocaleString()}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: 800,
                        borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        color: totGap >= 0 ? "#15803d" : "#dc2626" }}>
                        {totCap > 0 ? (totGap >= 0 ? "+" : "") + totGap.toFixed(0) : "—"}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: 800,
                        borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}`,
                        color: totUtil >= TARGET ? "#166534" : "#991b1b", fontSize: 15 }}>
                        {totCap > 0 ? (totUtil * 100).toFixed(1) + "%" : "—"}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: 700,
                        borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}` }}>
                        {totPto.toLocaleString()}
                      </td>
                      <td style={{ padding: "10px 12px", textAlign: "center", fontWeight: 700,
                        borderBottom: `1px solid ${BORDER}`, borderRight: `1px solid ${BORDER}` }}>
                        {totBench.toLocaleString()}
                      </td>
                      <td colSpan={2} style={{ borderBottom: `1px solid ${BORDER}`,
                        borderRight: `1px solid ${BORDER}` }} />
                    </tr>
                  </tfoot>
                );
              })()}
            </table>
          </div>

          {/* Add week/month picker */}
          <div style={{ marginTop: 12 }}>
            {!showDatePicker ? (
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <button onClick={() => { setShowDatePicker(true); setAddMode("week"); }}
                  style={{ padding: "7px 16px", background: "#fff", border: `1px solid ${BORDER}`,
                    borderRadius: 6, fontSize: 12, cursor: "pointer", color: "#444",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}
                  onMouseEnter={e => e.currentTarget.style.background = "#f5f5f5"}
                  onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
                  + Add Week
                </button>
                <button onClick={() => { setShowDatePicker(true); setAddMode("month"); }}
                  style={{ padding: "7px 16px", background: "#fff", border: `1px solid ${BORDER}`,
                    borderRadius: 6, fontSize: 12, cursor: "pointer", color: "#444",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.05)" }}
                  onMouseEnter={e => e.currentTarget.style.background = "#f5f5f5"}
                  onMouseLeave={e => e.currentTarget.style.background = "#fff"}>
                  + Add Full Month
                </button>
                <span style={{ fontSize: 11, color: "#bbb", fontStyle: "italic" }}>
                  Click any cell to edit · Data auto-saves to your browser
                </span>
              </div>
            ) : (
              <div style={{ background: "#fff", border: `1px solid ${BORDER}`, borderRadius: 8,
                padding: "14px 16px", boxShadow: "0 2px 8px rgba(0,0,0,0.08)", display: "inline-flex",
                flexDirection: "column", gap: 12, minWidth: 320 }}>

                {/* Mode tabs */}
                <div style={{ display: "flex", background: "#f3f4f6", borderRadius: 6, padding: 3, gap: 2 }}>
                  {[["week","Add a Week"],["month","Add Full Month"]].map(([m, label]) => (
                    <button key={m} onClick={() => setAddMode(m)}
                      style={{ flex: 1, padding: "5px 10px", fontSize: 11, fontWeight: 600,
                        border: "none", cursor: "pointer", borderRadius: 4, fontFamily: "inherit",
                        background: addMode === m ? "#fff" : "transparent",
                        color: addMode === m ? RED : "#888",
                        boxShadow: addMode === m ? "0 1px 3px rgba(0,0,0,0.1)" : "none" }}>
                      {label}
                    </button>
                  ))}
                </div>

                {addMode === "week" ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 12, color: "#555", fontWeight: 600, whiteSpace: "nowrap" }}>Week start:</span>
                    <input type="date" value={pickedDate} onChange={e => setPickedDate(e.target.value)}
                      style={{ border: `1px solid ${BORDER}`, borderRadius: 4, padding: "5px 8px",
                        fontSize: 13, fontFamily: "inherit", outline: "none", color: "#333", flex: 1 }} />
                    <button disabled={!pickedDate}
                      onClick={() => {
                        if (!pickedDate) return;
                        const start = new Date(pickedDate + "T00:00:00");
                        const end   = new Date(start); end.setDate(end.getDate() + 6);
                        const fmt = d => `${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}/${d.getFullYear()}`;
                        setUbWeeks(p => [...p, { id: ubNextId, label: `${fmt(start)} - ${fmt(end)}`,
                          capacity: 0, billableHours: 0, ptoHours: 0, benchHours: 0, weekStart: pickedDate }]);
                        setUbNextId(n => n + 1);
                        setPickedDate(""); setShowDatePicker(false);
                      }}
                      style={{ padding: "5px 14px", background: pickedDate ? RED : "#e5e7eb",
                        color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 600,
                        cursor: pickedDate ? "pointer" : "default", fontFamily: "inherit", whiteSpace: "nowrap" }}>
                      Add Week
                    </button>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <span style={{ fontSize: 12, color: "#555", fontWeight: 600, whiteSpace: "nowrap" }}>Pick month:</span>
                      <select
                        value={pickedMonth.split("-")[1] || ""}
                        onChange={e => {
                          const yr = pickedMonth.split("-")[0] || String(new Date().getFullYear());
                          setPickedMonth(e.target.value ? `${yr}-${e.target.value}` : "");
                        }}
                        style={{ border: `1px solid ${BORDER}`, borderRadius: 4, padding: "5px 8px",
                          fontSize: 13, fontFamily: "inherit", outline: "none", color: "#333", flex: 1 }}>
                        <option value="">— Month —</option>
                        {["01","02","03","04","05","06","07","08","09","10","11","12"].map((m, i) => (
                          <option key={m} value={m}>
                            {["January","February","March","April","May","June","July","August","September","October","November","December"][i]}
                          </option>
                        ))}
                      </select>
                      <select
                        value={pickedMonth.split("-")[0] || ""}
                        onChange={e => {
                          const mo = pickedMonth.split("-")[1] || "";
                          setPickedMonth(e.target.value && mo ? `${e.target.value}-${mo}` : pickedMonth.replace(/^\d{4}/, e.target.value));
                        }}
                        style={{ border: `1px solid ${BORDER}`, borderRadius: 4, padding: "5px 8px",
                          fontSize: 13, fontFamily: "inherit", outline: "none", color: "#333", width: 80 }}>
                        {[2024,2025,2026,2027,2028].map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>

                    {pickedMonth && pickedMonth.includes("-") && pickedMonth.split("-")[1] && (() => {
                      const [yr, mo] = pickedMonth.split("-").map(Number);
                      if (!yr || !mo) return null;
                      const weeks = [];
                      const fmt = d => `${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}/${d.getFullYear()}`;
                      let cur = new Date(yr, mo - 1, 1);
                      while (cur.getMonth() === mo - 1) {
                        const start = new Date(cur);
                        const end   = new Date(cur); end.setDate(end.getDate() + 6);
                        weeks.push({ start: fmt(start), end: fmt(end), iso: start.toISOString().slice(0,10) });
                        cur.setDate(cur.getDate() + 7);
                      }
                      return (
                        <div style={{ background: "#f9fafb", borderRadius: 6, padding: "8px 10px" }}>
                          <div style={{ fontSize: 11, color: "#888", marginBottom: 6, fontWeight: 600 }}>
                            Will add {weeks.length} weeks:
                          </div>
                          {weeks.map((w, i) => (
                            <div key={i} style={{ fontSize: 12, color: "#555", padding: "3px 0",
                              borderBottom: i < weeks.length - 1 ? "1px solid #f0f0f0" : "none" }}>
                              📅 {w.start} – {w.end}
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    <button
                      disabled={!pickedMonth || !pickedMonth.includes("-") || !pickedMonth.split("-")[1]}
                      onClick={() => {
                        const [yr, mo] = pickedMonth.split("-").map(Number);
                        if (!yr || !mo) return;
                        const fmt = d => `${String(d.getMonth()+1).padStart(2,"0")}/${String(d.getDate()).padStart(2,"0")}/${d.getFullYear()}`;
                        let cur = new Date(yr, mo - 1, 1);
                        let nextId = ubNextId;
                        const newWeeks = [];
                        while (cur.getMonth() === mo - 1) {
                          const start = new Date(cur);
                          const end   = new Date(cur); end.setDate(end.getDate() + 6);
                          newWeeks.push({
                            id: nextId++,
                            label: `${fmt(start)} - ${fmt(end)}`,
                            capacity: 0, billableHours: 0, ptoHours: 0, benchHours: 0,
                            weekStart: start.toISOString().slice(0,10)
                          });
                          cur.setDate(cur.getDate() + 7);
                        }
                        setUbWeeks(p => [...p, ...newWeeks]);
                        setUbNextId(nextId);
                        setPickedMonth(""); setShowDatePicker(false);
                      }}
                      style={{
                        padding: "8px 14px",
                        background: (pickedMonth && pickedMonth.includes("-") && pickedMonth.split("-")[1]) ? RED : "#e5e7eb",
                        color: "#fff", border: "none", borderRadius: 4, fontSize: 12, fontWeight: 600,
                        cursor: (pickedMonth && pickedMonth.split("-")[1]) ? "pointer" : "default",
                        fontFamily: "inherit"
                      }}>
                      Add All Weeks of Month
                    </button>
                  </div>
                )}

                <button onClick={() => { setShowDatePicker(false); setPickedDate(""); setPickedMonth(""); }}
                  style={{ alignSelf: "flex-start", padding: "4px 10px", background: "transparent",
                    border: `1px solid ${BORDER}`, borderRadius: 4, fontSize: 11, cursor: "pointer",
                    color: "#888", fontFamily: "inherit" }}>
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* ── Monthly Summary ── */}
          {ubWeeks.some(w => w.weekStart || w.label) && (() => {
            // Group weeks by month using weekStart if set, else parse label
            const getMonth = (wk) => {
              if (wk.weekStart) {
                const d = new Date(wk.weekStart + "T00:00:00");
                return `${d.toLocaleString("default", { month: "long" })} ${d.getFullYear()}`;
              }
              // Try to parse from label like "02/22/2026 - 02/28/2026"
              const match = wk.label.match(/(\d{2})\/(\d{2})\/(\d{4})/);
              if (match) {
                const d = new Date(`${match[3]}-${match[1]}-${match[2]}T00:00:00`);
                return `${d.toLocaleString("default", { month: "long" })} ${d.getFullYear()}`;
              }
              return "Other";
            };

            const monthMap = {};
            ubWeeks.forEach(wk => {
              const m = getMonth(wk);
              if (!monthMap[m]) monthMap[m] = { cap: 0, bill: 0, pto: 0, bench: 0, weeks: 0 };
              monthMap[m].cap   += wk.capacity;
              monthMap[m].bill  += wk.billableHours;
              monthMap[m].pto   += wk.ptoHours;
              monthMap[m].bench += wk.benchHours;
              monthMap[m].weeks += 1;
            });

            const months = Object.entries(monthMap);
            if (months.length === 0) return null;

            return (
              <div style={{ marginTop: 28 }}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 10, marginBottom: 12 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.18em", color: RED,
                    textTransform: "uppercase" }}>Monthly Summary</div>
                  <div style={{ fontSize: 11, color: "#aaa" }}>Aggregated from weekly data</div>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }}>
                  {months.map(([month, data]) => {
                    const util = data.cap > 0 ? data.bill / data.cap : 0;
                    const gap  = data.bill - TARGET * data.cap;
                    return (
                      <div key={month} style={{ background: "#fff", border: `1px solid ${BORDER}`,
                        borderRadius: 8, padding: "16px 18px",
                        boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
                        borderTop: `3px solid ${util >= TARGET ? "#16a34a" : RED}` }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: "#111", marginBottom: 10 }}>{month}</div>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                          <span style={{ fontSize: 11, color: "#888" }}>Utilization</span>
                          <span style={{ fontSize: 15, fontWeight: 800,
                            color: util >= TARGET ? "#166534" : "#991b1b" }}>
                            {data.cap > 0 ? (util * 100).toFixed(1) + "%" : "—"}
                          </span>
                        </div>
                        <div style={{ marginBottom: 10 }}>
                          <div style={{ height: 6, background: "#e5e7eb", borderRadius: 99, position: "relative" }}>
                            <div style={{ width: `${Math.min(util / 1.1 * 100, 100)}%`, height: "100%",
                              background: util >= TARGET ? "#16a34a" : RED, borderRadius: 99 }} />
                            <div style={{ position: "absolute", top: -2, left: `${(TARGET / 1.1) * 100}%`,
                              width: 2, height: 10, background: RED_DARK, borderRadius: 1 }} />
                          </div>
                        </div>
                        {[
                          ["Capacity",       data.cap.toLocaleString(),   "#374151"],
                          ["Billable Hrs",   data.bill.toLocaleString(),  data.bill > 0 ? "#15803d" : "#999"],
                          ["Billable Gap",   (gap >= 0 ? "+" : "") + gap.toFixed(0), gap >= 0 ? "#15803d" : "#dc2626"],
                          ["PTO Hrs",        data.pto.toLocaleString(),   "#7c3aed"],
                          ["Bench Hrs",      data.bench.toLocaleString(), "#b45309"],
                          ["Weeks tracked",  data.weeks,                  "#555"],
                        ].map(([label, val, color]) => (
                          <div key={label} style={{ display: "flex", justifyContent: "space-between",
                            fontSize: 12, marginBottom: 4 }}>
                            <span style={{ color: "#aaa" }}>{label}</span>
                            <span style={{ fontWeight: 600, color }}>{val}</span>
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
        </div>

        <div style={{ marginTop: 16, fontSize: 11, color: "#ccc" }}>
          <b style={{ color: "#999" }}>F</b> = Avg × Count − G − H &nbsp;·&nbsp;
          <b style={{ color: "#999" }}>G</b> = Count × (PtoWeeks÷52) &nbsp;·&nbsp;
          <b style={{ color: "#999" }}>H</b> = Count × 5% for Team Members &amp; Delivery Leads, else editable &nbsp;·&nbsp;
          Team Members count = {TOTAL_HC} − all other rows
        </div>
      </div>
    </div>
  );
}
