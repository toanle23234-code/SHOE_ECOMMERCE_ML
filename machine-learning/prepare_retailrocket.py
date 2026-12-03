"""Validate and stream-clean the Retailrocket CSV files."""

import argparse
import csv
import gzip
import os
from collections import Counter
from pathlib import Path


EXPECTED_HEADERS = {
    "events.csv": ["timestamp", "visitorid", "event", "itemid", "transactionid"],
    "item_properties_part1.csv": ["timestamp", "itemid", "property", "value"],
    "item_properties_part2.csv": ["timestamp", "itemid", "property", "value"],
    "category_tree.csv": ["categoryid", "parentid"],
}
EVENT_TYPES = {"view", "addtocart", "transaction"}
OUTPUT_NAMES = {
    "events": "retailrocket_events_clean.csv.gz",
    "properties": "retailrocket_item_properties_clean.csv.gz",
    "categories": "retailrocket_category_tree_clean.csv",
}


def read_csv_rows(path):
    source = path.open("r", encoding="utf-8-sig", newline="")
    reader = csv.DictReader(source)
    if reader.fieldnames != EXPECTED_HEADERS[path.name]:
        source.close()
        raise ValueError(
            f"{path} has unexpected columns: {reader.fieldnames!r}"
        )
    return source, reader


def parse_integer(value, path, line_number, column):
    try:
        parsed = int(value)
    except (TypeError, ValueError) as error:
        raise ValueError(
            f"{path}:{line_number}: invalid integer in {column}: {value!r}"
        ) from error
    if parsed < 0:
        raise ValueError(
            f"{path}:{line_number}: negative value in {column}: {parsed}"
        )
    return parsed


def ensure_row_shape(row, path, line_number):
    if None in row or any(value is None for value in row.values()):
        raise ValueError(f"{path}:{line_number}: malformed or incomplete CSV row")


def validate_category_tree(parent_by_category):
    missing_parents = sorted(
        parent
        for parent in parent_by_category.values()
        if parent is not None and parent not in parent_by_category
    )
    if missing_parents:
        raise ValueError(
            f"Category tree references unknown parents: {missing_parents[:10]}"
        )

    for category in parent_by_category:
        visited = set()
        current = category
        while current is not None:
            if current in visited:
                raise ValueError(f"Category tree contains a cycle at {current}")
            visited.add(current)
            current = parent_by_category[current]


def clean_events(input_dir, temporary_path):
    source_path = input_dir / "events.csv"
    source, reader = read_csv_rows(source_path)
    counts = Counter()
    event_counts = Counter()
    try:
        with gzip.open(
            temporary_path, "wt", encoding="utf-8", newline=""
        ) as output:
            writer = csv.writer(output)
            writer.writerow(
                [
                    "timestamp_ms",
                    "visitor_id",
                    "event_type",
                    "item_id",
                    "transaction_id",
                ]
            )
            for line_number, row in enumerate(reader, start=2):
                ensure_row_shape(row, source_path, line_number)
                timestamp = parse_integer(
                    row["timestamp"], source_path, line_number, "timestamp"
                )
                visitor_id = parse_integer(
                    row["visitorid"], source_path, line_number, "visitorid"
                )
                item_id = parse_integer(
                    row["itemid"], source_path, line_number, "itemid"
                )
                event_type = row["event"]
                if event_type not in EVENT_TYPES:
                    raise ValueError(
                        f"{source_path}:{line_number}: unknown event {event_type!r}"
                    )

                transaction_id = row["transactionid"]
                if transaction_id:
                    transaction_id = parse_integer(
                        transaction_id,
                        source_path,
                        line_number,
                        "transactionid",
                    )
                elif event_type == "transaction":
                    raise ValueError(
                        f"{source_path}:{line_number}: transaction has no transactionid"
                    )
                else:
                    transaction_id = ""

                writer.writerow(
                    [
                        timestamp,
                        visitor_id,
                        event_type,
                        item_id,
                        transaction_id,
                    ]
                )
                counts["rows"] += 1
                event_counts[event_type] += 1
    finally:
        source.close()
    return counts["rows"], event_counts


