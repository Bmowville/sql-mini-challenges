"use strict";
const $ = selector => document.querySelector(selector);
const select = $("#choice");
const editor = $("#query");
const note = $("#status");
const panel = $("#panel");
const cases = window.SQL_CHALLENGES;
const params = new URLSearchParams(location.search);
const id = params.get("id") || params.get("challenge") || cases[0].id;
const current = cases.find(item => item.folder === id || item.id === id);
let active = null;

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function showTables(sets) {
  panel.replaceChildren();
  sets.forEach(({columns, rows}, i) => {
    const block = element("div", "");
    block.className = "result";
    const table = document.createElement("table");
    table.setAttribute("aria-label", "Result " + (i + 1));
    if (sets.length > 1) panel.append(element("h3", "Result " + (i + 1)));
    const header = table.createTHead().insertRow();
    for (const label of columns) {
      const th = element("th", label);
      th.scope = "col";
      header.append(th);
    }
    const body = table.createTBody();
    for (const row of rows) {
      const tr = body.insertRow();
      row.forEach((value, j) => {
        const cell = tr.insertCell();
        cell.dataset.label = columns[j];
        cell.textContent = value === null ? "NULL" : String(value);
      });
    }
    block.append(table);
    if (!rows.length) block.append(element("p", "No matching rows."));
    panel.append(block);
    if (block.scrollWidth > block.clientWidth || block.scrollHeight > block.clientHeight) {
      block.tabIndex = 0;
    }
  });
}

function stopRun() {
  if (!active) return;
  clearTimeout(active.timer);
  active.worker.terminate();
  active = null;
  $("#run").textContent = "Run SQL";
}

function run(data) {
  if (active) {
    stopRun();
    note.textContent = "Query stopped.";
    return;
  }
  panel.replaceChildren();
  if (!editor.value.trim()) {
    note.textContent = "Enter a query first.";
    return;
  }
  note.textContent = "Running in SQLite...";
  const worker = new Worker("sqlite-worker.js");
  const finish = message => {
    if (worker !== active?.worker) return;
    stopRun();
    note.textContent = message;
  };
  const timer = setTimeout(() => finish("Stopped after 10 seconds. Try a smaller query."), 10000);
  active = {worker, timer};
  $("#run").textContent = "Stop";
  worker.onerror = () => finish("SQLite could not start. Refresh to try again.");
  worker.onmessage = event => {
    if (worker !== active?.worker) return;
    const {sets, error} = event.data;
    if (error) return finish(error);
    const normalize = results => JSON.stringify(results.map(({columns, rows}) =>
      [columns, rows.map(row => row.map(v => typeof v === "number" ? Number(v.toFixed(10)) : v))]));
    const match = normalize(sets) === normalize(data.expected);
    finish(!sets.length ? "Query finished without a result table." :
      match ? "Matches the expected output." : "The result differs from the expected output. Compare the columns, values and row order.");
    showTables(sets);
  };
  worker.postMessage({query:editor.value, tables:data.tables});
}

function display(data) {
  const [first, ...rest] = data.question.split("\n");
  $("#brief").textContent = first;
  $("#question").textContent = rest.join("\n").trim();
  $("#more").hidden = !$("#question").textContent;
  $("#more").open = first.endsWith(":") || first.startsWith("-") || first.length < 35;
  editor.value = data.query;
  $("#tables").textContent = data.tables;
  $("#desk").hidden = false;
  const buttons = document.querySelectorAll("[data-view]");
  function view(tab) {
    stopRun();
    buttons.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === tab)));
    $("#editor").hidden = tab !== "query";
    $("#tables").hidden = tab !== "tables";
    panel.replaceChildren();
    note.textContent = tab === "expected" ? "Expected output" : "";
    if (tab === "expected") showTables(data.expected);
  }
  buttons.forEach(b => b.onclick = () => view(b.dataset.view));
  $("#run").onclick = () => run(data);
  editor.oninput = () => {
    stopRun();
    note.textContent = "Run the edited query to see its results.";
    panel.replaceChildren();
  };
  editor.onkeydown = e => {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      if (!active) run(data);
    }
  };
  $("#reset").onclick = () => {
    view("query");
    editor.value = data.query;
    editor.focus();
  };
  $("#copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(editor.value);
      note.textContent = "Query copied.";
    } catch {
      editor.select();
      note.textContent = "Use your keyboard to copy the selected query.";
    }
  };
  view("expected");
}

async function openChallenge() {
  const link = item => "challenge.html?id=" + encodeURIComponent(item.folder);
  for (const item of cases) select.add(new Option(item.id+" - "+item.title, item.folder));
  select.onchange = () => { location.href = link({folder:select.value}); };
  if (!current) {
    $("#problem").textContent = "Choose a challenge from the list.";
    select.selectedIndex = -1;
    $("#prev").hidden = $("#next").hidden = true;
    $("#more").hidden = true;
    return;
  }
  const pos = cases.indexOf(current);
  $("#prev").href = link(cases[(pos + cases.length - 1) % cases.length]);
  $("#next").href = link(cases[(pos + 1) % cases.length]);
  select.value = current.folder;
  $("#problem").textContent = current.title;
  $("#source").href = "https://github.com/Bmowville/sql-mini-challenges/tree/main/challenges/" + current.folder;
  $("#level").textContent = current.id+" / "+current.difficulty+" / "+window.SQL_SKILL_LABELS[current.skill];
  document.title = current.title+" | SQL Mini Challenges";
  try {
    const response = await fetch("problems.json");
    if (!response.ok) throw new Error("Load failed");
    display((await response.json())[current.folder]);
  } catch {
    $("#more").hidden = true;
    $("#brief").textContent = "Could not load the practice data. Refresh or ";
    $("#brief").append($("#source"));
  }
}

openChallenge();
