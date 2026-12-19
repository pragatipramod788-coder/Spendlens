# SpendLens
A website that reads your bank or UPI statement and shows where your money goes,
with a SpendScore out of 100. Built with only HTML, CSS, JavaScript and Python.

## HOW TO RUN (needs Python 3)
    py -m pip install -r requirements.txt
    py app.py
Then open http://127.0.0.1:5000 in your browser.
(On Mac/Linux use "python3" instead of "py".)
Create an account, go to Dashboard, and upload sample_statement.csv.


## FILE MAP

spendlens/
|
|-- BACK END (Python, runs on the server)
|     |-- app.py ................ the brain. Reads the uploaded statement, sorts expenses
|     |                           into categories, finds recurring payments and spikes,
|     |                           and sends the result to the website.
|     |                           Settings (categories, spike rules) are at the top.
|     |-- requirements.txt ...... the only 2 Python libraries needed:
|                                 flask (runs the website) and pdfplumber (reads PDFs)
|
|-- FRONT END (what the user sees, runs in the browser) = the "frontend" folder
|     |-- index.html ............ HTML: the pages (login, sign up, home, about,
|     |                           dashboard, profile) and the pictures
|     |-- style.css ............. CSS: colours, fonts, spacing, layout.
|     |                           Change the colour theme in the ":root" block at the top.
|     |-- script.js ............. JavaScript: page switching, login/sign up, profile,
|                                 SpendScore calculation, drawing the dashboard,
|                                 sending the statement to app.py
|
|-- sample_statement.csv ........ dummy data for testing
|-- README.md ................... this file


## HOW THE PARTS TALK TO EACH OTHER
1. The browser opens the site: app.py sends index.html, style.css and script.js.
2. The user logs in and uploads a statement on the Dashboard page (script.js).
3. script.js sends the file to app.py.
4. app.py analyses it and sends the results back.
5. script.js calculates the SpendScore and draws the dashboard.


## WHAT TO EDIT FOR COMMON CHANGES (save, then refresh the browser)
- Colours or fonts ................ frontend/style.css  (":root" at the top)
- Text on any page, About Us team . frontend/index.html
- SpendScore rules and tips ....... frontend/script.js (section 4, "RULES")
- Expense categories .............. app.py (CATEGORIES at the top)
- Spike / recurring rules ......... app.py (SPIKE_TIMES, SPIKE_MIN, RECURRING_...)


## NOTES
- Statements are read in memory and never saved on the server.
- Accounts and the latest dashboard results are kept in the user's own browser
  (localStorage). This is fine for a demo. A real product needs accounts on the
  server with a database.
- CSV needs Date (e.g. 05-09-2026), Description (or Narration) and Amount (or Debit).
  PDF support is basic. Use CSV for demos.

## WHEN YOU DEPLOY (put it online)
Use a host that runs Python (for example Render or PythonAnywhere).
Before deploying, add one line "gunicorn" to requirements.txt and use the start command:
    gunicorn app:app
