"""Chart datasets for the site, built from the cleaned DataFrame.

Every function returns plain JSON-serialisable Python objects (dicts, lists,
ints, floats, strings). Year-based charts only use years with at least
``MIN_TITLES_PER_YEAR`` additions; the last year of the dataset is partial
and is flagged with ``partial: true``.
"""

from __future__ import annotations

import pandas as pd

MIN_TITLES_PER_YEAR = 100
TYPES = ("Movie", "TV Show")
# Filter keys used by the site: "All", "Movie", "TV Show".
FILTERS = ("All",) + TYPES
AUDIENCE_ORDER = ["Kids", "Teens", "Adults", "Unrated"]
UNKNOWN = "Unknown"


def _subset(df: pd.DataFrame, key: str) -> pd.DataFrame:
    return df if key == "All" else df[df["type"] == key]


def _share(part: int, whole: int) -> float | None:
    return round(part / whole, 4) if whole else None


# Dataset window -------------------------------------------------------------
def year_window(df: pd.DataFrame) -> dict:
    """Years with enough additions, and whether the last one is partial."""
    dated = df[df["date_added"].notna()]
    per_year = dated["year_added"].value_counts().sort_index()
    years = [int(y) for y, n in per_year.items() if n >= MIN_TITLES_PER_YEAR]
    years = list(range(min(years), max(years) + 1))  # keep the axis contiguous

    last_date = dated["date_added"].max()
    partial_year = int(last_date.year) if (last_date.month, last_date.day) != (12, 31) else None
    return {
        "years": years,
        "partial_year": partial_year,
        "first_date": dated["date_added"].min().date().isoformat(),
        "last_date": last_date.date().isoformat(),
        "min_titles_per_year": MIN_TITLES_PER_YEAR,
        "titles_total": int(len(df)),
        "titles_by_type": {t: int((df["type"] == t).sum()) for t in TYPES},
        "titles_in_window": int(dated["year_added"].isin(years).sum()),
        "titles_before_window": int((dated["year_added"] < years[0]).sum()),
        "titles_without_date": int(df["date_added"].isna().sum()),
    }


def _in_window(df: pd.DataFrame, window: dict) -> pd.DataFrame:
    return df[df["year_added"].isin(window["years"])]


def _year_row(year: int, window: dict) -> dict:
    year = int(year)
    return {"year": year, "partial": bool(year == window["partial_year"])}


# 1 Additions by year and type ----------------------------------------------
def additions_by_year_type(df: pd.DataFrame, window: dict) -> dict:
    w = _in_window(df, window)
    counts = pd.crosstab(w["year_added"], w["type"]).reindex(window["years"], fill_value=0)
    rows = []
    for year, r in counts.iterrows():
        row = _year_row(year, window)
        row.update({t: int(r.get(t, 0)) for t in TYPES})
        row["All"] = int(sum(row[t] for t in TYPES))
        rows.append(row)

    # Fair comparison for the partial year: same calendar window a year earlier.
    same_period = None
    if window["partial_year"]:
        cutoff = pd.Timestamp(window["last_date"])
        prev_cutoff = cutoff - pd.DateOffset(years=1)

        def ytd(year: int, until: pd.Timestamp) -> dict:
            sel = df[(df["year_added"] == year) & (df["date_added"] <= until)]
            out = {t: int((sel["type"] == t).sum()) for t in TYPES}
            out["All"] = int(len(sel))
            return out

        same_period = {
            "through": cutoff.strftime("%B %d").replace(" 0", " "),
            "current_year": window["partial_year"],
            "current": ytd(window["partial_year"], cutoff),
            "previous_year": window["partial_year"] - 1,
            "previous": ytd(window["partial_year"] - 1, prev_cutoff),
        }
    return {"rows": rows, "same_period": same_period}


# 2 TV share by year --------------------------------------------------------
def tv_share_by_year(df: pd.DataFrame, window: dict) -> list[dict]:
    rows = []
    for r in additions_by_year_type(df, window)["rows"]:
        rows.append(
            {
                "year": r["year"],
                "partial": r["partial"],
                "tv": r["TV Show"],
                "total": r["All"],
                "tv_share": _share(r["TV Show"], r["All"]),
            }
        )
    return rows


