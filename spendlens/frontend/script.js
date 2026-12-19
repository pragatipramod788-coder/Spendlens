/* =====================================================
   FRONT END - script.js
   What it does: the behaviour of the website.
   Pages, login/sign up, profile, SpendScore, and dashboard drawing.
   It sends the uploaded statement to app.py (back end) and shows the answer.
   ===================================================== */
const $ = id => document.getElementById(id);
const rupees = n => "₹" + Math.round(n).toLocaleString("en-IN");
const safe = s => s.replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const say = (id, text) => { $(id).textContent = text; };
const statCard = ([icon, label, value]) =>
  `<div class="stat"><div class="icon">${icon}</div><small>${label}</small><b>${value}</b></div>`;
const today = () => new Date().toLocaleDateString("en-IN", {day: "2-digit", month: "short", year: "numeric"});

/* =====================================================
   1. PAGES
   The address bar shows the page (#home, #about ...), so refresh
   and the browser Back button both work.
   To add a page: add a <div class="view" id="view-NAME"> and put NAME in PAGES.
   ===================================================== */
const PAGES = ["login", "signup", "home", "about", "dashboard", "profile"];
const PUBLIC_PAGES = ["login", "signup", "about"];   // pages you can see without logging in
let me = localStorage.getItem("sl_session");          // email of the logged-in user

function go(name){
  if (location.hash === "#" + name) render(); else location.hash = name;
}

function render(){
  let page = location.hash.slice(1);
  if (!PAGES.includes(page)) page = me ? "home" : "login";
  if (!me && !PUBLIC_PAGES.includes(page)) page = "login";                        // must log in first
  if (me && (page === "login" || page === "signup")) page = "home";               // already logged in
  if (location.hash.slice(1) !== page){ location.replace("#" + page); return; }

  document.querySelectorAll(".view").forEach(v => v.hidden = v.id !== "view-" + page);
  document.querySelectorAll("#nav [data-auth]").forEach(el => {
    el.hidden = (el.dataset.auth === "in" && !me) || (el.dataset.auth === "out" && !!me);
    el.classList.toggle("active", el.dataset.go === page);
  });
  $("back").hidden = page === "login" || page === "home";
  $("nav").classList.remove("open");

  if (me) $("hello").textContent = getUsers()[me].name.split(" ")[0];
  if (page === "home") drawHome();
  if (page === "dashboard") drawDashboardPage();
  if (page === "profile") drawProfile();
  window.scrollTo(0, 0);
}

window.onhashchange = render;
document.addEventListener("click", e => {            // any element with data-go="page" is a link
  const link = e.target.closest("[data-go]");
  if (link){ e.preventDefault(); go(link.dataset.go); }
});
$("back").onclick = () => history.length > 1 ? history.back() : go(me ? "home" : "login");
$("menuBtn").onclick = () => $("nav").classList.toggle("open");

/* =====================================================
   2. ACCOUNTS (saved in this browser with localStorage)
   NOTE: this is a demo login. For a real product, accounts
   must live on a server with a database.
   ===================================================== */
const getUsers = () => JSON.parse(localStorage.getItem("sl_users") || "{}");
const saveUsers = u => localStorage.setItem("sl_users", JSON.stringify(u));
if (me && !getUsers()[me]){ me = null; localStorage.removeItem("sl_session"); }

