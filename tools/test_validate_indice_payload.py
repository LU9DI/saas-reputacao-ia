import hashlib
import io
import json
import os
import stat
import tempfile
import unittest
import warnings
import zipfile
from pathlib import Path

from tools.validate_indice_payload import _read_limited, validate_archive


def _json(value):
    return json.dumps(value, separators=(",", ":")).encode("utf-8")


def _payload(base):
    snapshot = {"urls": {"base": 4, "ufs": 1, "municipios": 2, "total": 7}}
    if base == "br":
        return {
            "indice/data/meta.json": _json({
                "competencia": "2026-10",
                "minimoParaIndexar": 10,
                "linhasLidas": 1000000,
                "segmentos": [{"slug": "restaurantes"}],
            }),
            "indice/data/municipios.json": _json([
                {"uf": "GO", "slug": "goiania", "nome": "Goiânia"},
            ]),
            "indice/data/subclasses.json": _json({"1234567": "Restaurantes"}),
            "indice/data/lastmod.json": _json({"GO/goiania": "2026-10-01"}),
            "indice/data/stats/GO.json": _json({
                "goiania": {"restaurantes": {"a": 20, "sub": {}}},
            }),
        }
    if base == "us":
        return {
            "indice/data-us/meta.json": _json({
                "ano": "2024",
                "minimoParaIndexar": 10,
                "segmentos": [{"slug": "accommodation"}],
            }),
            "indice/data-us/counties.json": _json([
                {"state": "CA", "slug": "los-angeles", "nome": "Los Angeles"},
            ]),
            "indice/data-us/stats/CA.json": _json({
                "los-angeles": {"accommodation": {"e": 42}},
            }),
            "frontend/src/generated/indice-snapshot.json": _json(snapshot),
        }
    return {
        "indice/data-uk/meta.json": _json({
            "ano": "2024",
            "minimoParaIndexar": 10,
            "segmentos": [{"slug": "accommodation"}],
        }),
        "indice/data-uk/authorities.json": _json([
            {"nation": "england", "slug": "camden", "nome": "Camden"},
        ]),
        "indice/data-uk/stats/england.json": _json({
            "camden": {"accommodation": {"e": 42}},
        }),
        "frontend/src/generated/indice-snapshot.json": _json(snapshot),
    }


