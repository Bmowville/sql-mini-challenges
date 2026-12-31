import sqlite3
from datetime import date, timedelta
from pathlib import Path


def check_weeks(root):
    # A Sunday and the next Monday belong to different weeks.
    # The same person can be active several times in one week.
    exercises = [
        ("023_weekly_active_users", "events", "event_time", "user_id"),
        ("027_weekly_retention", "orders", "order_date", "customer_id"),
    ]
    for folder, table, date_col, user_col in exercises:
        path = root / "challenges" / folder
        sql = (path / "solution.sql").read_text(encoding="utf-8")
        with sqlite3.connect(":memory:") as db:
            db.executescript((path / "schema.sql").read_text(encoding="utf-8"))
            for sample in ("original rows", "Monday and missing week"):
                if sample != "original rows":
                    db.execute(f"DELETE FROM {table}")
                    rows = [(1, "2023-12-31"), (1, "2024-01-01"), (1, "2024-01-03"),
                            (2, "2024-01-07"), (2, "2024-01-08"), (1, "2024-01-22")]
                    extra = "open" if table == "events" else 10
                    db.executemany(f"INSERT INTO {table} VALUES (NULL, ?, ?, ?)",
                                   [(user, day, extra) for user, day in rows])
                groups = {}
                for day, user in db.execute(f"SELECT {date_col}, {user_col} FROM {table}"):
                    d = date.fromisoformat(day[:10])
                    monday = d - timedelta(days=d.weekday())
                    groups.setdefault(monday, set()).add(user)
                expected = []
                for week, users in sorted(groups.items()):
                    row = (week.isoformat(), len(users))
                    if table == "orders":
                        previous = groups.get(week - timedelta(days=7))
                        retained = len(users & previous) if previous else 0
                        row += (len(previous) if previous else None, retained,
                                round(retained / len(previous), 4) if previous else None)
                    expected.append(row)
                actual = db.execute(sql).fetchall()
                if actual != expected:
                    raise AssertionError(f"{folder} ({sample}): got {actual}, expected {expected}")
        print(f"Checked the calendar weeks for {folder}")


if __name__ == "__main__":
    check_weeks(Path(__file__).resolve().parents[1])