# 3 Heatmap: year x month ---------------------------------------------------
def additions_heatmap(df: pd.DataFrame, window: dict) -> dict:
    w = _in_window(df, window)
    last = pd.Timestamp(window["last_date"])
    cells = []
    for year in window["years"]:
        for month in range(1, 13):
            sel = w[(w["year_added"] == year) & (w["month_added"] == month)]
            cell = {"year": year, "month": month}
            cell.update({t: int((sel["type"] == t).sum()) for t in TYPES})
            cell["All"] = int(len(sel))
            # Months after the last date in the dataset have no data at all.
            cell["no_data"] = (year, month) > (last.year, last.month)
            cell["partial"] = (year, month) == (last.year, last.month)
            cells.append(cell)
    return {"years": window["years"], "cells": cells}


# 4 Top genres by year ------------------------------------------------------
def top_genres_by_year(df: pd.DataFrame, genres: pd.DataFrame, window: dict, top_n: int = 8) -> dict:
    meta = df[["show_id", "type", "year_added"]]
    long = genres.merge(meta, on="show_id")
    out = {}
    for key in FILTERS:
        sub = _subset(long, key)
        totals = sub["genre"].value_counts().head(top_n)
        top = totals.index.tolist()
        titles_per_year = _subset(df, key)["year_added"].value_counts()
        w = sub[sub["year_added"].isin(window["years"]) & sub["genre"].isin(top)]
        counts = pd.crosstab(w["year_added"], w["genre"]).reindex(
            index=window["years"], columns=top, fill_value=0
        )
        rows = []
        for year, r in counts.iterrows():
            row = _year_row(year, window)
            row["titles"] = int(titles_per_year.get(year, 0))
            row.update({g: int(r[g]) for g in top})
            rows.append(row)
        out[key] = {
            "genres": top,
            "totals": {g: int(n) for g, n in totals.items()},
            "titles_total": int(len(_subset(df, key))),
            "rows": rows,
        }
    return out


# 5 Countries ----------------------------------------------------------------
def countries(df: pd.DataFrame, window: dict, top_n: int = 15) -> dict:
    out = {}
    for key in FILTERS:
        sub = _subset(df, key)
        known = sub[sub["primary_country"] != UNKNOWN]
        top = known["primary_country"].value_counts().head(top_n)

        w = _in_window(known, window)
        share_rows = []
        for year in window["years"]:
            y = w[w["year_added"] == year]
            non_us = int((y["primary_country"] != "United States").sum())
            row = _year_row(year, window)
            row.update({"known": int(len(y)), "non_us": non_us, "non_us_share": _share(non_us, len(y))})
            share_rows.append(row)

        out[key] = {
            "top": [{"country": c, "count": int(n), "share": _share(int(n), len(known))} for c, n in top.items()],
            "known_titles": int(len(known)),
            "unknown_titles": int(len(sub) - len(known)),
            "non_us_share_by_year": share_rows,
        }
    return out


# 6 Lag distribution --------------------------------------------------------
LAG_BINS = [(0, 0, "Same year"), (1, 1, "1 yr"), (2, 2, "2 yrs"), (3, 5, "3–5 yrs"),
            (6, 10, "6–10 yrs"), (11, 20, "11–20 yrs"), (21, 10_000, "21+ yrs")]


def lag_distribution(df: pd.DataFrame) -> dict:
    valid = df[df["lag_years"].notna() & ~df["lag_is_error"]]
    bins = []
    for lo, hi, label in LAG_BINS:
        in_bin = valid[(valid["lag_years"] >= lo) & (valid["lag_years"] <= hi)]
        row = {"bin": label}
        for t in TYPES:
            n = int((in_bin["type"] == t).sum())
            row[t] = n
            row[f"{t}_share"] = _share(n, int((valid["type"] == t).sum()))
        bins.append(row)

    stats = {}
    for key in FILTERS:
        lag = _subset(valid, key)["lag_years"].astype(float)
        stats[key] = {
            "n": int(len(lag)),
            "median": float(lag.median()),
            "mean": round(float(lag.mean()), 2),
            "same_year_share": _share(int((lag == 0).sum()), len(lag)),
            "over_10_share": _share(int((lag > 10).sum()), len(lag)),
        }
    return {
        "bins": bins,
        "stats": stats,
        "excluded_negative": int(df["lag_is_error"].sum()),
        "excluded_missing": int(df["lag_years"].isna().sum()),
    }


