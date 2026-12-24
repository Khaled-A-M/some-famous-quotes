# Quote Explorer (`some-famous-quotes`)

A lightweight web application built with **plain vanilla JavaScript, HTML5, CSS3, and Python Flask** that displays random quotes from a curated collection of **100 well-known quotes** and supports filtering by **author** and **category**.

## Features

- **Random Quote Spotlight**: Displays a random quote on load and draws new quotes without repeating the current quote back-to-back (when multiple matches exist).
- **Search by Author**: Debounced real-time search with native HTML `<datalist>` autocomplete, plus click-to-filter on any displayed author name.
- **Filter by Category**: Interactive category pills with quote counts across 10 categories (`Courage`, `Creativity`, `Humor`, `Inspiration`, `Leadership`, `Life`, `Perseverance`, `Philosophy`, `Science`, `Wisdom`).
- **Combined Filtering & Browsing**: Combine author search and category filters simultaneously, browse all matching quotes in a responsive grid, or toggle the full 100-quote collection.
- **Quick Actions**: One-click **Copy Quote** button and keyboard shortcuts (`Space` or `R`) for drawing another random quote.
- **Zero Frontend Frameworks**: Pure HTML, CSS, and vanilla ES6+ JavaScript using the `fetch()` API.

## Project Structure

```text
.
├── app.py                  # Flask application and JSON REST API
├── data/
│   └── quotes.json         # Curated dataset of 100 well-known quotes
├── templates/
│   └── index.html          # Main HTML page
├── static/
│   ├── css/
│   │   └── style.css       # Responsive editorial styling
│   └── js/
│       └── app.js          # Vanilla JS UI state, API calls, and filtering
├── tests/
│   └── test_app.py         # Pytest suite for dataset integrity & API routes
├── requirements.txt        # Pinned Python dependencies
├── README.md
└── .gitignore
```

## Getting Started

### Prerequisites

- Python 3.10+

### Setup & Run

```bash
# 1. Clone the repository
git clone https://github.com/Khaled-A-M/some-famous-quotes.git
cd some-famous-quotes

# 2. Create a virtual environment
python3 -m venv .venv

# 3. Install dependencies
.venv/bin/pip install -r requirements.txt

# 4. Run the Flask app
.venv/bin/python app.py
```

Then open **http://127.0.0.1:5000** in your browser.

> **Custom port or debug mode:** If port `5000` is already in use on your machine, pass `PORT`:
> ```bash
> PORT=5050 .venv/bin/python app.py
> ```
> To enable Flask debug auto-reload during development:
> ```bash
> FLASK_DEBUG=1 PORT=5050 .venv/bin/python app.py
> ```

## Running Tests

```bash
.venv/bin/pytest -v
```

The test suite verifies:
- Dataset integrity (exactly 100 unique, valid quotes)
- HTML shell rendering, static asset delivery, and DOM ID bindings
- `/api/metadata`, `/api/quotes/random` (including `exclude_id` and `404` handling), and `/api/quotes` filtering

## API Endpoints

| Endpoint | Method | Query Parameters | Description |
| :--- | :--- | :--- | :--- |
| `/` | `GET` | — | Serves the Quote Explorer web UI. |
| `/api/metadata` | `GET` | — | Returns `total_quotes`, sorted `categories`, and sorted `authors` with counts. |
| `/api/quotes/random` | `GET` | `author`, `category`, `exclude_id` | Returns a random quote matching optional filters (`404` if none match). |
| `/api/quotes` | `GET` | `author`, `category` | Returns all quotes matching optional case-insensitive author substring and/or category. |
