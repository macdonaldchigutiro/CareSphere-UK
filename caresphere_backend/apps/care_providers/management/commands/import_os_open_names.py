import csv
import io
import zipfile
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.care_providers.models import Settlement


class Command(BaseCommand):
    help = "Import English populated places from OS Open Names (CSV ZIP)."

    def add_arguments(self, parser):
        parser.add_argument("--file", default="data/os_open_names/opname_csv_gb.zip")
        parser.add_argument("--dry-run", action="store_true")

    def handle(self, *args, **options):
        try:
            from pyproj import Transformer
        except ImportError as exc:
            raise CommandError("Install pyproj before importing.") from exc
        path = Path(options["file"])
        if not path.is_file():
            raise CommandError(f"File not found: {path}")
        transformer = Transformer.from_crs("EPSG:27700", "EPSG:4326", always_xy=True)
        places = {}
        invalid = 0
        try:
            with zipfile.ZipFile(path) as archive:
                files = [n for n in archive.namelist()
                         if n.startswith("Data/") and n.lower().endswith(".csv")]
                if not files:
                    raise CommandError("No Data CSV files found in archive.")
                for index, filename in enumerate(files, 1):
                    with archive.open(filename) as raw:
                        for row in csv.reader(io.TextIOWrapper(raw, encoding="utf-8-sig", newline="")):
                            if len(row) < 33 or row[6] != "populatedPlace" or row[31] != "England":
                                continue
                            try:
                                lon, lat = transformer.transform(float(row[8]), float(row[9]), errcheck=True)
                                name = row[2].strip()
                                if not name or not row[0] or not (49 < lat < 56 and -7 < lon < 3):
                                    raise ValueError("Invalid settlement")
                            except (ValueError, OverflowError):
                                invalid += 1
                                continue
                            places[row[0]] = Settlement(
                                os_id=row[0], name=name,
                                name_key=" ".join(name.casefold().split()),
                                settlement_type=row[7], postcode_district=row[16],
                                local_authority=row[25], latitude=lat, longitude=lon,
                            )
                    if index % 100 == 0:
                        self.stdout.write(f"Read {index}/{len(files)} CSV files")
        except (OSError, zipfile.BadZipFile, UnicodeError, csv.Error) as exc:
            raise CommandError(str(exc)) from exc
        if not places:
            raise CommandError("No English settlements found; check the archive schema.")
        self.stdout.write(f"Unique English settlements: {len(places)}")
        self.stdout.write(f"Invalid settlement rows: {invalid}")
        if options["dry_run"]:
            self.stdout.write(self.style.SUCCESS("DRY RUN: database unchanged"))
            return
        with transaction.atomic():
            Settlement.objects.bulk_create(
                list(places.values()), batch_size=500, update_conflicts=True,
                unique_fields=["os_id"],
                update_fields=["name", "name_key", "settlement_type", "postcode_district",
                               "local_authority", "latitude", "longitude"],
            )
        self.stdout.write(self.style.SUCCESS(f"Imported or updated {len(places)} settlements"))