def clean_item_properties(input_dir, temporary_path):
    total_rows = 0
    with gzip.open(temporary_path, "wt", encoding="utf-8", newline="") as output:
        writer = csv.writer(output)
        writer.writerow(["timestamp_ms", "item_id", "property", "value"])
        for filename in ("item_properties_part1.csv", "item_properties_part2.csv"):
            source_path = input_dir / filename
            source, reader = read_csv_rows(source_path)
            try:
                for line_number, row in enumerate(reader, start=2):
                    ensure_row_shape(row, source_path, line_number)
                    timestamp = parse_integer(
                        row["timestamp"], source_path, line_number, "timestamp"
                    )
                    item_id = parse_integer(
                        row["itemid"], source_path, line_number, "itemid"
                    )
                    if not row["property"] or not row["value"]:
                        raise ValueError(
                            f"{source_path}:{line_number}: blank property or value"
                        )
                    writer.writerow(
                        [timestamp, item_id, row["property"], row["value"]]
                    )
                    total_rows += 1
            finally:
                source.close()
    return total_rows


def clean_categories(input_dir, temporary_path):
    source_path = input_dir / "category_tree.csv"
    source, reader = read_csv_rows(source_path)
    parent_by_category = {}
    rows = []
    try:
        for line_number, row in enumerate(reader, start=2):
            ensure_row_shape(row, source_path, line_number)
            category_id = parse_integer(
                row["categoryid"], source_path, line_number, "categoryid"
            )
            parent_id = (
                parse_integer(
                    row["parentid"], source_path, line_number, "parentid"
                )
                if row["parentid"]
                else None
            )
            if category_id in parent_by_category:
                raise ValueError(
                    f"{source_path}:{line_number}: duplicate category {category_id}"
                )
            parent_by_category[category_id] = parent_id
            rows.append((category_id, parent_id))
    finally:
        source.close()

    validate_category_tree(parent_by_category)
    with temporary_path.open("w", encoding="utf-8", newline="") as output:
        writer = csv.writer(output)
        writer.writerow(["category_id", "parent_category_id"])
        writer.writerows(rows)
    return len(rows)


def main():
    parser = argparse.ArgumentParser(
        description="Validate and clean Retailrocket Kaggle CSV files."
    )
    parser.add_argument(
        "--input-dir",
        required=True,
        type=Path,
        help="Directory containing the four original Retailrocket CSV files.",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=Path("dataset/retailrocket/processed"),
        help="Directory for cleaned outputs (default: dataset/retailrocket/processed).",
    )
    args = parser.parse_args()
    input_dir = args.input_dir.expanduser().resolve()
    output_dir = args.output_dir.expanduser().resolve()

    missing_files = [
        filename
        for filename in EXPECTED_HEADERS
        if not (input_dir / filename).is_file()
    ]
    if missing_files:
        raise FileNotFoundError(
            f"Missing input files in {input_dir}: {', '.join(missing_files)}"
        )

    output_dir.mkdir(parents=True, exist_ok=True)
    temporary_paths = {
        key: output_dir / f"{name}.tmp"
        for key, name in OUTPUT_NAMES.items()
    }
    output_paths = {
        key: output_dir / name for key, name in OUTPUT_NAMES.items()
    }
    try:
        event_rows, event_counts = clean_events(
            input_dir, temporary_paths["events"]
        )
        property_rows = clean_item_properties(
            input_dir, temporary_paths["properties"]
        )
        category_rows = clean_categories(
            input_dir, temporary_paths["categories"]
        )
        for key, temporary_path in temporary_paths.items():
            os.replace(temporary_path, output_paths[key])
    finally:
        for temporary_path in temporary_paths.values():
            if temporary_path.exists():
                temporary_path.unlink()

    print(f"Cleaned events: {event_rows:,} rows ({dict(event_counts)})")
    print(f"Cleaned item properties: {property_rows:,} rows")
    print(f"Cleaned categories: {category_rows:,} rows")
    print(f"Output directory: {output_dir}")


if __name__ == "__main__":
    main()
