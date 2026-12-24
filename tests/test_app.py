"""Automated tests for the Quote Explorer dataset and Flask API."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app, load_quotes  # noqa: E402


@pytest.fixture()
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client


def test_dataset_has_100_unique_valid_quotes():
    quotes = load_quotes()
    assert len(quotes) == 100

    ids = [q["id"] for q in quotes]
    assert ids == list(range(1, 101))

    texts = set()
    for quote in quotes:
        assert isinstance(quote["text"], str) and quote["text"].strip()
        assert isinstance(quote["author"], str) and quote["author"].strip()
        assert isinstance(quote["categories"], list) and len(quote["categories"]) >= 1
        assert all(isinstance(cat, str) and cat.strip() for cat in quote["categories"])
        normalized = quote["text"].strip().lower()
        assert normalized not in texts, f"Duplicate quote found: {quote['text']}"
        texts.add(normalized)


def test_index_renders_html_shell(client):
    res = client.get("/")
    assert res.status_code == 200
    body = res.get_data(as_text=True)
    assert "Quote Explorer" in body
    assert 'id="author-input"' in body
    assert 'id="category-list"' in body
    assert "static/js/app.js" in body


def test_static_assets_and_dom_ids_align(client):
    css_res = client.get("/static/css/style.css")
    js_res = client.get("/static/js/app.js")
    html_res = client.get("/")

    assert css_res.status_code == 200
    assert js_res.status_code == 200
    assert html_res.status_code == 200

    import re

    html_text = html_res.get_data(as_text=True)
    js_text = js_res.get_data(as_text=True)
    referenced_ids = set(re.findall(r'getElementById\("([^"]+)"\)', js_text))
    assert referenced_ids, "Expected app.js to bind DOM elements by ID"
    for element_id in referenced_ids:
        assert f'id="{element_id}"' in html_text, f"Missing HTML element id={element_id}"


def test_metadata_endpoint(client):
    res = client.get("/api/metadata")
    assert res.status_code == 200
    data = res.get_json()

    assert data["total_quotes"] == 100
    assert len(data["categories"]) >= 8
    assert len(data["authors"]) >= 30
    assert sum(a["count"] for a in data["authors"]) == 100

    cat_names = [c["name"] for c in data["categories"]]
    assert cat_names == sorted(cat_names, key=str.lower)

    author_names = [a["name"] for a in data["authors"]]
    assert author_names == sorted(author_names, key=str.lower)


def test_random_quote_returns_valid_quote(client):
    res = client.get("/api/quotes/random")
    assert res.status_code == 200
    data = res.get_json()
    assert data["total_matching"] == 100
    assert 1 <= data["quote"]["id"] <= 100
    assert data["quote"]["text"]
    assert data["quote"]["author"]
    assert data["quote"]["categories"]


def test_random_quote_respects_filters_and_exclude_id(client):
    # Author with multiple quotes
    res_all = client.get("/api/quotes?author=einstein")
    assert res_all.status_code == 200
    einstein_quotes = res_all.get_json()["quotes"]
    assert len(einstein_quotes) >= 2

    first_id = einstein_quotes[0]["id"]
    for _ in range(15):
        res = client.get(f"/api/quotes/random?author=einstein&exclude_id={first_id}")
        assert res.status_code == 200
        payload = res.get_json()
        assert payload["total_matching"] == len(einstein_quotes)
        assert "einstein" in payload["quote"]["author"].lower()
        assert payload["quote"]["id"] != first_id


def test_random_quote_single_match_still_returns_when_excluded(client):
    res_list = client.get("/api/quotes?author=ada+lovelace")
    quotes = res_list.get_json()["quotes"]
    assert len(quotes) == 1
    only_id = quotes[0]["id"]

    res = client.get(f"/api/quotes/random?author=ada+lovelace&exclude_id={only_id}")
    assert res.status_code == 200
    assert res.get_json()["quote"]["id"] == only_id


def test_random_quote_returns_404_when_no_matches(client):
    res = client.get("/api/quotes/random?author=nonexistent-author-xyz")
    assert res.status_code == 404
    data = res.get_json()
    assert data["total_matching"] == 0
    assert "error" in data


def test_quotes_search_by_author_category_and_combined(client):
    # Case-insensitive partial author search
    res_author = client.get("/api/quotes?author=TWAIN")
    assert res_author.status_code == 200
    author_data = res_author.get_json()
    assert author_data["count"] >= 3
    assert author_data["total"] == 100
    assert all("twain" in q["author"].lower() for q in author_data["quotes"])

    # Case-insensitive category filter
    res_cat = client.get("/api/quotes?category=science")
    assert res_cat.status_code == 200
    cat_data = res_cat.get_json()
    assert cat_data["count"] >= 10
    assert all("Science" in q["categories"] for q in cat_data["quotes"])

    # Combined author + category filter
    res_combined = client.get("/api/quotes?author=einstein&category=creativity")
    assert res_combined.status_code == 200
    combined_data = res_combined.get_json()
    assert combined_data["count"] >= 1
    for q in combined_data["quotes"]:
        assert "einstein" in q["author"].lower()
        assert "Creativity" in q["categories"]
