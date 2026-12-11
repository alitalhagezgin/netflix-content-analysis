"""Cleaning steps for the Kaggle "Netflix Movies and TV Shows" dataset.

Every step is a pure function: it takes a DataFrame, never mutates it, and
returns ``(new_df, info)`` where ``info`` is a JSON-serialisable dict that
describes what the step changed. ``build_data.py`` chains the steps and turns
the ``info`` dicts into ``cleaning_report.json``.
"""

from __future__ import annotations

import logging

import pandas as pd

log = logging.getLogger(__name__)

DATE_FORMAT = "%B %d, %Y"

# A duration such as "74 min" or "3 Seasons".
DURATION_PATTERN = r"^(\d+)\s*(min|Seasons?)$"

# Rating -> audience group. TV-PG is not in the original brief; it is the TV
# counterpart of PG, so it sits with PG in "Kids" (see README).
AUDIENCE_GROUPS = {
    "TV-Y": "Kids",
    "TV-Y7": "Kids",
    "TV-Y7-FV": "Kids",
    "TV-G": "Kids",
    "G": "Kids",
    "PG": "Kids",
    "TV-PG": "Kids",
    "PG-13": "Teens",
    "TV-14": "Teens",
    "R": "Adults",
    "NC-17": "Adults",
    "TV-MA": "Adults",
    "NR": "Unrated",
    "UR": "Unrated",
}
UNRATED = "Unrated"
UNKNOWN = "Unknown"


def _is_text(series: pd.Series) -> bool:
    return series.dtype == object or isinstance(series.dtype, pd.StringDtype)


def _ids(df: pd.DataFrame, mask: pd.Series) -> list[str]:
    return df.loc[mask, "show_id"].astype(str).tolist()