# 7 Duration -----------------------------------------------------------------
def movie_duration(df: pd.DataFrame, step: int = 10, cap: int = 180) -> dict:
    movies = df[(df["type"] == "Movie") & df["duration_value"].notna()]["duration_value"].astype(int)
    minutes = []
    for lo in range(0, cap, step):
        n = int(((movies >= lo) & (movies < lo + step)).sum())
        minutes.append({"bin": f"{lo}–{lo + step - 1}", "start": lo, "count": n})
    minutes.append({"bin": f"{cap}+", "start": cap, "count": int((movies >= cap).sum())})

    shows = df[(df["type"] == "TV Show") & df["duration_value"].notna()]["duration_value"].astype(int)
    seasons = [{"bin": str(s), "count": int((shows == s).sum())} for s in range(1, 10)]
    seasons.append({"bin": "10+", "count": int((shows >= 10).sum())})

    return {
        "minutes": minutes,
        "minutes_stats": {
            "n": int(len(movies)),
            "median": float(movies.median()),
            "p25": float(movies.quantile(0.25)),
            "p75": float(movies.quantile(0.75)),
            "share_80_to_120": _share(int(movies.between(80, 120).sum()), len(movies)),
            "max": int(movies.max()),
        },
        "seasons": seasons,
        "seasons_stats": {
            "n": int(len(shows)),
            "median": float(shows.median()),
            "one_season_share": _share(int((shows == 1).sum()), len(shows)),
            "three_plus_share": _share(int((shows >= 3).sum()), len(shows)),
        },
    }


# 8 Audience mix -------------------------------------------------------------
def audience_mix_by_year(df: pd.DataFrame, window: dict) -> dict:
    w = _in_window(df, window)
    out = {}
    for key in FILTERS:
        sub = _subset(w, key)
        counts = pd.crosstab(sub["year_added"], sub["audience_group"]).reindex(
            index=window["years"], columns=AUDIENCE_ORDER, fill_value=0
        )
        rows = []
        for year, r in counts.iterrows():
            row = _year_row(year, window)
            total = int(r.sum())
            row["total"] = total
            for g in AUDIENCE_ORDER:
                row[g] = int(r[g])
                row[f"{g}_share"] = _share(int(r[g]), total)
            rows.append(row)
        out[key] = rows
    return {"groups": AUDIENCE_ORDER, "by_type": out}


# 9 Director missing rate ----------------------------------------------------
def director_missing_rate(df: pd.DataFrame) -> list[dict]:
    rows = []
    for key in FILTERS:
        sub = _subset(df, key)
        missing = int((~sub["has_director"]).sum())
        rows.append({"type": key, "total": int(len(sub)), "missing": missing,
                     "rate": _share(missing, len(sub))})
    return rows


def build_all(df: pd.DataFrame, long_tables: dict[str, pd.DataFrame]) -> dict[str, object]:
    """All site datasets, keyed by output file name (without .json)."""
    window = year_window(df)
    return {
        "meta": window,
        "additions_by_year_type": additions_by_year_type(df, window),
        "tv_share_by_year": tv_share_by_year(df, window),
        "additions_heatmap": additions_heatmap(df, window),
        "top_genres_by_year": top_genres_by_year(df, long_tables["titles_genres"], window),
        "countries": countries(df, window),
        "lag_distribution": lag_distribution(df),
        "movie_duration": movie_duration(df),
        "audience_mix_by_year": audience_mix_by_year(df, window),
        "director_missing_rate": director_missing_rate(df),
    }
