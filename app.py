"""
Ruleta de decisiones — backend Flask.

Los items de la ruleta NUNCA viven en este archivo: se leen/escriben desde
data/entries.json. El único lugar donde aparece contenido de ejemplo es
data/seed.txt, que se usa una sola vez para poblar el archivo si no existe
todavía. Podés borrar seed.txt o vaciar la ruleta desde la UI sin tocar código.
"""

from __future__ import annotations

import json
import os
import uuid
from pathlib import Path

from flask import Flask, jsonify, request, render_template

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DATA_FILE = DATA_DIR / "entries.json"
SEED_FILE = DATA_DIR / "seed.txt"

app = Flask(__name__)


# ---------------------------------------------------------------------------
# Persistencia (JSON plano — sin DB, a propósito, para que sea fácil de
# inspeccionar / versionar / resetear a mano)
# ---------------------------------------------------------------------------

def _seed_lines() -> list[str]:
    if not SEED_FILE.exists():
        return []
    lines = SEED_FILE.read_text(encoding="utf-8").splitlines()
    return [line.strip() for line in lines if line.strip()]


def _ensure_data_file() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if not DATA_FILE.exists():
        seed_entries = [{"id": str(uuid.uuid4()), "text": t} for t in _seed_lines()]
        _write_entries(seed_entries)


def _read_entries() -> list[dict]:
    _ensure_data_file()
    with open(DATA_FILE, "r", encoding="utf-8") as f:
        return json.load(f)


def _write_entries(entries: list[dict]) -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    with open(DATA_FILE, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)


# ---------------------------------------------------------------------------
# Rutas
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/entries", methods=["GET"])
def get_entries():
    return jsonify(_read_entries())


@app.route("/api/entries", methods=["POST"])
def add_entries():
    """
    Body esperado: { "lines": ["opcion 1", "opcion 2", ...], "mode": "append" | "replace" }
    Una línea por opción. Duplicados exactos se ignoran en modo append.
    """
    body = request.get_json(silent=True) or {}
    raw_lines = body.get("lines", [])
    mode = body.get("mode", "append")

    if not isinstance(raw_lines, list):
        return jsonify({"error": "lines debe ser una lista de strings"}), 400

    cleaned = [str(line).strip() for line in raw_lines if str(line).strip()]

    entries = [] if mode == "replace" else _read_entries()
    seen = {e["text"] for e in entries}

    for text in cleaned:
        if text not in seen:
            entries.append({"id": str(uuid.uuid4()), "text": text})
            seen.add(text)

    _write_entries(entries)
    return jsonify(entries), 201


@app.route("/api/entries/<entry_id>", methods=["DELETE"])
def delete_entry(entry_id: str):
    entries = _read_entries()
    remaining = [e for e in entries if e["id"] != entry_id]
    if len(remaining) == len(entries):
        return jsonify({"error": "no existe esa entrada"}), 404
    _write_entries(remaining)
    return jsonify(remaining)


@app.route("/api/entries/clear", methods=["POST"])
def clear_entries():
    _write_entries([])
    return jsonify([])


if __name__ == "__main__":
    _ensure_data_file()
    app.run(debug=True, port=5000)
