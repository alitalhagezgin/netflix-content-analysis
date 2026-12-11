"""Unit tests for analysis/clean.py using small hand-made DataFrames."""

import numpy as np
import pandas as pd
import pytest

import clean


def make_df(**overrides):
    """A tiny, valid two-row frame; override columns per test."""
    base = {
        "show_id": ["s1", "s2"],
        "type": ["Movie", "TV Show"],
        "title": ["A", "B"],
        "director": ["Dir One", np.nan],
        "cast": ["Actor A, Actor B", np.nan],
        "country": ["United States", np.nan],
        "date_added": ["September 25, 2021", "January 1, 2020"],
        "release_year": [2020, 2019],
        "rating": ["PG-13", "TV-MA"],
        "duration": ["90 min", "2 Seasons"],
        "listed_in": ["Dramas, Comedies", "TV Dramas"],
        "description": ["x", "y"],
    }
    base.update(overrides)
    return pd.DataFrame(base)


# 1 strip_and_dedupe ---------------------------------------------------------
def test_strip_and_dedupe_strips_and_drops_exact_duplicates():
    df = pd.DataFrame(
        {
            "show_id": ["s1", "s1", "s2"],
            "title": ["  Title ", "Title", "Other"],
            "rating": ["TV-MA", "TV-MA", "   "],
            "release_year": [2020, 2020, 2019],
        }
    )
    out, info = clean.strip_and_dedupe(df)

    # After stripping, the first two rows are identical -> one is removed.
    assert len(out) == 2
    assert info["duplicates_removed"] == 1
    assert out["title"].tolist() == ["Title", "Other"]
    # Whitespace-only becomes missing.
    assert pd.isna(out.loc[1, "rating"])
    assert info["stripped_cells_per_column"] == {"title": 1, "rating": 1}
    # Input is not mutated.
    assert df.loc[0, "title"] == "  Title "


def test_strip_and_dedupe_keeps_rows_that_differ():
    df = make_df()
    out, info = clean.strip_and_dedupe(df)
    assert len(out) == 2
    assert info["duplicates_removed"] == 0


# 2 parse_date_added ---------------------------------------------------------
def test_parse_date_added_handles_whitespace_missing_and_bad_dates():
    df = make_df(
        show_id=["s1", "s2", "s3", "s4"],
        type=["Movie"] * 4,
        date_added=[" August 4, 2017", np.nan, "not a date", "2021-09-25"],
        release_year=[2017] * 4,
        **{k: ["x"] * 4 for k in ["title", "director", "cast", "country", "rating",
                                   "duration", "listed_in", "description"]},
    )
    out, info = clean.parse_date_added(df)

    assert out.loc[0, "date_added"] == pd.Timestamp("2017-08-04")
    assert out.loc[0, "year_added"] == 2017
    assert out.loc[0, "month_added"] == 8
    assert out["date_added"].iloc[1:].isna().all()
    assert out["year_added"].iloc[1:].isna().all()
    assert info["missing_dates"] == 1
    assert info["unparseable_dates"] == 2
    assert info["unparseable_show_ids"] == ["s3", "s4"]
    assert str(out["year_added"].dtype) == "Int64"


# 3 fix_misplaced_duration ---------------------------------------------------
def test_fix_misplaced_duration_moves_value_and_clears_rating():
    df = make_df(rating=["74 min", "TV-MA"], duration=[np.nan, "2 Seasons"])
    out, info = clean.fix_misplaced_duration(df)

    assert out.loc[0, "duration"] == "74 min"
    assert pd.isna(out.loc[0, "rating"])
    assert out.loc[1, "rating"] == "TV-MA"
    assert info["affected_show_ids"] == ["s1"]
    assert info["rows_fixed"] == 1


def test_fix_misplaced_duration_does_not_overwrite_existing_duration():
    df = make_df(rating=["74 min", "TV-MA"], duration=["80 min", "2 Seasons"])
    out, _ = clean.fix_misplaced_duration(df)
    assert out.loc[0, "duration"] == "80 min"
    assert pd.isna(out.loc[0, "rating"])


def test_fix_misplaced_duration_leaves_clean_data_alone():
    df = make_df()
    out, info = clean.fix_misplaced_duration(df)
    pd.testing.assert_frame_equal(out, df)
    assert info["affected_show_ids"] == []


# 4 split_duration -----------------------------------------------------------
def test_split_duration_value_and_unit():
    df = make_df(
        show_id=["s1", "s2", "s3"],
        type=["Movie", "TV Show", "TV Show"],
        duration=["90 min", "1 Season", "3 Seasons"],
        **{k: ["x"] * 3 for k in ["title", "director", "cast", "country", "date_added",
                                   "rating", "listed_in", "description"]},
        release_year=[2020] * 3,
    )
    out, info = clean.split_duration(df)
    assert out["duration_value"].tolist() == [90, 1, 3]
    assert out["duration_unit"].tolist() == ["min", "season", "season"]
    assert info["unit_counts"] == {"season": 2, "min": 1}