# 1 --------------------------------------------------------------------------
def strip_and_dedupe(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Strip whitespace in every string column, turn empty strings into
    missing values and drop exact duplicate rows."""
    out = df.copy()
    stripped_cells: dict[str, int] = {}
    for col in out.columns:
        if not _is_text(out[col]):
            continue
        original = out[col]
        cleaned = original.str.strip()
        cleaned = cleaned.mask(cleaned == "")
        changed = int((original.notna() & (original != cleaned.fillna(""))).sum())
        if changed:
            stripped_cells[col] = changed
        out[col] = cleaned

    duplicated = out.duplicated(keep="first")
    out = out.loc[~duplicated].reset_index(drop=True)
    removed = int(duplicated.sum())
    log.info("Stripped %s cells; removed %d exact duplicates", stripped_cells, removed)
    return out, {
        "rows_fixed": sum(stripped_cells.values()),
        "duplicates_removed": removed,
        "stripped_cells_per_column": stripped_cells,
    }


# 2 --------------------------------------------------------------------------
def parse_date_added(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Parse ``date_added`` ("September 25, 2021") into a datetime. Missing or
    unparseable values become NaT. Adds ``year_added`` and ``month_added``."""
    out = df.copy()
    raw = out["date_added"].astype("string").str.strip()
    parsed = pd.to_datetime(raw, format=DATE_FORMAT, errors="coerce")

    missing = raw.isna()
    unparseable = raw.notna() & parsed.isna()
    if unparseable.any():
        log.warning(
            "Unparseable date_added for %s: %s",
            _ids(out, unparseable),
            raw[unparseable].tolist(),
        )

    out["date_added"] = parsed
    out["year_added"] = parsed.dt.year.astype("Int64")
    out["month_added"] = parsed.dt.month.astype("Int64")
    return out, {
        "rows_fixed": int(parsed.notna().sum()),
        "missing_dates": int(missing.sum()),
        "unparseable_dates": int(unparseable.sum()),
        "unparseable_show_ids": _ids(out, unparseable),
        "min_date": None if parsed.isna().all() else parsed.min().date().isoformat(),
        "max_date": None if parsed.isna().all() else parsed.max().date().isoformat(),
    }


# 3 --------------------------------------------------------------------------
def fix_misplaced_duration(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Some rows have the duration (e.g. "74 min") in the ``rating`` column.
    Move it to ``duration`` (only if ``duration`` is empty) and blank the
    rating."""
    out = df.copy()
    misplaced = out["rating"].astype("string").str.fullmatch(DURATION_PATTERN).fillna(False).astype(bool)
    duration_empty = out["duration"].isna()

    out["duration"] = out["duration"].mask(misplaced & duration_empty, out["rating"])
    out["rating"] = out["rating"].mask(misplaced)

    affected = _ids(out, misplaced)
    if affected:
        log.warning("Moved duration out of rating for show_ids: %s", affected)
    return out, {
        "rows_fixed": len(affected),
        "affected_show_ids": affected,
    }


# 4 --------------------------------------------------------------------------
def split_duration(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Split ``duration`` into ``duration_value`` (int) and ``duration_unit``
    ("min" or "season"). Movies must be in minutes, TV shows in seasons."""
    out = df.copy()
    duration = out["duration"].astype("string")
    parts = duration.str.extract(DURATION_PATTERN)

    bad_format = duration.notna() & parts[0].isna()
    if bad_format.any():
        raise ValueError(f"Unrecognised duration values: {duration[bad_format].unique().tolist()}")

    out["duration_value"] = pd.to_numeric(parts[0]).astype("Int64")
    out["duration_unit"] = parts[1].map(
        {"min": "min", "Season": "season", "Seasons": "season"}
    ).astype("string")

    expected = out["type"].map({"Movie": "min", "TV Show": "season"})
    has_unit = out["duration_unit"].notna()
    mismatch = has_unit & (out["duration_unit"] != expected)
    assert not mismatch.any(), (
        f"Duration unit does not match type for show_ids {_ids(out, mismatch)}"
    )

    return out, {
        "rows_fixed": int(has_unit.sum()),
        "missing_duration": int((~has_unit).sum()),
        "unit_counts": out["duration_unit"].value_counts().astype(int).to_dict(),
    }


# 5 --------------------------------------------------------------------------
def fill_unknown(
    df: pd.DataFrame, columns: tuple[str, ...] = ("director", "cast", "country")
) -> tuple[pd.DataFrame, dict]:
    """Do not impute people or places: fill missing values with "Unknown" and
    keep a ``has_<column>`` boolean so the gap stays visible."""
    out = df.copy()
    filled: dict[str, int] = {}
    for col in columns:
        present = out[col].notna()
        out[f"has_{col}"] = present.astype(bool)
        out[col] = out[col].fillna(UNKNOWN)
        filled[col] = int((~present).sum())
    return out, {
        "rows_fixed": sum(filled.values()),
        "filled_with_unknown": filled,
    }


# 6 --------------------------------------------------------------------------
def add_primary_country(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """``primary_country`` is the first non-empty country in the list. Some
    raw values start with a comma (", France, Algeria")."""
    out = df.copy()

    def first_country(value: str) -> str:
        for token in str(value).split(","):
            token = token.strip()
            if token:
                return token
        return UNKNOWN

    out["primary_country"] = out["country"].map(first_country, na_action="ignore").fillna(UNKNOWN)
    leading_empty = out["country"].astype("string").str.match(r"^\s*,").fillna(False).astype(bool)
    return out, {
        "rows_fixed": int(leading_empty.sum()),
        "leading_comma_show_ids": _ids(out, leading_empty),
        "unknown_primary_country": int((out["primary_country"] == UNKNOWN).sum()),
    }


# 7 --------------------------------------------------------------------------
def map_audience_group(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """Map ``rating`` to Kids / Teens / Adults / Unrated. Missing ratings are
    Unrated. Any rating not in ``AUDIENCE_GROUPS`` is an error, so new values
    in a future version of the dataset cannot slip through silently."""
    out = df.copy()
    rating = out["rating"]
    unmapped = rating.notna() & ~rating.isin(AUDIENCE_GROUPS.keys())
    if unmapped.any():
        raise ValueError(f"Ratings without an audience group: {sorted(rating[unmapped].unique())}")

    out["audience_group"] = rating.map(AUDIENCE_GROUPS).fillna(UNRATED).astype("string")
    return out, {
        "rows_fixed": int(rating.isna().sum()),
        "missing_rating_as_unrated": int(rating.isna().sum()),
        "group_counts": out["audience_group"].value_counts().astype(int).to_dict(),
    }


# 8 --------------------------------------------------------------------------
def add_lag_years(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    """``lag_years`` = year_added - release_year. Negative lags (added before
    release) are kept but flagged with ``lag_is_error``."""
    out = df.copy()
    lag = out["year_added"].astype("Int64") - out["release_year"].astype("Int64")
    out["lag_years"] = lag
    out["lag_is_error"] = (lag < 0).fillna(False).astype(bool)
    errors = _ids(out, out["lag_is_error"])
    if errors:
        log.warning("Negative lag_years (added before release) for show_ids: %s", errors)
    return out, {
        "rows_fixed": 0,
        "negative_lag_rows": len(errors),
        "negative_lag_show_ids": errors,
        "missing_lag": int(lag.isna().sum()),
    }


# 9 --------------------------------------------------------------------------
def explode_list_column(df: pd.DataFrame, column: str, name: str) -> pd.DataFrame:
    """Turn a comma-separated column into a long table ``(show_id, name)``.
    Empty tokens and the "Unknown" placeholder are dropped."""
    long = df[["show_id", column]].copy()
    long[name] = long[column].astype("string").str.split(",")
    long = long.explode(name)[["show_id", name]]
    long[name] = long[name].str.strip()
    long = long[long[name].notna() & (long[name] != "") & (long[name] != UNKNOWN)]
    return long.drop_duplicates().reset_index(drop=True)


def build_long_tables(df: pd.DataFrame) -> dict[str, pd.DataFrame]:
    return {
        "titles_genres": explode_list_column(df, "listed_in", "genre"),
        "titles_countries": explode_list_column(df, "country", "country"),
        "titles_directors": explode_list_column(df, "director", "director"),
    }


# Ordered pipeline used by build_data.py: (name, description, function).
STEPS = [
    ("strip_and_dedupe", "Strip whitespace in text columns; drop exact duplicate rows", strip_and_dedupe),
    ("parse_date_added", "Parse date_added; derive year_added and month_added", parse_date_added),
    ("fix_misplaced_duration", "Move durations found in rating (e.g. '74 min') into duration", fix_misplaced_duration),
    ("split_duration", "Split duration into duration_value and duration_unit", split_duration),
    ("fill_unknown", "Fill missing director/cast/country with 'Unknown' and add has_* flags", fill_unknown),
    ("add_primary_country", "Take the first listed country as primary_country", add_primary_country),
    ("map_audience_group", "Map rating to Kids / Teens / Adults / Unrated", map_audience_group),
    ("add_lag_years", "lag_years = year_added - release_year; flag negatives", add_lag_years),
]
