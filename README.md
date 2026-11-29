# mugged.fit

A rent checker for Melbourne share-house rooms. Enter a room's details and its weekly rent, and it tells you whether you're being **mugged**, the price is a **fit**, or you've found a **bargain**.

Live at **[mugged.fit](https://mugged.fit)**.

## Who made what

| Part | Made by |
|---|---|
| Data collection, hand-checking and the econometric model (`Functions/fit_rent_model.ipynb`) | Trishaan Agarwal |
| Power BI dashboard (`dashboard/`) | Trishaan Agarwal |
| Website (`website/`) | Built with Claude Code |

## 1. The data

This repo holds the cleaned data behind the model and dashboard (section 7), not the collection scripts or the raw scraped listings.

**In total: 1,163 rooms** = 1,104 training rooms + 59 test rooms. The dashboard's room count and median ($325) use all 1,163; the model is trained on the 1,104.

**Training set:** 1,104 rooms in 36 Melbourne suburbs, collected automatically from Flatmates search-result cards in November 2026. `model_cards.py` writes `final/card_rooms.csv` and the notebook reads that file.

**Test set:** 59 rooms checked by hand with the bookmarklet. 68 rooms were checked and 59 were usable. These rooms are never used in training.

**Suburbs not covered:** the plan was 40 suburbs. Four were dropped because each had fewer than 5 Flatmates rooms:

- East Melbourne
- Carlton North
- Fitzroy North
- Albert Park

**Bills and furnished labels** come from Flatmates' own search filters (`collect_filters.py`). The search caps were hit, so only about 23 of the 40 suburbs got labels. Rooms in the other suburbs are marked "unknown".

**Accuracy of the card data**, checked against the hand-checked pages:

| Field | Matched |
|---|---|
| Rent | 29 of 30 |
| Bills | 20 of 21 |
| Furnished | 23 of 23 |

**Why search cards and not full listing pages:** Flatmates returned HTTP 429 errors (too many requests) when the scraper opened detail pages, so the scraper was stopped there.

### How the data was collected

In short: **training data was collected automatically by a scraper; the 59 test rooms were checked by hand.**

The data was collected for non-commercial research only: this is a student project, nothing is sold, and no contact or personal details were kept.

**Who did what:**

- **Trishaan Agarwal** set the research design: the 40 suburbs, every variable and how it is defined, the classification rules (what counts as a private room, when bills count as included, what to exclude), and which listings were good enough to keep. Trishaan hand-checked the test rooms in their own browser and also tried browser AI agents for gathering listings (see below).
- **Claude Code** ran the Apify scrapers (`collect.py`), one per source: Flatmates, realestate.com.au, Facebook Marketplace and Gumtree. Contact, seller and agent fields were stripped before anything was saved, and every source was mapped to one shared schema. Claude Code also built the bookmarklet (`Data Collection/bookmarklet/`) used for hand-checking: it reads the data embedded in each Flatmates listing page and asks only for what has to be judged from the photos.

When Flatmates pushed back with HTTP 429 errors, scraping was stopped instead of being pushed harder. Only the Flatmates room data went into the final model.

**No AI-agent data is in the final dataset.** One browser AI agent run invented listings (made-up IDs, suburbs and rents), so all of that agent's work was thrown out, a guard was added so only listings that exist in the scraped data can be loaded, and the hand-checking was redone with the bookmarklet.

## 2. The model

`Functions/fit_rent_model.ipynb` uses pandas and statsmodels only.

```
log(rent) ~ suburb + bathroom + bills + furnished + shared_room + student + beds + baths + occupants
```

- **Ordinary least squares on log rent.** Because rent is logged, each feature changes rent by a percentage rather than a fixed dollar amount.
- **Robust (HC3) standard errors.** The error bars don't assume every room is equally predictable.
- **R² 0.557** (adjusted 0.538).
- **Comparison levels.** Bathroom effects are measured against an ensuite. Bills are measured against "not included" and furnished against "unfurnished". The baseline suburb is Abbotsford (first alphabetically).
- **Rank warning.** statsmodels warns that 47 constraints have rank 46, meaning two columns overlap. The likely cause is the "unknown" bills and "unknown" furnished labels, which come from the same unlabelled suburbs. This hasn't been confirmed. Predictions are not affected.

### Statistical summary

| Statistic | Value |
|---|---|
| Estimator | Ordinary least squares, log-linear (log of weekly rent) |
| Training observations | n = 1,104 |
| Parameters | 48 (46 model degrees of freedom, 1,057 residual) |
| R² / adjusted R² | 0.557 / 0.538 |
| F-statistic | 31.96 (p < 0.001) |
| Log-likelihood | 253.95 |
| AIC / BIC | −413.9 / −178.6 |
| Residual standard error (log scale) | 0.197, about ±20% around the prediction |
| Standard errors | HC3 (heteroskedasticity-consistent) |

**Reading the coefficients.** On a log scale a coefficient β changes rent by 100 × (e^β − 1) %. For example β = −0.329 for a shared room is −28.1%.

**Predictions are medians.** The model predicts the mean of log rent; turning it back with e^x gives the median rent of similar rooms, not the mean. No smearing correction is applied, so the "expected rent" on the site is a typical (median) price.

**Suburb effects.** Suburbs enter as fixed effects (35 dummies against Abbotsford). Only 7 of the 35 differ from Abbotsford at the 5% level, so most suburb gaps are not statistically distinguishable from each other on their own.

## 3. Results

### Effects on rent

95% confidence intervals use HC3 standard errors.

| Feature | Change in rent | 95% CI | p-value |
|---|---|---|---|
| Furnished | +8.1% | +1.8% to +14.7% | 0.011 |
| Bills included | +5.5% | +2.0% to +9.1% | 0.002 |
| Each extra bathroom in the place | +3.9% | +1.1% to +6.8% | 0.006 |
| Student accommodation | +3.8% | −1.7% to +9.6% | 0.18 |
| Each extra person living there | −0.8% | −2.3% to +0.8% | 0.32 |
| Each extra bedroom in the place | −3.6% | −5.4% to −1.7% | < 0.001 |
| Own bathroom (vs ensuite) | −5.4% | −9.4% to −1.3% | 0.011 |
| Shared bathroom (vs ensuite) | −17.4% | −21.1% to −13.6% | < 0.001 |
| Bathroom not stated | −25.3% | −28.3% to −22.3% | < 0.001 |
| Shared room | −28.1% | −31.1% to −24.9% | < 0.001 |

Student accommodation and household size are not significant at the 5% level.

**Where "student accommodation" comes from:** it wasn't collected by hand. Every Flatmates search card is headed with one of five room types (private room with ensuite, own bathroom or shared bathroom; shared room; student accommodation), and `student` is 1 when the card says "Student accommodation". 58 of the 1,104 training rooms are student accommodation, mostly near universities (North Melbourne, Carlton, Clayton, Burwood). None of the 59 hand-checked test rooms are, so this effect is untested out of sample.

The "unknown" bills and furnished levels (not shown) have very wide intervals because the two overlap almost completely, which is the rank warning above.

The same standard room is predicted at $360 a week in Southbank and $244 a week in Preston.

### Out-of-sample test on the 59 hand-checked rooms

The test rooms were held out of training, so these are honest out-of-sample numbers.

| Measure | Result |
|---|---|
| Mean absolute error (MAE) | $48 a week |
| MAE of a naive baseline (training median, $320) | $91 a week |
| Root mean squared error (RMSE) | $63 a week |
| Median absolute error | $42 a week |
| Mean absolute percentage error (MAPE) | 11.6% |
| Mean error (bias) | +$15 a week: test rooms ask more than predicted |
| R² on the test set (log scale) | 0.44 |
| Rooms predicted within $50 | 64% |
| Coverage of the 80% prediction interval | 91.5% (54 of 59) |
| Coverage of the 95% prediction interval | 100% |

Training MAE is $46 against $48 on the test set, so the model does not overfit. The +$15 bias and the fact that all five misses of the 80% interval are on the high side point to selection bias: the rooms checked by hand are pricier than the market.

Verdicts: 5 mugged (Brunswick East, Elwood, Fitzroy, Southbank, St Kilda), 54 fit and 0 bargains.

## 4. The verdict rule

Each room gets a prediction interval. It combines the uncertainty in the estimated coefficients with the room-to-room spread in rent:

```
se_pred = sqrt( xᵀ Σ x + σ² )          Σ = HC3 covariance matrix, σ² = residual variance
interval = exp( xᵀβ ± z · se_pred )     z = 1.2816 for 80%, 1.9600 for 95%
```

| Verdict | Rule |
|---|---|
| **Mugged** | Rent is above the top of the 80% range. Only about 1 in 10 similar rooms cost more. |
| **Fit** | Rent is inside the 80% range. |
| **Bargain** | Rent is below the 80% range. |

**Daylight robbery:** the site adds this line when rent is also above the 95% range. Only about 1 in 40 similar rooms cost more.

**Why 80% and not 95%:** the 95% range flagged none of the test rooms, so it was too loose to be useful. The site uses the 80% range for the verdict.

**Technical detail:** because the model uses HC3, statsmodels builds the ranges from normal-distribution values (z-scores) rather than t-values. The website does the same.

## 5. Things tried and dropped

- **A model trained only on the hand-checked rooms.** With 30 rooms R² was 0.58, but nothing was significant and nothing was flagged. That's why the project switched to the card data.
- **Aircon.** A keyword search cost USD 0.94. Only 10 of 47 rooms with aircon mention it in their text. Adding it changed the error by under $1 and it wasn't significant (p = 0.41).
- **Other card fields** (Boosted, New/Updated, available now, photo count, Early bird). Each changed the error by under $1.
- **Whole-property suburb medians instead of suburb dummies.** Used in an earlier version and replaced by suburb dummies.
- **Advanced methods** (sklearn, ridge, lasso, random forest). Left out on purpose to keep the tools beginner-level.

## 6. Limitations

- **Omitted variables.** It only sees what's on the search cards. Photos, aircon, natural light and condition are left out, and if they correlate with suburb or bathroom type they bias those coefficients.
- Bills and furnished are "unknown" for about 40% of suburbs.
- **Selection bias.** The hand-checked test rooms are pricier than the market overall (mean error +$15), which biases the test.
- About $48 average miss looks like the floor for card data.
- It's a snapshot from November 2026. Rents change.
- **Association, not causation.** The effects are observational. It isn't financial advice.
- **Cross-sectional snapshot.** One month of data, so no time trend or seasonality is modelled.

## 7. The data files

The five tables the notebook's export cell writes, which also feed the Power BI dashboard. They are in [`Data Collection/melbourne_rental_dataset/final/powerbi/`](Data%20Collection/melbourne_rental_dataset/final/powerbi/).

| File | Rows | What it holds |
|---|---|---|
| [`rooms.csv`](Data%20Collection/melbourne_rental_dataset/final/powerbi/rooms.csv) | 1,163 | Every room: `url`, `suburb`, `rent` (weekly $), `bathroom` (ensuite / own / shared / not stated), `shared_room` and `student` (1 = yes), `beds`, `baths`, `occupants` (size of the place), `bills` and `furnished` (included / excluded / unknown, yes / no / unknown), `set` (train or test) |
| [`suburbs.csv`](Data%20Collection/melbourne_rental_dataset/final/powerbi/suburbs.csv) | 36 | Per suburb: training `rooms`, `median_rent`, and `standard_room_price`, the model's price for one standard room (shared bathroom, bills excluded, furnished, 3 beds, 1 bath, 2 other people) |
| [`model_effects.csv`](Data%20Collection/melbourne_rental_dataset/final/powerbi/model_effects.csv) | 12 | Each room feature and its `pct_change` in rent |
| [`test_predictions.csv`](Data%20Collection/melbourne_rental_dataset/final/powerbi/test_predictions.csv) | 59 | Each hand-checked room: its features, asking `rent`, `predicted`, the 80% interval (`low80`, `high80`) and the `verdict` |
| [`summary.csv`](Data%20Collection/melbourne_rental_dataset/final/powerbi/summary.csv) | 6 | Headline numbers: room counts, suburbs, model and baseline error, share within $50 |

## 8. The website

- [`website/index.html`](website/index.html) is the whole site, and [`website/checker.js`](website/checker.js) runs the rent check in the browser with the same maths as the notebook's `check_room`.
- [`website/model.json`](website/model.json) is written by the notebook's last cell. It holds the coefficients, the HC3 covariance matrix, the residual variance and the 80% and 95% cut-offs.
- `page1.png` to `page3.png` are the three Power BI dashboard pages.
- The browser maths was checked against statsmodels on 500 random rooms and matches to 9 decimal places.
- To run it locally: `cd website && python3 -m http.server`, then open http://localhost:8000.

## 9. The model

[`Functions/fit_rent_model.ipynb`](Functions/fit_rent_model.ipynb) fits the model, tests it, writes the five data files and writes `website/model.json`. It reads [`rooms.csv`](Data%20Collection/melbourne_rental_dataset/final/powerbi/rooms.csv) with relative paths, so it runs straight from this repo:

```bash
pip install pandas numpy statsmodels scipy jupyter
cd Functions
jupyter nbconvert --to notebook --execute fit_rent_model.ipynb
```

Rerunning it reproduces the published files exactly.

## 10. The Power BI dashboard

- [`dashboard/mugged.fit dashboard.pbix`](dashboard/mugged.fit%20dashboard.pbix) is the Power BI Desktop report. It loads the five CSV files from section 7; if Power BI can't find them, point the data source at your copy of the `powerbi` folder (Transform data → Data source settings).
- [`dashboard/mugged.fit dashboard.pdf`](dashboard/mugged.fit%20dashboard.pdf) has the three dashboard pages, map included, for anyone without Power BI.

## 11. Repo layout

```
mugged.fit/
├── README.md
├── dashboard/
│   ├── mugged.fit dashboard.pbix  Power BI report
│   └── mugged.fit dashboard.pdf   the three dashboard pages as a PDF
├── Functions/
│   └── fit_rent_model.ipynb       the model
├── Data Collection/melbourne_rental_dataset/final/powerbi/
│   ├── rooms.csv
│   ├── suburbs.csv
│   ├── model_effects.csv
│   ├── test_predictions.csv
│   └── summary.csv
└── website/
    ├── index.html
    ├── checker.js
    ├── model.json
    ├── favicon.svg
    └── page1.png, page2.png, page3.png
```
