# Dataset provenance

`online_shoppers_intention.csv` is the Online Shoppers Purchasing Intention Dataset from the UCI Machine Learning Repository.

Citation: Sakar, C. & Kastro, Y. (2018). *Online Shoppers Purchasing Intention Dataset*. UCI Machine Learning Repository. https://doi.org/10.24432/C5F88Q

License: [Creative Commons Attribution 4.0 International (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/). The dataset is shared under this license; retain this attribution when redistributing it.

## Cleaned copy

`online_shoppers_intention_clean.csv` is a validated, normalized copy. The original `online_shoppers_intention.csv` is unchanged.

- 12,330 rows and 18 columns; no empty fields.
- Leading/trailing whitespace was trimmed, integer and numeric fields were parsed and validated, and `Weekend`/`Revenue` values were normalized to `True` or `False`.
- Numeric values were checked for valid non-negative values; `BounceRates`, `ExitRates`, and `SpecialDay` were checked to be between 0 and 1.
- All 125 exact duplicate rows were preserved because identical feature values may represent different sessions.
- `Revenue=True`: 1,908 rows (15.47%); `Revenue=False`: 10,422 rows (84.53%).
- No oversampling or undersampling was applied to the full dataset. Class-balancing methods belong only inside the training split/folds.

The cleaned copy remains subject to the same UCI source attribution and CC BY 4.0 license.

## Retailrocket recommender system dataset

Source: [Retailrocket recommender system dataset on Kaggle](https://www.kaggle.com/datasets/retailrocket/ecommerce-dataset), published under the [Retailrocket Kaggle account](https://www.kaggle.com/retailrocket) by Roman Zykov. The data describes anonymized e-commerce interactions and item metadata; it is suitable for recommender-system experiments, not for the same session-level `Revenue` classification as Online Shoppers.

License: [Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0)](https://creativecommons.org/licenses/by-nc-sa/4.0/). Keep the source attribution, use the data non-commercially, and share adaptations under the same license.

The supplied source files were validated before cleaning:

- `events.csv`: 2,756,101 events - 2,664,312 views, 69,332 add-to-cart events, and 22,457 transactions.
- `item_properties_part1.csv` and `item_properties_part2.csv`: 20,275,902 property records in total.
- `category_tree.csv`: 1,669 category records.
- No malformed rows, missing required values, invalid numeric identifiers/timestamps, duplicate category IDs, missing parent categories, or category cycles were found.

The raw files total about 988 MB and are not checked into Git. Download them from Kaggle, then run the streaming cleaner from the repository root:

```powershell
python machine-learning\prepare_retailrocket.py --input-dir "C:\path\to\archive"
```

By default, cleaned gzip CSVs are written to `dataset\retailrocket\processed\`. The cleaner combines the two item-property partitions without changing their time-dependent values, converts blank transaction/parent IDs to empty fields, and retains repeated events and property records. Generated files are excluded from Git because of their size; the notebook can also read the original Kaggle input directly.

Run `machine-learning/retailrocket_recommendations.ipynb` to compare a weighted-popularity baseline with an item-item co-visitation recommender. It uses a chronological holdout and reports Recall@10, Hit Rate@10, NDCG@10, and catalog coverage. Product and visitor identifiers are anonymized, so this dataset cannot directly supply the shoe catalog or real customer events for the web application.
