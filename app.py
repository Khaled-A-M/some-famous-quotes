"""Flask web application for exploring 100 well-known quotes."""

from __future__ import annotations

import json
import os
import random
from collections import Counter
from pathlib import Path
from typing import Any

from flask import Flask, jsonify, render_template, request

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "quotes.json"


def load_quotes(path: Path = DATA_PATH) -> list[dict[str, Any]]:
    """Load the curated quotes collection from JSON."""
    with path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    if not isinstance(data, list):
        raise ValueError("quotes.json must contain a JSON array of quote objects.")
    return data


def filter_quotes(
    quotes: list[dict[str, Any]],
    author: str = "",
    category: str = "",
) -> list[dict[str, Any]]:
    """Filter quotes by case-insensitive author substring and/or exact category."""
    author_query = author.strip().lower()
    category_query = category.strip().lower()

    results = quotes
    if author_query:
        results = [q for q in results if author_query in q["author"].lower()]
    if category_query:
        results = [
            q
            for q in results
            if any(cat.lower() == category_query for cat in q["categories"])
        ]
    return results


def build_metadata(quotes: list[dict[str, Any]]) -> dict[str, Any]:
    """Compute sorted category and author facets with quote counts."""
    category_counts: Counter[str] = Counter()
    author_counts: Counter[str] = Counter()

    for quote in quotes:
        author_counts[quote["author"]] += 1
        for cat in quote["categories"]:
            category_counts[cat] += 1

    categories = [
        {"name": name, "count": count}
        for name, count in sorted(category_counts.items(), key=lambda item: item[0].lower())
    ]
    authors = [
        {"name": name, "count": count}
        for name, count in sorted(author_counts.items(), key=lambda item: item[0].lower())
    ]

    return {
        "total_quotes": len(quotes),
        "categories": categories,
        "authors": authors,
    }


def create_app(quotes_path: Path = DATA_PATH) -> Flask:
    """Application factory for the Quote Explorer Flask app."""
    app = Flask(__name__)
    quotes = load_quotes(quotes_path)
    metadata = build_metadata(quotes)
    app.config["QUOTES"] = quotes

    @app.get("/")
    def index() -> str:
        return render_template("index.html")

    @app.get("/api/metadata")
    def api_metadata():
        return jsonify(metadata)

    @app.get("/api/quotes/random")
    def api_random_quote():
        author = request.args.get("author", "")
        category = request.args.get("category", "")
        exclude_raw = request.args.get("exclude_id", "").strip()

        matching = filter_quotes(quotes, author=author, category=category)
        if not matching:
            return (
                jsonify(
                    {
                        "error": "No quotes match the selected filters.",
                        "total_matching": 0,
                    }
                ),
                404,
            )

        candidates = matching
        if exclude_raw and len(matching) > 1:
            try:
                exclude_id = int(exclude_raw)
            except ValueError:
                exclude_id = None
            if exclude_id is not None:
                filtered_candidates = [q for q in matching if q["id"] != exclude_id]
                if filtered_candidates:
                    candidates = filtered_candidates

        chosen = random.choice(candidates)
        return jsonify({"quote": chosen, "total_matching": len(matching)})

    @app.get("/api/quotes")
    def api_quotes():
        author = request.args.get("author", "")
        category = request.args.get("category", "")
        matching = filter_quotes(quotes, author=author, category=category)
        return jsonify(
            {
                "quotes": matching,
                "count": len(matching),
                "total": len(quotes),
            }
        )

    return app


app = create_app()


if __name__ == "__main__":
    host = os.environ.get("HOST", "127.0.0.1")
    port = int(os.environ.get("PORT", "5000"))
    debug = os.environ.get("FLASK_DEBUG", "0") == "1"
    app.run(host=host, port=port, debug=debug)
