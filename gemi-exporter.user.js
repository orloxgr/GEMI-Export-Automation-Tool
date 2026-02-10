// ==UserScript==
// @name         GEMI Export – Enhanced UI Automation
// @namespace    gemi-export-ui-full
// @version      3.1
// @description  Full automation for GEMI with loading detection and Excel-friendly CSV export.
// @match        https://publicity.businessportal.gr/*
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  /* ---------------- Utils ---------------- */
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const ts = () => new Date().toLocaleTimeString();

  function logTo(box, msg) {
    box.textContent = `${ts()} ${msg}\n` + box.textContent;
  }

  function csvEscape(v) {
    if (v == null) return "";
    const s = String(v).replace(/\r?\n/g, " ").trim();
    return /[",]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function download(name, text) {
    // Adding BOM for Excel compatibility with Greek characters
    const BOM = "\uFEFF";
    const blob = new Blob([BOM + text], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function isDisabled(btn) {
    if (!btn) return true;
    return btn.disabled || btn.getAttribute("aria-disabled") === "true" || (btn.className || "").includes("Mui-disabled");
  }

  async function waitForLoading() {
    // Wait for any MUI loading circular progress or linear progress to disappear
    let loading = true;
    let timeout = 0;
    while (loading && timeout < 50) { // Max 10 seconds wait
      const spinner = document.querySelector('.MuiCircularProgress-root, .MuiLinearProgress-root');
      if (!spinner) break;
      await sleep(200);
      timeout++;
    }
  }

  /* ---------- React-safe input setter ---------- */
  function setInputValueReact(input, value) {
    input.focus();
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.blur(); // Triggers "onBlur" which React often uses to sync state
  }

  /* ---------------- Filters ---------------- */
  function clickButtonByText(txt) {
    const b = [...document.querySelectorAll("button")].find(b => (b.textContent || "").trim() === txt);
    if (b && !isDisabled(b)) {
      b.click();
      return true;
    }
    return false;
  }

  async function setAutocompleteByClick(labelText, value, logBox) {
    const lab = [...document.querySelectorAll("label")].find(l => (l.textContent || "").trim() === labelText);
    const root = lab?.closest(".MuiAutocomplete-root");

    if (!root) {
      logTo(logBox, `❌ Filter not found: ${labelText}`);
      return false;
    }

    const input = root.querySelector("input");
    input.focus();
    input.click();
    await sleep(400);

    const listbox = document.querySelector('ul.MuiAutocomplete-listbox, ul[role="listbox"]');
    if (!listbox) {
      logTo(logBox, `❌ Listbox for ${labelText} didn't open`);
      return false;
    }

    const opt = [...listbox.querySelectorAll("li")].find(li => li.textContent.trim() === value);
    if (!opt) {
      logTo(logBox, `❌ Option "${value}" not found`);
      return false;
    }

    opt.click();
    await sleep(400);
    return true;
  }

  /* ---------------- UI Panel ---------------- */
  const panel = document.createElement("div");
  panel.style.cssText = `position:fixed; top:12px; right:12px; z-index:999999; background:#1e1e1e; color:#fff; padding:15px; border-radius:10px; width:400px; font-family:sans-serif; box-shadow: 0 4px 15px rgba(0,0,0,0.5);`;
  panel.innerHTML = `
    <div style="font-weight:bold; border-bottom:1px solid #444; padding-bottom:5px; margin-bottom:10px">GEMI EXPORTER v3.1</div>
    <textarea id="tks" style="width:100%; height:80px; background:#333; color:#fff; border:1px solid #555; border-radius:4px" placeholder="Enter TKs (one per line)"></textarea>
    <div style="margin:10px 0; display:flex; gap:5px">
      <button id="start" style="background:#2e7d32; color:white; border:none; padding:5px 10px; cursor:pointer">Start</button>
      <button id="stop" style="background:#d32f2f; color:white; border:none; padding:5px 10px; cursor:pointer">Stop</button>
      <button id="export" style="background:#0288d1; color:white; border:none; padding:5px 10px; cursor:pointer">Export CSV</button>
    </div>
    <div style="font-size:11px">Delay: <input id="delay" type="number" value="2" style="width:40px">s | Collected: <span id="count">0</span></div>
    <pre id="log" style="max-height:150px; overflow:auto; background:#000; padding:5px; margin-top:10px; font-size:10px; color:#0f0"></pre>
  `;
  document.body.appendChild(panel);

  const logBox = panel.querySelector("#log");
  const countDisplay = panel.querySelector("#count");

  let stopFlag = false;
  let out = [];
  let seen = new Set();

  function updateCount() {
    countDisplay.textContent = out.length;
  }

  panel.querySelector("#start").onclick = async () => {
    stopFlag = false;
    const tks = panel.querySelector("#tks").value.split(/\n/).map(s => s.trim()).filter(Boolean);
    const delay = Math.max(1, +panel.querySelector("#delay").value) * 1000;

    logTo(logBox, "🚀 Starting...");
    clickButtonByText("Φίλτρα") || clickButtonByText("Φιλτρα");
    await sleep(500);
    await setAutocompleteByClick("Κατάσταση", "Ενεργή", logBox);

    for (const tk of tks) {
      if (stopFlag) break;
      logTo(logBox, `🔍 Searching TK: ${tk}`);

      const inp = document.querySelector("input#outlined-basic2");
      if (!inp) { logTo(logBox, "❌ TK Input field not found"); continue; }

      setInputValueReact(inp, tk);
      clickButtonByText("Αναζήτηση");

      await sleep(1000);
      await waitForLoading();

      let hasNext = true;
      while (hasNext && !stopFlag) {
        const cards = [...document.querySelectorAll('a[href^="/company/"]')];
        for (const a of cards) {
          const id = a.getAttribute("href");
          if (seen.has(id)) continue;

          const card = a.closest(".MuiCardContent-root");
          const cells = card ? [...card.querySelectorAll("tbody tr th, tbody tr td")].map(td => td.textContent.trim()) : [];

          out.push({
            tk,
            url: new URL(id, location.origin).toString(),
            name: a.textContent.trim(),
            gemi: cells[0] || "",
            afm: cells[1] || "",
            address: cells[2] || "",
            status: cells[3] || "",
            legal: cells[4] || ""
          });
          seen.add(id);
          updateCount();
        }

        const nextBtn = document.querySelector('button[aria-label="Go to next page"]');
        if (nextBtn && !isDisabled(nextBtn)) {
          nextBtn.click();
          await sleep(delay);
          await waitForLoading();
        } else {
          hasNext = false;
        }
      }
    }
    logTo(logBox, "✅ All Done!");
  };

  panel.querySelector("#stop").onclick = () => { stopFlag = true; logTo(logBox, "🛑 Stopping..."); };
  panel.querySelector("#export").onclick = () => {
    const header = "TK,URL,Name,GEMI,AFM,Address,Status,Legal\n";
    const body = out.map(r => [r.tk, r.url, r.name, r.gemi, r.afm, r.address, r.status, r.legal].map(csvEscape).join(",")).join("\n");
    download(`gemi_export_${Date.now()}.csv`, header + body);
  };

})();