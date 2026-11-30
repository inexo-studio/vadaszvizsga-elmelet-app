"""Reserve individual files when several agents edit the same checkout."""

import argparse
import sqlite3
import time
import unicodedata
from contextlib import closing
from datetime import datetime
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATABASE = ROOT / "storage" / "work-locks.sqlite"
MAX_FILES_PER_OWNER = 5
DEFAULT_MINUTES = 60
MAX_MINUTES = 120


def file_path(value: str) -> str:
    path = Path(value)
    if path.is_absolute() or ".." in path.parts or any(char in value for char in "*?[]"):
        raise argparse.ArgumentTypeError("Adj meg egy pontos, projekten belüli fájlútvonalat.")

    try:
        target = (ROOT / path).resolve()
        relative = target.relative_to(ROOT)
    except (OSError, RuntimeError, ValueError) as error:
        raise argparse.ArgumentTypeError(f"Érvénytelen fájlútvonal: {value}") from error

    if target.is_dir() or (target.exists() and not target.is_file()):
        raise argparse.ArgumentTypeError(f"Csak fájl foglalható: {value}")
    return relative.as_posix()


def nonempty(value: str) -> str:
    if not value.strip() or any(not char.isprintable() for char in value):
        raise argparse.ArgumentTypeError("Adj meg egy nem üres, egysoros értéket.")
    return value.strip()


def lease_minutes(value: str) -> int:
    minutes = int(value)
    if not 1 <= minutes <= MAX_MINUTES:
        raise argparse.ArgumentTypeError(f"A foglalás 1 és {MAX_MINUTES} perc között lehet.")
    return minutes


def arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Közös fájlfoglalás a fejlesztéshez.")
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("status", help="Aktív foglalások listázása")
    for name, help_text in (
        ("claim", "Fájlok foglalása egy feladathoz"),
        ("renew", "Saját foglalások meghosszabbítása"),
        ("release", "Saját foglalások feloldása"),
    ):
        command = commands.add_parser(name, help=help_text)
        command.add_argument("--owner", type=nonempty, required=True)
        if name == "claim":
            command.add_argument("--task", type=nonempty, required=True)
        if name != "release":
            command.add_argument("--minutes", type=lease_minutes, default=DEFAULT_MINUTES)
        command.add_argument("paths", nargs="+", type=file_path, metavar="FÁJL")
    return parser.parse_args()


def path_key(path: str) -> str:
    return unicodedata.normalize("NFC", path.casefold())


def label(row: sqlite3.Row) -> str:
    expires = datetime.fromtimestamp(row["expires"]).astimezone().isoformat(timespec="seconds")
    return f'{row["path"]}\t{row["owner"]}\t{row["task"]}\t{expires}'


def reservations(db: sqlite3.Connection, args: argparse.Namespace, now: int) -> list[str]:
    active = {
        row["path_key"]: row
        for row in db.execute("SELECT * FROM locks WHERE expires > ? ORDER BY path", (now,))
    }
    if args.command == "status":
        if not active:
            return ["Nincs aktív foglalás."]
        return ["FÁJL\tFELELŐS\tFELADAT\tLEJÁRAT", *(label(row) for row in active.values())]

    paths = {path_key(path): path for path in args.paths}
    if args.command == "claim":
        conflicts = [label(active[key]) for key in paths if key in active]
        if conflicts:
            raise ValueError("Már foglalt:\n" + "\n".join(conflicts))

        owned_count = sum(row["owner"] == args.owner for row in active.values())
        if owned_count + len(paths) > MAX_FILES_PER_OWNER:
            raise ValueError(f"Egy munkamenet egyszerre legfeljebb {MAX_FILES_PER_OWNER} fájlt foglalhat.")

        db.execute("DELETE FROM locks WHERE expires <= ?", (now,))
        db.executemany(
            "INSERT INTO locks VALUES (?, ?, ?, ?, ?)",
            ((key, path, args.owner, args.task, now + args.minutes * 60) for key, path in paths.items()),
        )
        return [f"Lefoglalva: {', '.join(paths.values())}"]

    for key, path in paths.items():
        row = active.get(key)
        if row is None:
            raise ValueError(f"Nincs aktív foglalás: {path}")
        if row["owner"] != args.owner:
            raise ValueError(f"Másik munkamenet foglalása: {label(row)}")

    if args.command == "renew":
        db.executemany(
            "UPDATE locks SET expires = ? WHERE path_key = ?",
            ((max(active[key]["expires"], now + args.minutes * 60), key) for key in paths),
        )
        return [f"Meghosszabbítva: {', '.join(paths.values())}"]

    db.executemany("DELETE FROM locks WHERE path_key = ?", ((key,) for key in paths))
    return [f"Felszabadítva: {', '.join(paths.values())}"]


def main() -> None:
    args = arguments()
    try:
        DATABASE.parent.mkdir(exist_ok=True)
        with closing(sqlite3.connect(DATABASE, timeout=5)) as db, db:
            db.row_factory = sqlite3.Row
            db.execute("BEGIN IMMEDIATE")
            db.execute("""
                CREATE TABLE IF NOT EXISTS locks (
                    path_key TEXT PRIMARY KEY,
                    path TEXT NOT NULL,
                    owner TEXT NOT NULL,
                    task TEXT NOT NULL,
                    expires INTEGER NOT NULL
                )
            """)
            messages = reservations(db, args, int(time.time()))
    except (OSError, sqlite3.Error, ValueError) as error:
        raise SystemExit(str(error)) from None

    print("\n".join(messages))


if __name__ == "__main__":
    main()