def test_split_duration_keeps_missing_as_na():
    df = make_df(duration=[np.nan, "2 Seasons"])
    out, info = clean.split_duration(df)
    assert pd.isna(out.loc[0, "duration_value"])
    assert pd.isna(out.loc[0, "duration_unit"])
    assert info["missing_duration"] == 1


def test_split_duration_asserts_unit_matches_type():
    df = make_df(duration=["2 Seasons", "2 Seasons"])  # a Movie measured in seasons
    with pytest.raises(AssertionError):
        clean.split_duration(df)


def test_split_duration_rejects_unknown_format():
    df = make_df(duration=["1h 30m", "2 Seasons"])
    with pytest.raises(ValueError):
        clean.split_duration(df)


# 5 fill_unknown -------------------------------------------------------------
def test_fill_unknown_fills_and_flags():
    df = make_df()
    out, info = clean.fill_unknown(df)

    assert out["director"].tolist() == ["Dir One", "Unknown"]
    assert out["has_director"].tolist() == [True, False]
    assert out["cast"].tolist() == ["Actor A, Actor B", "Unknown"]
    assert out["has_cast"].tolist() == [True, False]
    assert out["country"].tolist() == ["United States", "Unknown"]
    assert out["has_country"].tolist() == [True, False]
    assert info["filled_with_unknown"] == {"director": 1, "cast": 1, "country": 1}
    assert df["director"].isna().sum() == 1  # input untouched


# 6 add_primary_country ------------------------------------------------------
def test_add_primary_country_takes_first_non_empty():
    df = make_df(
        show_id=["s1", "s2", "s3", "s4"],
        country=["India, United States", ", France, Algeria", "Unknown", "Japan,"],
        **{k: ["x"] * 4 for k in ["type", "title", "director", "cast", "date_added",
                                   "rating", "duration", "listed_in", "description"]},
        release_year=[2020] * 4,
    )
    out, info = clean.add_primary_country(df)
    assert out["primary_country"].tolist() == ["India", "France", "Unknown", "Japan"]
    assert info["leading_comma_show_ids"] == ["s2"]
    assert info["unknown_primary_country"] == 1


# 7 map_audience_group -------------------------------------------------------
def test_map_audience_group_covers_all_groups():
    ratings = ["TV-Y", "PG", "TV-PG", "PG-13", "TV-14", "R", "TV-MA", "NR", "UR", np.nan]
    n = len(ratings)
    df = pd.DataFrame({"show_id": [f"s{i}" for i in range(n)], "rating": ratings})
    out, info = clean.map_audience_group(df)
    assert out["audience_group"].tolist() == [
        "Kids", "Kids", "Kids", "Teens", "Teens", "Adults", "Adults",
        "Unrated", "Unrated", "Unrated",
    ]
    assert info["missing_rating_as_unrated"] == 1


def test_map_audience_group_rejects_unknown_rating():
    df = pd.DataFrame({"show_id": ["s1"], "rating": ["XYZ"]})
    with pytest.raises(ValueError):
        clean.map_audience_group(df)


# 8 add_lag_years ------------------------------------------------------------
def test_add_lag_years_flags_negative_lag():
    df = pd.DataFrame(
        {
            "show_id": ["s1", "s2", "s3"],
            "year_added": pd.array([2020, 2018, pd.NA], dtype="Int64"),
            "release_year": [2015, 2019, 2010],
        }
    )
    out, info = clean.add_lag_years(df)
    assert out["lag_years"].tolist()[:2] == [5, -1]
    assert pd.isna(out.loc[2, "lag_years"])
    assert out["lag_is_error"].tolist() == [False, True, False]
    assert info["negative_lag_show_ids"] == ["s2"]
    assert info["missing_lag"] == 1


# 9 long tables --------------------------------------------------------------
def test_explode_list_column_splits_strips_and_drops_unknown():
    df = pd.DataFrame(
        {
            "show_id": ["s1", "s2", "s3"],
            "country": ["India, United States", ", France,", "Unknown"],
        }
    )
    long = clean.explode_list_column(df, "country", "country")
    assert long.values.tolist() == [
        ["s1", "India"],
        ["s1", "United States"],
        ["s2", "France"],
    ]


def test_build_long_tables_names_and_columns():
    df, _ = clean.fill_unknown(make_df())
    tables = clean.build_long_tables(df)
    assert list(tables["titles_genres"].columns) == ["show_id", "genre"]
    assert list(tables["titles_directors"].columns) == ["show_id", "director"]
    assert tables["titles_genres"]["genre"].tolist() == ["Dramas", "Comedies", "TV Dramas"]
    assert tables["titles_directors"]["director"].tolist() == ["Dir One"]
