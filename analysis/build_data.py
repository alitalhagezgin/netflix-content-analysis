"""Entry point: clean the raw Kaggle CSV and write every output.

    python analysis/build_data.py

Reads   data/raw/netflix_titles.csv            (never modified)
Writes  data/processed/netflix_clean.csv
        data/processed/titles_{genres,countries,directors}.csv
        data/processed/cleaning_report.json
        site/public/data/*.json                 (chart datasets + report copy)
"""

from __future__ import annotations

import json
import logging
import shutil
import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))

import aggregate  # noqa: E402
import clean  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "netflix_titles.csv"
PROCESSED = ROOT / "data" / "processed"
SITE_DATA = ROOT / "site" / "public" / "data"

log = logging.getLogger("build_data")


def _missing(df: pd.DataFrame) -> dict[str, int]:
    return {c: int(n) for c, n in df.isna().sum().items()}


def _json_default(value):
    if isinstance(value, np.integer):
        return int(value)
    if isinstance(value, np.floating):
        return float(value)
    if isinstance(value, np.bool_):
        return bool(value)
    raise TypeError(f"Not JSON serialisable: {type(value)}")


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=1, default=_json_default)
        f.write("\n")


def write_csv(path: Path, df: pd.DataFrame) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False, lineterminator="\n")


def run_cleaning(raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Run every cleaning step and record before/after counts for each."""
    df = raw
    steps = []
    for number, (name, description, fn) in enumerate(clean.STEPS, start=1):
        before_rows, before_missing = len(df), _missing(df)
        df, info = fn(df)
        after_missing = _missing(df)
        changes = {
            col: {"before": before_missing.get(col), "after": after_missing[col]}
            for col in after_missing
            if before_missing.get(col) != after_missing[col]
        }
        steps.append(
            {
                "step": number,
                "name": name,
                "description": description,
                "rows_before": before_rows,
                "rows_after": len(df),
                "rows_fixed": info.pop("rows_fixed"),
                "missing_changes": changes,
                "details": info,
            }
        )
        log.info("Step %d %s: %d -> %d rows", number, name, before_rows, len(df))

    raw_missing = _missing(raw)
    final_missing = _missing(df)
    report = {
        "source_file": "data/raw/netflix_titles.csv",
        "rows_raw": len(raw),
        "rows_clean": len(df),
        "columns_raw": len(raw.columns),
        "columns_clean": len(df.columns),
        "duplicates_removed": steps[0]["details"]["duplicates_removed"],
        "unparseable_dates": steps[1]["details"]["unparseable_dates"],
        "missing_dates": steps[1]["details"]["missing_dates"],
        "misplaced_durations_fixed": steps[2]["rows_fixed"],
        "negative_lag_rows": steps[7]["details"]["negative_lag_rows"],
        "missing_by_column": [
            {
                "column": col,
                "raw": raw_missing[col],
                "clean": final_missing[col],
                "unknown_placeholder": int((df[col] == clean.UNKNOWN).sum())
                if col in ("director", "cast", "country")
                else 0,
            }
            for col in raw.columns
        ],
        "steps": steps,
    }
    return df, report


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    raw = pd.read_csv(RAW)
    log.info("Read %d rows x %d columns from %s", *raw.shape, RAW.relative_to(ROOT))

    df, report = run_cleaning(raw)
    long_tables = clean.build_long_tables(df)
    report["long_tables"] = {name: len(table) for name, table in long_tables.items()}

    # Processed outputs.
    out = df.copy()
    out["date_added"] = out["date_added"].dt.strftime("%Y-%m-%d")
    write_csv(PROCESSED / "netflix_clean.csv", out)
    for name, table in long_tables.items():
        write_csv(PROCESSED / f"{name}.csv", table)
    write_json(PROCESSED / "cleaning_report.json", report)

    # Site datasets.
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    for name, data in aggregate.build_all(df, long_tables).items():
        write_json(SITE_DATA / f"{name}.json", data)
    shutil.copyfile(PROCESSED / "cleaning_report.json", SITE_DATA / "cleaning_report.json")

    log.info("Wrote processed data to %s and site data to %s",
             PROCESSED.relative_to(ROOT), SITE_DATA.relative_to(ROOT))


if __name__ == "__main__":
    main()
