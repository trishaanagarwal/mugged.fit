(async () => {
  const $ = id => document.getElementById(id);
  const f = $("form");
  const ticket = document.querySelector(".ticket");
  const money = v => "$" + Math.round(v).toLocaleString("en-AU");

  let m;
  try {
    const res = await fetch("model.json");
    if (!res.ok) throw new Error(res.status);
    m = await res.json();
  } catch {
    ticket.classList.add("idle");
    $("say").textContent = "The rent model didn't load. Refresh the page to try again.";
    return;
  }

  // suburbs the model knows (built with DOM calls, never as HTML strings)
  for (const s of m.suburbs) $("suburb").add(new Option(s, s, false, s === "Brunswick"));
  // number chips
  f.querySelectorAll("[data-count]").forEach(g => {
    const max = +g.dataset.max;
    for (let i = +g.dataset.min; i <= max; i++) {
      const label = document.createElement("label");
      const input = Object.assign(document.createElement("input"), { type: "radio", name: g.dataset.count, value: i, checked: i === +g.dataset.val });
      const span = document.createElement("span");
      span.textContent = i === max && g.dataset.count !== "baths" ? i + "+" : i;
      label.append(input, span);
      g.append(label);
    }
  });

  const lines = {
    mugged: r => r.overpriced
      ? "Daylight robbery. About 39 in 40 rooms like this cost less."
      : "Above the usual range. About 9 in 10 rooms like this cost less.",
    fit: () => "Inside the usual range. Not cheap, not a stitch-up.",
    bargain: () => "Below the usual range. About 9 in 10 rooms like this cost more. Read the listing twice.",
  };
  const word = { mugged: "Mugged.", fit: "Fit.", bargain: "Bargain." };
  let last = "", srTimer;
  const announce = text => { clearTimeout(srTimer); srTimer = setTimeout(() => { $("sr").textContent = text; }, 700); };

  function run() {
    const d = new FormData(f);
    const raw = String(d.get("rent")).replace(/[,\s$]/g, "");
    const rent = /^\d+(\.\d+)?$/.test(raw) ? Number(raw) : NaN;
    const ok = rent >= 50 && rent <= 2000;
    $("rent-err").hidden = ok;
    $("rent").setAttribute("aria-invalid", String(!ok));
    ticket.classList.toggle("idle", !ok);
    $("peek").hidden = !ok;
    if (!ok) {
      $("say").textContent = "Type a weekly rent between $50 and $2,000.";
      last = "";
      return;
    }
    const room = { suburb: d.get("suburb"), rent, bathroom: d.get("bathroom"), bills: d.get("bills"), furnished: d.get("furnished"),
      beds: +d.get("beds"), baths: +d.get("baths"), occupants: +d.get("occupants"),
      shared_room: d.get("shared_room") ? 1 : 0, student: d.get("student") ? 1 : 0 };
    const r = checkRoom(m, room);

    const v = $("verdict");
    v.textContent = word[r.verdict];
    if (r.verdict !== last) { v.classList.remove("hit"); void v.offsetWidth; v.classList.add("hit"); last = r.verdict; }
    $("say").textContent = lines[r.verdict](r);
    $("where").textContent = room.suburb;
    $("exp").textContent = money(r.expected);
    $("rng").textContent = money(r.low80) + "–" + Math.round(r.high80);
    announce(`${word[r.verdict]} ${lines[r.verdict](r)} Expected rent ${money(r.expected)} a week, usual range ${money(r.low80)} to ${money(r.high80)}.`);

    // scale: fit band and where your rent lands
    const lo = Math.min(rent, r.low80) * 0.85, hi = Math.max(rent, r.high80) * 1.12;
    const x = v => ((v - lo) / (hi - lo) * 100).toFixed(2) + "%";
    $("band").style.left = x(r.low80);
    $("band").style.width = ((r.high80 - r.low80) / (hi - lo) * 100).toFixed(2) + "%";
    $("lo").style.left = x(r.low80); $("lo").textContent = money(r.low80);
    $("hi").style.left = x(r.high80); $("hi").textContent = money(r.high80);
    $("you").style.left = x(rent);
    $("you").querySelector("i").textContent = "you " + money(rent);
    $("pk-v").textContent = word[r.verdict];
    $("pk-t").textContent = `expected ${money(r.expected)} · usual ${money(r.low80)}–${Math.round(r.high80)}`;
  }
  // phones: a verdict bar while the form is on screen but the ticket isn't
  let formIn = false, ticketIn = false;
  const peek = () => $("peek").classList.toggle("on", formIn && !ticketIn);
  new IntersectionObserver(e => { formIn = e[0].isIntersecting; peek(); }).observe(f);
  new IntersectionObserver(e => { ticketIn = e[0].isIntersecting; peek(); }, { threshold: .35 }).observe(ticket);
  f.addEventListener("input", run);
  f.addEventListener("submit", e => e.preventDefault());
  run();
})();
