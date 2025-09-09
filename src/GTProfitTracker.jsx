import React, { useEffect, useMemo, useState } from "react";

// GT Profit Tracker — single-file React component (PURE JS/JSX)
// TailwindCSS v4 compatible. No external libs.
// Theme revamp: GT-style background, iconified controls, CenturyGothic/Verdana/Arial stack.
// Author: ChatGPT × Aditya Faiz (Afazz GD)

/**************** Utils ****************/
const makeId = () =>
  typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);

const toNumber = (v) => {
  const n = parseFloat(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const WL_TO_DL = 100; // 1 DL = 100 WL
const wlToDl = (wl) => wl / WL_TO_DL;
const FONT_STACK = '"Century Gothic", Verdana, Arial, sans-serif';

// Share-code helpers (no backend): pack to Base64 string / URL hash
const packData = (obj) => {
  try {
    const json = JSON.stringify(obj);
    // handle unicode safely
    return btoa(unescape(encodeURIComponent(json)));
  } catch (e) {
    console.error("pack fail", e);
    return "";
  }
};
const unpackData = (code) => {
  try {
    const json = decodeURIComponent(escape(atob(code.trim())));
    return JSON.parse(json);
  } catch (e) {
    console.error("unpack fail", e);
    return null;
  }
};


/***************** Types ****************/
// type Row = { id, name, qty, costPerUnitWL, extraCostWL, sellPerUnitWL, notes }
const EMPTY_ROW = () => ({
  id: makeId(),
  name: "",
  qty: 1,
  costPerUnitWL: 0,
  extraCostWL: 0,
  sellPerUnitWL: 0,
  notes: "",
});

const DEFAULT_DATA = {
  mode: "Trading", // "Trading" | "Farming"
  tradingType: "World", // World | Item | Jude Water (custom)
  labelCustom: "Jude Water",
  rows: [EMPTY_ROW()],
};

/*************** Storage ****************/
const LS_KEY = "gt-profit-tracker-v2"; // bump key to avoid clash with old layout

function useLocalStorageState(key, initial) {
  const [state, setState] = useState(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : initial;
    } catch (e) {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {}
  }, [key, state]);
  return [state, setState];
}

/***************** Assets & Icons *****************/
// Put these files in /public/icons/
// trading.png, farm.png, world.png, item.png, jude.png, wl.png, dl.png
function Icon({ name, className = "w-5 h-5", alt, title }) {
  const srcMap = {
    trading: "/icons/trading.png",
    farm: "/icons/farm.png",
    world: "/icons/world.png",
    item: "/icons/item.png",
    jude: "/icons/jude.png",
    WL: "/icons/wl.png",
    DL: "/icons/dl.png",
  };
  if (!srcMap[name]) return null;
  return (
    <img
      src={srcMap[name]}
      alt={alt || name}
      title={title || alt || name}
      className={className + " inline-block select-none"}
      draggable={false}
      onError={(e) => (e.currentTarget.style.display = "none")}
    />
  );
}

/**************** Calculations *************/
function computeRow(row) {
  const qty = toNumber(row.qty);
  const costUnit = toNumber(row.costPerUnitWL);
  const extra = toNumber(row.extraCostWL);
  const sellUnit = toNumber(row.sellPerUnitWL);

  const totalCost = qty * costUnit + extra; // WL
  const totalSell = qty * sellUnit; // WL
  const profit = totalSell - totalCost; // WL
  const roi = totalCost > 0 ? (profit / totalCost) * 100 : 0;

  return { totalCost, totalSell, profit, roi };
}
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

/**************** Themed Bits *************/
function GTBackground() {
  // Subtle GT-like grid + gradient
  const style = {
    backgroundImage:
      "radial-gradient(ellipse at top left, rgba(56,189,248,.20), transparent 55%)," +
      "radial-gradient(ellipse at bottom right, rgba(74,222,128,.18), transparent 55%)," +
      "repeating-linear-gradient(45deg, rgba(0,0,0,.04) 0 6px, rgba(0,0,0,0) 6px 24px)",
  };
  return <div aria-hidden className="fixed inset-0 -z-10" style={style} />;
}

function Section({ title, children, right }) {
  return (
    <div className="mb-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-sm font-semibold tracking-wide text-gray-700 uppercase">
          {title}
        </h3>
        {right}
      </div>
      <div className="bg-white/80 backdrop-blur rounded-2xl shadow p-3 border border-gray-200">
        {children}
      </div>
    </div>
  );
}

function NumberInput({ value, onChange, min = 0, step = 1, placeholder }) {
  return (
    <input
      type="number"
      inputMode="decimal"
      className="w-full rounded-xl border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      value={value}
      min={min}
      step={step}
      placeholder={placeholder}
      onChange={(e) => onChange(toNumber(e.target.value))}
    />
  );
}

function TextInput({ value, onChange, placeholder }) {
  return (
    <input
      type="text"
      className="w-full rounded-xl border border-gray-300 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500"
      value={value}
      placeholder={placeholder}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function Pill({ active, onClick, children, icon }) {
  return (
    <button
      onClick={onClick}
      className={
        "px-3 py-1.5 rounded-full text-sm font-medium transition border flex items-center gap-2 " +
        (active
          ? "bg-indigo-600 text-white border-indigo-600 shadow"
          : "bg-white hover:bg-gray-50 text-gray-700 border-gray-300")
      }
    >
      {icon}
      {children}
    </button>
  );
}

/**************** Main Component ***********/
export default function GTProfitTracker() {
  const [data, setData] = useLocalStorageState(LS_KEY, DEFAULT_DATA);

  const { totals, rowsComputed } = useMemo(() => {
    const computed = data.rows.map((r) => ({ ...r, ...computeRow(r) }));
    const totalCost = sum(computed.map((r) => r.totalCost));
    const totalSell = sum(computed.map((r) => r.totalSell));
    const profit = totalSell - totalCost;
    const roi = totalCost > 0 ? (profit / totalCost) * 100 : 0;
    return {
      rowsComputed: computed,
      totals: { totalCost, totalSell, profit, roi },
    };
  }, [data.rows]);

  function updateRow(id, patch) {
    setData((d) => ({
      ...d,
      rows: d.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  }
  const addRow = () =>
    setData((d) => ({ ...d, rows: [...d.rows, EMPTY_ROW()] }));
  const dupRow = (id) =>
    setData((d) => ({
      ...d,
      rows: d.rows.flatMap((r) =>
        r.id === id ? [r, { ...r, id: makeId() }] : [r]
      ),
    }));
  const removeRow = (id) =>
    setData((d) => ({ ...d, rows: d.rows.filter((r) => r.id !== id) }));
  function resetAll() {
    if (!confirm("Reset semua data?")) return;
    setData(DEFAULT_DATA);
  }
  // Share code UI state
  const [shareOpen, setShareOpen] = useState(false);
  const [loadOpen, setLoadOpen] = useState(false);
  const [shareCode, setShareCode] = useState("");
  const [loadCode, setLoadCode] = useState("");

  // Generate share code & optional URL hash
  function generateShare() {
    const code = packData(data);
    setShareCode(code);
    const url = new URL(window.location.href);
    url.hash = `#d=${code}`;
    navigator.clipboard?.writeText(url.toString()).catch(() => {});
  }

  function applyLoadCode() {
    const next = unpackData(loadCode);
    if (next && next.rows) {
      setData(next);
      setLoadOpen(false);
    } else {
      alert("Kode tidak valid.");
    }
  }

  // Auto-read from URL when present (#d=...)
  useEffect(() => {
    const hash = window.location.hash;
    if (hash.startsWith("#d=")) {
      const code = hash.slice(3);
      const next = unpackData(code);
      if (next && next.rows) setData(next);
    }
  }, []);

  function exportJson() {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `gt-profit-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
  function importJson(evt) {
    const file = evt.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const next = JSON.parse(String(reader.result));
        if (next && next.rows) setData(next);
        else alert("File tidak valid.");
      } catch (e) {
        alert("Gagal membaca file.");
      }
    };
    reader.readAsText(file);
  }

  const tradingOptions = [
    { key: "World", icon: <Icon name="world" alt="World" /> },
    { key: "Item", icon: <Icon name="item" alt="Item" /> },
    {
      key: data.labelCustom,
      icon: <Icon name="jude" alt={data.labelCustom} />,
    },
  ];

  return (
    <div className="min-h-screen" style={{ fontFamily: FONT_STACK }}>
      <GTBackground />

      <header className="max-w-5xl mx-auto p-4 sm:p-6">
        <div className="flex items-center gap-3 mb-1">
          <Icon name="trading" className="w-7 h-7" alt="GT" />
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            GT Profit Tracker
          </h1>
        </div>
        <p className="text-gray-700">
          Hitung modal, hasil, dan selisih (WL/DL) untuk Trading & Farming.
        </p>
      </header>

      <main className="max-w-5xl mx-auto p-4 sm:p-6">
        {/* Mode Switch */}
        <Section
          title="Mode"
          right={
            <div className="flex gap-2">
              <Pill
                active={data.mode === "Trading"}
                onClick={() => setData((d) => ({ ...d, mode: "Trading" }))}
                icon={<Icon name="trading" alt="Trading" />}
              >
                Trading
              </Pill>
              <Pill
                active={data.mode === "Farming"}
                onClick={() => setData((d) => ({ ...d, mode: "Farming" }))}
                icon={<Icon name="farm" alt="Farming" />}
              >
                Farming
              </Pill>
            </div>
          }
        >
          {data.mode === "Trading" ? (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="block text-sm mb-1 font-medium">
                  Kategori Trading
                </label>
                <div className="flex flex-wrap gap-2">
                  {tradingOptions.map((opt) => (
                    <Pill
                      key={opt.key}
                      active={data.tradingType === opt.key}
                      onClick={() =>
                        setData((d) => ({ ...d, tradingType: opt.key }))
                      }
                      icon={opt.icon}
                    >
                      {opt.key}
                    </Pill>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm mb-1 font-medium">
                  Nama Kategori Kustom
                </label>
                <TextInput
                  value={data.labelCustom}
                  onChange={(v) =>
                    setData((d) => ({
                      ...d,
                      labelCustom: v || "Jude Water",
                      tradingType:
                        d.tradingType === d.labelCustom
                          ? v || "Jude Water"
                          : d.tradingType,
                    }))
                  }
                  placeholder="mis. Jude Water"
                />
              </div>
            </div>
          ) : (
            <div className="text-sm text-gray-700 flex items-center gap-2">
              <Icon name="farm" alt="Farm" />
              <p>
                Farming mode cocok untuk hitung biaya (fuel pack, alat, dll) vs
                hasil panen.
              </p>
            </div>
          )}
        </Section>

        {/* Rows */}
        <Section
          title={
            data.mode === "Trading"
              ? `Detail ${data.tradingType}`
              : "Detail Farming"
          }
          right={
            <div className="flex items-center gap-2">
              <button
                onClick={addRow}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-sm font-medium shadow hover:bg-emerald-700"
              >
                + Tambah Baris
              </button>
              <button
                onClick={resetAll}
                className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-800 text-sm font-medium border hover:bg-gray-50"
              >
                Reset
              </button>
            </div>
          }
        >
          <div className="overflow-x-auto">
            <table className="min-w-[720px] w-full text-sm">
              <thead>
                <tr className="text-left text-gray-600">
                  <th className="py-2 pr-2">Nama</th>
                  <th className="py-2 px-2 w-20">Qty</th>
                  <th className="py-2 px-2">Modal/Unit (WL)</th>
                  <th className="py-2 px-2">Biaya Lain (WL)</th>
                  <th className="py-2 px-2">Jual/Unit (WL)</th>
                  <th className="py-2 px-2">Total Modal (WL)</th>
                  <th className="py-2 px-2">Total Jual (WL)</th>
                  <th className="py-2 px-2">Selisih (WL)</th>
                  <th className="py-2 pl-2">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {rowsComputed.map((r) => (
                  <tr key={r.id} className="border-t">
                    <td className="py-2 pr-2">
                      <TextInput
                        value={r.name}
                        onChange={(v) => updateRow(r.id, { name: v })}
                        placeholder={
                          data.mode === "Trading"
                            ? `${data.tradingType}…`
                            : "Item / Block…"
                        }
                      />
                      {r.notes ? (
                        <div className="text-xs text-gray-500 mt-1">
                          {r.notes}
                        </div>
                      ) : null}
                    </td>
                    <td className="py-2 px-2 w-20">
                      <NumberInput
                        value={r.qty}
                        onChange={(v) => updateRow(r.id, { qty: v })}
                        min={0}
                        step={1}
                      />
                    </td>
                    <td className="py-2 px-2">
                      <NumberInput
                        value={r.costPerUnitWL}
                        onChange={(v) => updateRow(r.id, { costPerUnitWL: v })}
                        min={0}
                        step={0.01}
                        placeholder="0"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <NumberInput
                        value={r.extraCostWL}
                        onChange={(v) => updateRow(r.id, { extraCostWL: v })}
                        min={0}
                        step={0.01}
                        placeholder="0"
                      />
                    </td>
                    <td className="py-2 px-2">
                      <NumberInput
                        value={r.sellPerUnitWL}
                        onChange={(v) => updateRow(r.id, { sellPerUnitWL: v })}
                        min={0}
                        step={0.01}
                        placeholder="0"
                      />
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <CellMoney wl={r.totalCost} />
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <CellMoney wl={r.totalSell} />
                    </td>
                    <td className="py-2 px-2 whitespace-nowrap">
                      <CellProfit wl={r.profit} />
                    </td>
                    <td className="py-2 pl-2">
                      <div className="flex gap-2">
                        <IconButton
                          label="Duplikat"
                          onClick={() => dupRow(r.id)}
                        >
                          ⎘
                        </IconButton>
                        <IconButton
                          label="Hapus"
                          onClick={() => removeRow(r.id)}
                        >
                          ✕
                        </IconButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.rows.length === 0 && (
            <div className="text-sm text-gray-600">
              Belum ada baris. Klik "Tambah Baris".
            </div>
          )}
        </Section>

        {/* Summary */}
        <Section
          title="Ringkasan"
          right={
            <div className="flex items-center gap-2">
              <span className="text-sm px-2 py-1.5 rounded-lg bg-gray-100 border flex items-center gap-2">
                <Icon name="DL" alt="DL" /> 1 DL = {WL_TO_DL} WL
              </span>
              <button
                onClick={exportJson}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium shadow hover:bg-indigo-700"
              >
                Export JSON
              </button>
              <label className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-800 text-sm font-medium border hover:bg-gray-50 cursor-pointer">
                Import JSON
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={importJson}
                />
              </label>
            </div>
          }
        >
          <div className="grid sm:grid-cols-4 gap-3">
            <SummaryCard
              label="Total Modal"
              wl={totals.totalCost}
              icon={<Icon name="WL" alt="WL" />}
            />
            <SummaryCard
              label="Total Hasil"
              wl={totals.totalSell}
              icon={<Icon name="WL" alt="WL" />}
            />
            <SummaryCard
              label="Selisih"
              wl={totals.profit}
              highlight
              icon={<Icon name="WL" alt="WL" />}
            />
            <div className="rounded-2xl border p-3 bg-white/80">
              <div className="text-xs text-gray-500 flex items-center gap-2">
                <Icon name="DL" alt="DL" /> ROI
              </div>
              <div className="text-2xl font-bold">{totals.roi.toFixed(2)}%</div>
              <div className="text-xs text-gray-500 mt-1">
                ROI = Profit / Total Modal × 100%
              </div>
            </div>
          </div>
        </Section>
        {/* Cloudless Share/Load (by code) */}
        <Section
          title="Sinkronisasi Tanpa Akun"
          right={
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShareOpen(true);
                  setShareCode("");
                }}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-sm font-medium shadow hover:bg-indigo-700 flex items-center gap-2"
              >
                Share Code
              </button>
              <button
                onClick={() => {
                  setLoadOpen(true);
                  setLoadCode("");
                }}
                className="px-3 py-1.5 rounded-lg bg-gray-100 text-gray-800 text-sm font-medium border hover:bg-gray-50"
              >
                Load Code
              </button>
            </div>
          }
        >
          <div className="text-sm text-gray-600">
            <p>
              Cara pakai: klik <strong>Share Code</strong> → kami buatkan{" "}
              <em>kode</em> dan <em>URL</em> yang memuat datamu. Kirim ke
              perangkat lain, lalu buka URL itu <em>atau</em> tempel kodenya via{" "}
              <strong>Load Code</strong>.
            </p>
            <p className="mt-1">
              Semua berlangsung <em>tanpa server</em> (data dikemas Base64 dalam
              URL/kode). Jangan bagikan kalau sensitif.
            </p>
          </div>

          {/* Share Modal */}
          {shareOpen && (
            <div className="fixed inset-0 bg-black/30 backdrop-blur flex items-center justify-center p-4 z-10">
              <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold">Bagikan Data</h4>
                  <button
                    className="px-2 py-1"
                    onClick={() => setShareOpen(false)}
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-3">
                  <button
                    onClick={generateShare}
                    className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium"
                  >
                    Generate Code & URL
                  </button>
                  {shareCode && (
                    <>
                      <div>
                        <label className="text-xs text-gray-600">Kode</label>
                        <textarea
                          className="w-full border rounded-lg p-2 text-xs h-28"
                          readOnly
                          value={shareCode}
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-600">URL</label>
                        <input
                          className="w-full border rounded-lg p-2 text-xs"
                          readOnly
                          value={`${window.location.origin}${window.location.pathname}#d=${shareCode}`}
                        />
                      </div>
                      <div className="text-xs text-gray-500">
                        URL otomatis disalin saat dibuat (kalau diizinkan).
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Load Modal */}
          {loadOpen && (
            <div className="fixed inset-0 bg-black/30 backdrop-blur flex items-center justify-center p-4 z-10">
              <div className="bg-white rounded-2xl shadow-xl max-w-xl w-full p-4">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold">Load dari Kode</h4>
                  <button
                    className="px-2 py-1"
                    onClick={() => setLoadOpen(false)}
                  >
                    ✕
                  </button>
                </div>
                <div className="space-y-3">
                  <textarea
                    className="w-full border rounded-lg p-2 text-xs h-32"
                    placeholder="Tempel kode di sini"
                    value={loadCode}
                    onChange={(e) => setLoadCode(e.target.value)}
                  />
                  <div className="flex gap-2 justify-end">
                    <button
                      onClick={applyLoadCode}
                      className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium"
                    >
                      Load
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </Section>

        {/* Tips */}
        <div className="text-xs text-gray-600 mt-4">
          <p>
            Tips: untuk Trading, isi <strong>Modal/Unit</strong> = harga beli
            per item (WL), <strong>Biaya Lain</strong> = biaya tambahan (fuel
            pack, tax, dll), <strong>Jual/Unit</strong> = harga jual per item
            (WL). Untuk Farming, Anda bisa anggap unit = blok/seed yang dipanen.
          </p>
        </div>
      </main>
    </div>
  );
}

/***************** Small Components *****************/
function SummaryCard({ label, wl, highlight, icon }) {
  const dl = wlToDl(wl);
  return (
    <div
      className={
        "rounded-2xl border p-3 bg-white/80 " +
        (highlight ? "ring-2 ring-emerald-500" : "")
      }
    >
      <div className="text-xs text-gray-500 flex items-center gap-2">
        {icon} {label}
      </div>
      <div className="text-lg font-semibold">
        <span className="tabular-nums">{formatWL(wl)}</span>
        <span className="text-gray-500 text-xs"> WL</span>
      </div>
      <div className="text-xs text-gray-500 flex items-center gap-1">
        ≈ {dl.toFixed(2)} DL <Icon name="DL" alt="DL" className="w-4 h-4" />
      </div>
    </div>
  );
}

function CellMoney({ wl }) {
  const dl = wlToDl(wl);
  return (
    <div className="leading-tight">
      <div className="font-medium tabular-nums">{formatWL(wl)} WL</div>
      <div className="text-[11px] text-gray-500">≈ {dl.toFixed(2)} DL</div>
    </div>
  );
}

function CellProfit({ wl }) {
  const sign = wl === 0 ? 0 : wl > 0 ? 1 : -1;
  return (
    <div
      className={
        "font-semibold tabular-nums " +
        (sign >= 0 ? "text-emerald-600" : "text-rose-600")
      }
    >
      {formatWL(wl)} WL
    </div>
  );
}

function IconButton({ onClick, children, label }) {
  return (
    <button
      onClick={onClick}
      className="px-2.5 py-1 rounded-lg border bg-white hover:bg-gray-50 text-gray-700"
      title={label}
    >
      {children}
    </button>
  );
}

function formatWL(n) {
  const sign = n < 0 ? "-" : "";
  const v = Math.abs(n);
  return sign + v.toLocaleString(undefined, { maximumFractionDigits: 2 });
}
