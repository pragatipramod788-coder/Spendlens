"""
BACK END - app.py
What it does: reads the uploaded statement (CSV or PDF), sorts every expense into a
category, finds recurring payments and spikes, and sends the result to the front end.
It also shows the website files from the "frontend" folder.
Run: python app.py   then open http://127.0.0.1:5000
"""
import csv, io, re
from collections import defaultdict
from datetime import datetime
from statistics import median
from flask import Flask, request, jsonify, send_from_directory

# The website files (HTML, CSS, JavaScript) are inside the "frontend" folder
app = Flask(__name__, static_folder="frontend", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 5 * 1024 * 1024   # reject uploads bigger than 5 MB

# ===== SETTINGS (easy to change in front of faculty) =====
CATEGORIES = {
    "Food": ["swiggy", "zomato", "restaurant", "cafe", "dominos"],
    "Travel": ["uber", "ola", "rapido", "irctc", "metro", "petrol"],
    "Shopping": ["amazon", "flipkart", "myntra", "store", "mart"],
    "Bills": ["electricity", "recharge", "airtel", "jio", "rent"],
    "Subscriptions": ["netflix", "spotify", "prime", "hotstar", "youtube"],
}
SPIKE_TIMES = 2.5      # spike = this many times the category's usual amount
SPIKE_MIN = 1000       # ignore spikes below this (rupees)
RECURRING_MONTHS = 2   # seen in at least this many months
RECURRING_DIFF = 0.10  # amounts may differ by 10%

DATE_FORMATS = ["%d-%m-%Y", "%d/%m/%Y", "%Y-%m-%d", "%d-%m-%y", "%d/%m/%y", "%d %b %Y", "%d-%b-%Y"]

def parse_date(text):
    for f in DATE_FORMATS:
        try:
            return datetime.strptime(text.strip(), f)
        except ValueError:
            pass

def parse_amount(text):
    try:
        return float(re.sub(r"[^\d.\-]", "", text or ""))
    except ValueError:
        return 0

def categorise(desc):
    words = re.findall(r"[a-z]+", desc.lower())
    # Subscriptions first, so "Amazon Prime" is not counted as Shopping
    for name in sorted(CATEGORIES, key=lambda n: n != "Subscriptions"):
        if any(k in words for k in CATEGORIES[name]):
            return name
    return "Other"

def read_csv(data):
    rows = []
    for r in csv.DictReader(io.StringIO(data.decode("utf-8-sig", errors="ignore"))):
        r = {(k or "").strip().lower(): (v or "").strip() for k, v in r.items() if k}
        date = parse_date(r.get("date", ""))
        desc = r.get("description") or r.get("narration") or ""
        if "debit" in r:
            amount = parse_amount(r["debit"])
        else:  # single Amount column; skip rows marked as credit
            is_credit = r.get("type", "").lower().startswith("cr")
            amount = 0 if is_credit else abs(parse_amount(r.get("amount")))
        if date and amount > 0:
            rows.append((date, desc, amount))
    return rows

def read_pdf(data):
    """Reads text lines like: 05-09-2026  UPI SWIGGY  250.00 Dr"""
    import pdfplumber
    line_re = re.compile(r"^(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\s+(.+?)\s+([\d,]+\.\d{2})\s*(Dr|Cr)?\b", re.I)
    rows = []
    with pdfplumber.open(io.BytesIO(data)) as pdf:
        for page in pdf.pages:
            for line in (page.extract_text() or "").splitlines():
                m = line_re.match(line.strip())
                if not m:
                    continue
                date, desc, amt, kind = m.groups()
                if (kind or "").lower() == "cr" or "salary" in desc.lower():
                    continue
                if parse_date(date):
                    rows.append((parse_date(date), desc, parse_amount(amt)))
    return rows

def find_recurring(rows):
    groups = defaultdict(list)
    for date, desc, amt in rows:
        key = " ".join(w for w in re.findall(r"[a-z]+", desc.lower()) if w not in ("upi", "pos", "ref"))
        groups[key].append((date, amt))
    result = []
    for name, items in groups.items():
        months = {d.strftime("%Y-%m") for d, _ in items}
        amounts = [a for _, a in items]
        usual = median(amounts)
        if (len(months) >= RECURRING_MONTHS and len(items) == len(months)   # once a month
                and all(abs(a - usual) <= usual * RECURRING_DIFF for a in amounts)):
            result.append({"name": name.title(), "amount": usual, "months": len(months)})
    return sorted(result, key=lambda x: -x["amount"])

def analyse(rows):
    by_cat, by_month, cat_amounts, txns = defaultdict(float), defaultdict(float), defaultdict(list), []
    for date, desc, amt in sorted(rows, key=lambda r: r[0]):
        cat = categorise(desc)
        by_cat[cat] += amt
        by_month[date.strftime("%Y-%m")] += amt
        cat_amounts[cat].append(amt)
        txns.append({"date": date.strftime("%d %b %Y"), "desc": desc, "amount": amt, "category": cat})
    spikes = [t for t in txns
              if len(cat_amounts[t["category"]]) >= 3 and t["amount"] >= SPIKE_MIN
              and t["amount"] > SPIKE_TIMES * median(cat_amounts[t["category"]])]
    return {
        "total": sum(by_cat.values()),
        "categories": sorted(by_cat.items(), key=lambda x: -x[1]),
        "months": [[datetime.strptime(m, "%Y-%m").strftime("%b %Y"), v] for m, v in sorted(by_month.items())],
        "recurring": find_recurring(rows),
        "spikes": spikes,
        "transactions": txns[::-1],
    }

@app.errorhandler(413)
def too_big(e):
    return jsonify(error="File is too large. Maximum size is 5 MB."), 413

@app.route("/")
def home():
    return send_from_directory("frontend", "index.html")

@app.route("/analyse", methods=["POST"])
def upload():
    file = request.files.get("file")
    if not file:
        return jsonify(error="Choose a file first."), 400
    try:
        data = file.read()  # kept in memory only, never saved
        rows = read_pdf(data) if file.filename.lower().endswith(".pdf") else read_csv(data)
    except Exception:
        return jsonify(error="Could not read this file. Use a CSV or a text-based PDF."), 400
    if not rows:
        return jsonify(error="No expenses found. CSV needs Date, Description and Amount columns."), 400
    return jsonify(analyse(rows))

if __name__ == "__main__":
    app.run(debug=False)   # keep debug OFF when the site is online