// Passwords are stored as a hash, never as plain text
async function hash(text){
  if (!window.crypto || !crypto.subtle) return text;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function login(email){
  me = email;
  localStorage.setItem("sl_session", email);
  go("home");
}
function logout(){
  me = null;
  localStorage.removeItem("sl_session");
  go("login");
}

$("signupForm").onsubmit = async e => {
  e.preventDefault();
  const name = $("su-name").value.trim();
  const email = $("su-email").value.trim().toLowerCase();
  const pass = $("su-pass").value;
  const users = getUsers();
  if (pass.length < 6) return say("su-msg", "Password needs at least 6 characters.");
  if (pass !== $("su-pass2").value) return say("su-msg", "Passwords do not match.");
  if (users[email]) return say("su-msg", "This email already has an account. Please log in.");
  users[email] = {name, pass: await hash(email + pass), created: today(), scores: [], last: null, lastDate: ""};
  saveUsers(users);
  say("su-msg", "");
  e.target.reset();
  login(email);
};

$("loginForm").onsubmit = async e => {
  e.preventDefault();
  const email = $("li-email").value.trim().toLowerCase();
  const user = getUsers()[email];
  if (!user || user.pass !== await hash(email + $("li-pass").value))
    return say("li-msg", "Wrong email or password.");
  say("li-msg", "");
  e.target.reset();
  login(email);
};

$("logout").onclick = logout;
$("acc-logout").onclick = logout;

$("acc-delete").onclick = () => {
  if (!confirm("Delete your account and score history? This cannot be undone.")) return;
  const users = getUsers();
  delete users[me];
  saveUsers(users);
  logout();
};

/* =====================================================
   3. HOME + PROFILE PAGES
   ===================================================== */
function drawHome(){
  const scores = getUsers()[me].scores.map(s => s.score);
  $("glance").innerHTML = [
    ["🏆", "Latest SpendScore", scores.length ? scores[scores.length - 1] + " / 100" : "–"],
    ["📂", "Statements checked", scores.length],
    ["⭐", "Best score", scores.length ? Math.max(...scores) : "–"],
  ].map(statCard).join("");
}

function drawProfile(){
  const u = getUsers()[me];
  const scores = u.scores.map(s => s.score);
  $("avatar").textContent = u.name[0].toUpperCase();
  $("acc-name").textContent = u.name;
  $("acc-email").textContent = me;
  $("newName").value = u.name;
  $("acc-since").textContent = u.created ? "Member since " + u.created : "";
  $("acc-stats").innerHTML = [
    ["📂", "Statements checked", scores.length],
    ["⭐", "Best score", scores.length ? Math.max(...scores) : "–"],
    ["🏆", "Latest score", scores.length ? scores[scores.length - 1] : "–"],
  ].map(statCard).join("");
  $("history").innerHTML = u.scores.length
    ? u.scores.slice(-8).reverse().map(s => `<li><span>${s.date}</span><b>${s.score} / 100</b></li>`).join("")
    : `<li class="soft">No scores yet. Upload a statement on your dashboard.</li>`;
}

$("nameForm").onsubmit = e => {
  e.preventDefault();
  const name = $("newName").value.trim();
  if (!name) return;
  const users = getUsers();
  users[me].name = name;
  saveUsers(users);
  drawProfile();
  $("hello").textContent = name.split(" ")[0];
  say("name-msg", "Name saved ✓");
  setTimeout(() => say("name-msg", ""), 2500);
};

/* =====================================================
   4. SPENDSCORE  (easy to change)
   Score = 4 rules x 25 points = 100.
   For each rule: full 25 points when value <= good,
   0 points when value >= bad, in between = proportional.
   ===================================================== */
const RULES = {
  spikes: {good: 0,  bad: 3},    // number of unusual spikes
  growth: {good: 0,  bad: 50},   // % increase in spending vs last month
  wants:  {good: 25, bad: 60},   // % of spending on Food + Shopping
  subs:   {good: 5,  bad: 20},   // % of spending on Subscriptions
};
const WANTS = ["Food", "Shopping"];
const points = (value, r) => Math.round(25 * Math.min(1, Math.max(0, (r.bad - value) / (r.bad - r.good))));

function calcScore(d){
  const pct = names => d.categories.filter(c => names.includes(c[0])).reduce((s, c) => s + c[1], 0) / d.total * 100;

  let growth = 0, growthNote = "Upload 2 or more months to see your trend.";
  if (d.months.length > 1){
    const [prev, last] = d.months.slice(-2);
    growth = (last[1] - prev[1]) / prev[1] * 100;
    growthNote = `${last[0]} is ${Math.abs(Math.round(growth))}% ${growth > 0 ? "higher" : "lower"} than ${prev[0]}.`;
  }
  const wants = pct(WANTS), subs = pct(["Subscriptions"]);

  const factors = [
    {icon: "⚡", name: "Spike control", pts: points(d.spikes.length, RULES.spikes),
     note: `${d.spikes.length} unusual spike(s) found.`,
     tip: "Check your big one-off payments. Plan them so they don't surprise you."},
    {icon: "📈", name: "Monthly trend", pts: points(growth, RULES.growth),
     note: growthNote,
     tip: "Your spending is rising. Set a monthly limit and track it weekly."},
    {icon: "🍔", name: "Wants vs needs", pts: points(wants, RULES.wants),
     note: `${Math.round(wants)}% went on Food and Shopping.`,
     tip: "Food and Shopping take a big share. Try a weekly budget for them."},
    {icon: "📺", name: "Subscriptions", pts: points(subs, RULES.subs),
     note: `${Math.round(subs)}% went on subscriptions.`,
     tip: "Cancel subscriptions you don't use every month."},
  ];
  return {score: factors.reduce((s, f) => s + f.pts, 0), factors};
}

function gradeOf(score){
  if (score >= 85) return ["Excellent", "var(--good)"];
  if (score >= 70) return ["Good", "var(--main)"];
  if (score >= 50) return ["Fair", "var(--accent)"];
  return ["Needs attention", "var(--alert)"];
}

/* =====================================================
   5. UPI CHECK: finds every payment with "UPI" in its name
   ===================================================== */
function upiInfo(d){
  const upi = d.transactions.filter(t => /upi/i.test(t.desc));
  const sum = upi.reduce((s, t) => s + t.amount, 0);
  const shops = {};
  upi.forEach(t => {
    const name = t.desc.replace(/upi/ig, "").replace(/[^a-z ]/ig, " ").trim() || "Other";
    shops[name] = (shops[name] || 0) + t.amount;
  });
  return {count: upi.length, sum, share: sum / d.total * 100,
          top: Object.entries(shops).sort((a, b) => b[1] - a[1]).slice(0, 3)};
}

/* =====================================================
   6. DASHBOARD PAGE
   Shows the user's latest results (kept in their own browser).
   ===================================================== */
const COLORS = ["#9d2f52", "#e0a458", "#e28aa5", "#3f9b72", "#7a5c8a", "#c2587a", "#a8939b"];
let txns = [];

function bars(data){
  const max = Math.max(...data.map(d => d[1]));
  return data.map(([name, value]) => `<div class="row"><span>${name}</span>
    <div><div class="bar" style="width:${value / max * 100}%"></div></div>
    <span>${rupees(value)}</span></div>`).join("");
}
const list = (items, text, empty) => items.length
  ? items.map(i => `<li>${text(i)}</li>`).join("") : `<li class="soft">${empty}</li>`;

function countUp(el, to){
  let n = 0;
  const timer = setInterval(() => {
    n += Math.ceil(to / 40);
    if (n >= to){ n = to; clearInterval(timer); }
    el.textContent = n;
  }, 25);
}

function drawTable(){
  const q = $("q").value.toLowerCase();
  const rows = txns.filter(t => (t.desc + " " + t.category).toLowerCase().includes(q));
  $("table").innerHTML = "<tr><th>Date</th><th>Description</th><th>Category</th><th>Amount</th></tr>" +
    (rows.map(t => `<tr><td>${t.date}</td><td>${safe(t.desc)}</td><td><span class="pill">${t.category}</span></td><td>${rupees(t.amount)}</td></tr>`).join("")
     || `<tr><td colspan="4" class="soft">No matching expenses.</td></tr>`);
}
$("q").oninput = drawTable;

function drawDashboardPage(){
  const u = getUsers()[me];
  $("dashEmpty").hidden = !!u.last;
  $("dashResults").hidden = !u.last;
  $("dashSub").textContent = u.last
    ? "Latest statement analysed on " + u.lastDate + ". Upload a new one anytime."
    : "Upload a statement to see your SpendScore.";
  if (u.last) drawResults(u.last);
}

function drawResults(d){
  txns = d.transactions;

  // Score ring + number + grade
  const {score, factors} = calcScore(d);
  const [gradeText, gradeColor] = gradeOf(score);
  $("ring").style.strokeDashoffset = 314.16;
  setTimeout(() => { $("ring").style.strokeDashoffset = 314.16 * (1 - score / 100); }, 100);
  $("ring").style.stroke = gradeColor;
  $("grade").textContent = gradeText;
  $("grade").style.background = gradeColor;
  countUp($("scoreNum"), score);

  // The 4 score rules as progress bars
  $("factors").innerHTML = factors.map(f => `<div class="factor">
    <div class="factor-top"><span>${f.icon} ${f.name}</span><span>${f.pts}/25</span></div>
    <div class="meter"><div data-w="${f.pts / 25 * 100}"></div></div>
    <small>${f.note}</small></div>`).join("");
  setTimeout(() => document.querySelectorAll(".meter div").forEach(m => m.style.width = m.dataset.w + "%"), 100);

  // Quick numbers
  const biggest = d.transactions.reduce((a, b) => b.amount > a.amount ? b : a);
  $("stats").innerHTML = [
    ["💸", "Total spent", rupees(d.total)],
    ["🧾", "Transactions", d.transactions.length],
    ["🔝", "Biggest expense", `${safe(biggest.desc)}<br>${rupees(biggest.amount)}`],
    ["🏷️", "Top category", `${d.categories[0][0]}<br>${rupees(d.categories[0][1])}`],
  ].map(statCard).join("");

  // UPI check
  const u = upiInfo(d);
  $("upi").innerHTML = u.count
    ? `<div class="upi-big">${rupees(u.sum)}</div>
       <div class="soft">${u.count} UPI payments · ${Math.round(u.share)}% of your spending</div>
       <div class="upi-box"><b>Top UPI payments</b><br>${u.top.map(([n, v]) => `${safe(n)}: ${rupees(v)}`).join("<br>")}</div>`
    : `<p class="soft">No UPI payments found in this statement.</p>`;

  // Category donut + legend
  let start = 0;
  $("donut").style.background = "conic-gradient(" + d.categories.map(([, v], i) => {
    const from = start; start += v / d.total * 100;
    return `${COLORS[i % COLORS.length]} ${from}% ${start}%`;
  }).join(",") + ")";
  $("legend").innerHTML = d.categories.map(([name, v], i) =>
    `<li><i style="background:${COLORS[i % COLORS.length]}"></i><span>${name}</span><span>${rupees(v)}</span></li>`).join("");

  // Months, tips, recurring, spikes, table
  $("months").innerHTML = bars(d.months);
  const weak = factors.filter(f => f.pts < 18);
  $("tips").innerHTML = weak.length
    ? weak.map(f => `<div class="tip">${f.icon} ${f.tip}</div>`).join("")
    : `<div class="tip good">🎉 Great job! Your spending looks healthy. Keep it up.</div>`;
  $("recurring").innerHTML = list(d.recurring,
    r => `<b>${safe(r.name)}</b>: ${rupees(r.amount)} a month, seen in ${r.months} months`, "None found.");
  $("spikes").innerHTML = list(d.spikes,
    s => `<b>${safe(s.desc)}</b>: ${rupees(s.amount)} on ${s.date}`, "No unusual spikes.");
  $("q").value = "";
  drawTable();
}

/* =====================================================
   7. UPLOAD (sends the file to app.py)
   The raw statement is never saved. Only the results are kept
   in this user's own browser so the dashboard is there next time.
   ===================================================== */
async function send(file){
  if (!file) return;
  say("msg", "Reading your statement…");
  const form = new FormData();
  form.append("file", file);
  try {
    const res = await fetch("/analyse", {method: "POST", body: form});
    const d = await res.json();
    if (!res.ok) return say("msg", d.error);
    say("msg", "");
    const users = getUsers();
    users[me].scores.push({score: calcScore(d).score, date: today()});
    users[me].last = d;
    users[me].lastDate = today();
    saveUsers(users);
    drawDashboardPage();
    $("dashResults").scrollIntoView({behavior: "smooth"});
  } catch {
    say("msg", "Server not reachable. Check that app.py is running.");
  }
}
$("file").onchange = e => { send(e.target.files[0]); e.target.value = ""; };
$("drop").ondragover = e => { e.preventDefault(); $("drop").classList.add("over"); };
$("drop").ondragleave = () => $("drop").classList.remove("over");
$("drop").ondrop = e => { e.preventDefault(); $("drop").classList.remove("over"); send(e.dataTransfer.files[0]); };

/* =====================================================
   8. START
   ===================================================== */
render();
