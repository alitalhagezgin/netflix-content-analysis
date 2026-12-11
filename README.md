# netflix-content-analysis

This project cleans the messy Kaggle "Netflix Movies and TV Shows" dataset (8,807 titles) with tested pandas code and shows what Netflix added to its catalog from 2016 to 2021 on a static, single-page site. Python scripts clean the raw CSV in eight small, tested steps, record what each step changed in a cleaning report, and write small JSON datasets. A React + Recharts site turns those datasets into a scrollable story. Each takeaway on the page is computed from the data, and a Type filter (All / Movies / TV Shows) applies where it makes sense. GitHub Actions deploys the site to GitHub Pages; there is no backend.

**Live demo:** https://alitalhagezgin.github.io/netflix-content-analysis/

[![Screenshot of the site: intro, stat tiles, type filter and the additions-per-year chart](docs/screenshot.png)](https://alitalhagezgin.github.io/netflix-content-analysis/)

## Key findings

- **Additions grew more than fourfold, from 429 titles in 2016 to a peak of 2,016 in 2019.** The data ends on September 25, 2021. Up to that date, 2021 had 1,498 additions, 10% more than the same period of 2020 (1,363).
- **TV shows made up 41% of additions in 2016.** Their share fell to 25% in 2018, while movie additions grew fastest, and recovered to 34% in 2021.
- **Most additions come from outside the US.** The US is the primary country for 40% of titles with a known country (3,211), and India is second (1,008). Non-US titles were 56% of 2016 additions, peaked at 67% in 2018, and were 53% in 2021.
- **TV shows arrive fresher than movies.** 52% of TV shows were added in the year they were released, against 30% of movies; 18% of movies were more than 10 years old when added, against 5% of TV shows.
- **Directors are missing for 91% of TV shows but only 3% of movies.** Series usually credit directors per episode, so a missing director is mostly about the format rather than bad data. That is why missing directors are labelled, not imputed.

## Cleaning decisions

Each step is a pure function in [analysis/clean.py](analysis/clean.py) with unit tests in [analysis/tests/test_clean.py](analysis/tests/test_clean.py). The raw file is read only and is never modified.

| # | Step | Decision and why |
|---|------|------------------|
| 1 | Strip whitespace, drop exact duplicates | 88 `date_added` values had leading spaces, which would break date parsing. There are no exact duplicates (0 removed), but the step stays in so a future version of the file can't add them silently. |
| 2 | Parse `date_added` | Strict format `%B %d, %Y`. The 10 missing dates stay `NaT` rather than being guessed, and unparseable values are counted (0 after stripping). Adds `year_added` and `month_added`. |
| 3 | Misplaced durations | Three Louis C.K. specials (`s5542`, `s5795`, `s5814`) had their runtime (e.g. "74 min") in `rating` and an empty `duration`. The value is moved to `duration`, and `rating` becomes missing because the true rating is unknown. |
| 4 | Split `duration` | `duration_value` (int) plus `duration_unit` (`min` or `season`). The raw data has both "Season" and "Seasons", and both map to `season`. The step asserts that every movie is in minutes and every TV show in seasons. |
| 5 | Director, cast, country | No imputation: a wrong director is worse than none. Missing values become "Unknown", and `has_director`, `has_cast` and `has_country` flags keep the gap visible. |
| 6 | `primary_country` | The first non-empty country in the list. Two raw values start with a comma (", France, Algeria"), so taking the first token naively would give an empty string. |
| 7 | `audience_group` | Kids: TV-Y, TV-Y7, TV-Y7-FV, TV-G, G, PG, **TV-PG** · Teens: PG-13, TV-14 · Adults: R, NC-17, TV-MA · Unrated: NR, UR, missing. **TV-PG (863 titles) was not in the original mapping.** It is the TV counterpart of PG, so it goes in Kids with PG. Any rating that isn't mapped raises an error instead of being skipped silently. |
| 8 | `lag_years` | `year_added − release_year`. 14 titles have a negative lag (added before their release year). They are kept but flagged with `lag_is_error` and left out of the age chart. |
| 9 | Long tables | `titles_genres`, `titles_countries` and `titles_directors` hold one row per (show_id, value). Empty tokens and the "Unknown" placeholder are dropped. |

**Year coverage.** Year-based charts use only years with at least 100 additions, which is 2016–2021 (8,659 of 8,807 titles). Earlier years have between 1 and 82 additions each, too few for shares to mean much. 2021 is a partial year and is marked `2021*` on every chart.

[data/processed/cleaning_report.json](data/processed/cleaning_report.json) records rows before and after, values fixed, and missing values per column before and after each step. The site renders it in the Data cleaning section.

## How to run

Requires Python 3.11+ and Node.js 20.19+ (or 22.12+).

```bash
# 1. Python environment
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate
pip install -r requirements.txt

# 2. Tests
pytest

# 3. Regenerate everything (processed CSVs, cleaning report, site JSON)
python analysis/build_data.py

# 4. Site
cd site
npm install
npm run dev      # local dev server
npm run build    # static build in site/dist
```

The raw file must be at `data/raw/netflix_titles.csv`. It is included in the repo, but you can also download it from [Kaggle](https://www.kaggle.com/datasets/shivamb/netflix-shows).

## Repository layout

```
analysis/
  clean.py          # one pure function per cleaning step
  aggregate.py      # chart datasets
  build_data.py     # entry point: cleaning + aggregation, writes outputs
  tests/test_clean.py
data/
  raw/              # netflix_titles.csv (never modified)
  processed/        # netflix_clean.csv, long tables, cleaning_report.json
site/               # React + Vite + Recharts; reads site/public/data/*.json
.github/workflows/deploy.yml   # pytest, data check, build, deploy to Pages
```

On every push to `main` or `master`, CI runs the tests, rebuilds the data and fails if it differs from the committed files. It then builds the site and deploys it to GitHub Pages.

---

Not affiliated with Netflix. Data: Kaggle (Shivam Bansal), CC0.