def _write_archive(path, base, files, *, extra_entries=()):
    rows = [
        {"path": name, "size": len(data), "sha256": hashlib.sha256(data).hexdigest()}
        for name, data in sorted(files.items())
    ]
    manifest = _json({"schema": 1, "base": base, "files": rows})
    with zipfile.ZipFile(path, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        archive.writestr("manifest.json", manifest)
        for name, data in files.items():
            archive.writestr(name, data)
        for info, data in extra_entries:
            archive.writestr(info, data)


class ValidateIndicePayloadTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        os.environ["GITHUB_RUN_ID"] = "12345"
        os.environ["GITHUB_RUN_ATTEMPT"] = "2"

    def tearDown(self):
        self.tmp.cleanup()

    def _accept(self, base):
        archive = self.root / f"{base}.zip"
        destination = self.root / f"out-{base}"
        _write_archive(archive, base, _payload(base))
        version, branch = validate_archive(archive, destination, base)
        self.assertEqual(version, "2026-10" if base == "br" else "2024")
        self.assertEqual(branch, f"indice/dados-{base}-{version}-12345-2")
        self.assertTrue(destination.is_dir())

    def _reject(self, base, files, *, extra_entries=()):
        archive = self.root / "bad.zip"
        destination = self.root / "bad-out"
        _write_archive(archive, base, files, extra_entries=extra_entries)
        with self.assertRaises((ValueError, KeyError, json.JSONDecodeError)):
            validate_archive(archive, destination, base)
        self.assertFalse(destination.exists(), "rejected payload must not leave partial extracted data")

    def test_manifest_read_is_bounded_by_actual_decompressed_bytes(self):
        limit = 2 * 1024 * 1024
        with self.assertRaisesRegex(ValueError, "actual decompressed limit"):
            _read_limited(io.BytesIO(b"x" * (limit + 1)), limit)
        self.assertEqual(_read_limited(io.BytesIO(b"small"), limit), b"small")
        class PartialReader(io.BytesIO):
            def read(self, size=-1):
                return super().read(min(size, 3) if size >= 0 else 3)
        self.assertEqual(_read_limited(PartialReader(b"partial stream"), limit), b"partial stream")
    def test_accepts_valid_br_payload(self):
        self._accept("br")

    def test_accepts_valid_us_payload(self):
        self._accept("us")

    def test_accepts_valid_uk_payload(self):
        self._accept("uk")

    def test_rejects_path_traversal(self):
        files = _payload("br")
        files["../../outside.json"] = b"{}"
        self._reject("br", files)

    def test_rejects_unexpected_data_file(self):
        files = _payload("br")
        files["indice/data/extra.json"] = b"{}"
        self._reject("br", files)

    def test_rejects_generated_snapshot_in_untrusted_payload(self):
        files = _payload("br")
        files["frontend/src/generated/indice-snapshot.json"] = _json({"urls": {"total": 999999}})
        self._reject("br", files)

    def test_rejects_symlink_entry(self):
        files = _payload("br")
        info = zipfile.ZipInfo("indice/data/stats/CA.json")
        info.create_system = 3
        info.external_attr = (stat.S_IFLNK | 0o777) << 16
        self._reject("br", files, extra_entries=((info, b"../../outside"),))

    def test_rejects_executable_entry(self):
        files = _payload("br")
        info = zipfile.ZipInfo("indice/data/stats/CA.json")
        info.create_system = 3
        info.external_attr = (stat.S_IFREG | 0o755) << 16
        self._reject("br", files, extra_entries=((info, files["indice/data/stats/GO.json"]),))

    def test_rejects_duplicate_zip_entry(self):
        files = _payload("br")
        info = zipfile.ZipInfo("indice/data/meta.json")
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", UserWarning)
            self._reject("br", files, extra_entries=((info, files["indice/data/meta.json"]),))

    def test_rejects_manifest_digest_mismatch(self):
        archive = self.root / "bad-digest.zip"
        destination = self.root / "bad-digest-out"
        files = _payload("br")
        rows = [
            {"path": name, "size": len(data), "sha256": "0" * 64}
            for name, data in sorted(files.items())
        ]
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("manifest.json", _json({"schema": 1, "base": "br", "files": rows}))
            for name, data in files.items():
                zf.writestr(name, data)
        with self.assertRaisesRegex(ValueError, "content digest mismatch"):
            validate_archive(archive, destination, "br")
        self.assertFalse(destination.exists())

    def test_rejects_invalid_aggregate_schema(self):
        files = _payload("br")
        files["indice/data/stats/GO.json"] = _json({"goiania": {"not-a-segment": {"a": 20}}})
        self._reject("br", files)

    def test_rejects_duplicate_json_keys(self):
        files = _payload("br")
        files["indice/data/meta.json"] = b'{"competencia":"2026-10","competencia":"2026-11"}'
        self._reject("br", files)

    def test_rejects_non_finite_json(self):
        files = _payload("br")
        files["indice/data/stats/GO.json"] = b'{"goiania":{"restaurantes":{"a":NaN}}}'
        self._reject("br", files)

    def test_rejects_exponent_overflow_json(self):
        files = _payload("br")
        files["indice/data/stats/GO.json"] = b'{"goiania":{"restaurantes":{"a":1e9999}}}'
        self._reject("br", files)

    def test_rejects_fractional_us_count(self):
        files = _payload("us")
        files["indice/data-us/stats/CA.json"] = _json({
            "los-angeles": {"accommodation": {"e": 42.5}},
        })
        self._reject("us", files)

    def test_rejects_boolean_manifest_schema(self):
        files = _payload("br")
        rows = [
            {"path": name, "size": len(data), "sha256": hashlib.sha256(data).hexdigest()}
            for name, data in sorted(files.items())
        ]
        archive = self.root / "boolean-schema.zip"
        destination = self.root / "boolean-schema-out"
        with zipfile.ZipFile(archive, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("manifest.json", _json({"schema": True, "base": "br", "files": rows}))
            for name, data in files.items():
                zf.writestr(name, data)
        with self.assertRaisesRegex(ValueError, "manifest schema/base mismatch"):
            validate_archive(archive, destination, "br")
        self.assertFalse(destination.exists())

    def test_rejects_suspicious_compression_ratio(self):
        files = _payload("br")
        files["indice/data/stats/CA.json"] = b"A" * 20000
        self._reject("br", files)


if __name__ == "__main__":
    unittest.main()
