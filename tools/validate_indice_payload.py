#!/usr/bin/env python3
"""Validate and safely extract a data-only Índice publication artifact.

This standard-library-only tool is run by the privileged publisher job from the
trusted main checkout. It never executes or imports artifact content.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import re
import stat
import zipfile
from pathlib import Path, PurePosixPath
from typing import Any


def _unique_object(pairs: list[tuple[str, Any]]) -> dict[str, Any]:
    result: dict[str, Any] = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"duplicate JSON key: {key}")
        result[key] = value
    return result


def _reject_constant(value: str) -> None:
    raise ValueError(f"non-finite JSON constant rejected: {value}")


def _parse_float(value: str) -> float:
    number = float(value)
    if not math.isfinite(number):
        raise ValueError(f"non-finite JSON number rejected: {value}")
    return number


def _allowed(base: str, path: str) -> bool:
    if base == "br":
        return path == "frontend/src/generated/indice-snapshot.json" or bool(re.fullmatch(
            r"indice/data/(?:meta|municipios|subclasses|lastmod)\.json|indice/data/stats/[A-Z]{2}\.json",
            path,
        ))
    if base == "us":
        return path == "frontend/src/generated/indice-snapshot.json" or bool(re.fullmatch(
            r"indice/data-us/(?:meta|counties)\.json|indice/data-us/stats/[A-Z]{2}\.json",
            path,
        ))
    if base == "uk":
        return path == "frontend/src/generated/indice-snapshot.json" or bool(re.fullmatch(
            r"indice/data-uk/(?:meta|authorities)\.json|indice/data-uk/stats/(?:england|scotland|wales|northern-ireland)\.json",
            path,
        ))
    return False


def _is_int(value: Any) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def _slug(value: Any) -> bool:
    return isinstance(value, str) and bool(re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", value))


def _parse_json(path: Path) -> Any:
    return json.loads(
        path.read_text(encoding="utf-8"),
        object_pairs_hook=_unique_object,
        parse_constant=_reject_constant,
        parse_float=_parse_float,
    )


def _validate_semantics(base: str, extracted: Path, records: dict[str, dict[str, Any]]) -> str:
    meta_path = {
        "br": "indice/data/meta.json",
        "us": "indice/data-us/meta.json",
        "uk": "indice/data-uk/meta.json",
    }[base]
    meta = _parse_json(extracted / meta_path)
    if not isinstance(meta, dict):
        raise ValueError("metadata root must be an object")

    if base == "br":
        version = meta.get("competencia", "")
        if not re.fullmatch(r"\d{4}-\d{2}", version):
            raise ValueError("invalid BR competence")
        if not _is_int(meta.get("minimoParaIndexar")) or meta["minimoParaIndexar"] < 1:
            raise ValueError("invalid BR minimum threshold")
        if not _is_int(meta.get("linhasLidas")) or meta["linhasLidas"] < 1:
            raise ValueError("invalid BR input row count")
        segments = meta.get("segmentos")
        if not isinstance(segments, list) or not segments:
            raise ValueError("BR metadata has no segments")
        segment_slugs = {
            item.get("slug") for item in segments
            if isinstance(item, dict) and _slug(item.get("slug"))
        }
        if len(segment_slugs) != len(segments):
            raise ValueError("invalid or duplicate BR segment slugs")
        municipalities = _parse_json(extracted / "indice/data/municipios.json")
        if not isinstance(municipalities, list) or not municipalities:
            raise ValueError("BR municipality list is empty or invalid")
        for item in municipalities:
            if (
                not isinstance(item, dict)
                or not re.fullmatch(r"[A-Z]{2}", str(item.get("uf", "")))
                or not _slug(item.get("slug"))
                or not isinstance(item.get("nome"), str)
                or not item["nome"]
            ):
                raise ValueError("invalid BR municipality record")
        subclasses = _parse_json(extracted / "indice/data/subclasses.json")
        if not isinstance(subclasses, dict) or any(
            not isinstance(key, str) or not isinstance(value, str)
            for key, value in subclasses.items()
        ):
            raise ValueError("invalid BR subclasses map")
        for path in records:
            if path.startswith("indice/data/stats/"):
                data = _parse_json(extracted / path)
                if not isinstance(data, dict):
                    raise ValueError(f"invalid BR stats root: {path}")
                state = PurePosixPath(path).stem
                if not re.fullmatch(r"[A-Z]{2}", state) or not isinstance(data, dict):
                    raise ValueError(f"invalid BR stats state/root: {path}")
                for city, segments_data in data.items():
                    if (
                        not _slug(city)
                        or not isinstance(segments_data, dict)
                        or not set(segments_data).issubset(segment_slugs)
                    ):
                        raise ValueError(f"invalid BR stats municipality/segments: {path}")
                    for record in segments_data.values():
                        if not isinstance(record, dict) or not _is_int(record.get("a")) or record["a"] < 0:
                            raise ValueError(f"invalid BR aggregate record: {path}")
        return version

    version = str(meta.get("ano", ""))
    if not re.fullmatch(r"\d{4}", version):
        raise ValueError(f"invalid {base.upper()} dataset year")
    if not _is_int(meta.get("minimoParaIndexar")) or meta["minimoParaIndexar"] < 1:
        raise ValueError(f"invalid {base.upper()} minimum threshold")
    segments = meta.get("segmentos")
    if not isinstance(segments, list) or not segments:
        raise ValueError(f"{base.upper()} metadata has no segments")
    segment_slugs = {
        item.get("slug") for item in segments
        if isinstance(item, dict) and _slug(item.get("slug"))
    }
    if len(segment_slugs) != len(segments):
        raise ValueError(f"invalid or duplicate {base.upper()} segment slugs")

    if base == "us":
        counties = _parse_json(extracted / "indice/data-us/counties.json")
        if not isinstance(counties, list) or not counties:
            raise ValueError("US county list is empty or invalid")
        for item in counties:
            if (
                not isinstance(item, dict)
                or not re.fullmatch(r"[A-Z]{2}", str(item.get("state", "")))
                or not _slug(item.get("slug"))
                or not isinstance(item.get("nome"), str)
            ):
                raise ValueError("invalid US county record")
        for path in records:
            if path.startswith("indice/data-us/stats/"):
                data = _parse_json(extracted / path)
                if not isinstance(data, dict):
                    raise ValueError(f"invalid US stats root: {path}")
                for county, segments_data in data.items():
                    if (
                        not _slug(county)
                        or not isinstance(segments_data, dict)
                        or not set(segments_data).issubset(segment_slugs)
                    ):
                        raise ValueError(f"invalid US stats county/segments: {path}")
                    for record in segments_data.values():
                        value = record.get("e") if isinstance(record, dict) else "invalid"
                        if value is not None and (not _is_int(value) or value < 0):
                            raise ValueError(f"invalid US aggregate record: {path}")
    else:
        nations = {"england", "scotland", "wales", "northern-ireland"}
        authorities = _parse_json(extracted / "indice/data-uk/authorities.json")
        if not isinstance(authorities, list) or not authorities:
            raise ValueError("UK authority list is empty or invalid")
        for item in authorities:
            if (
                not isinstance(item, dict)
                or item.get("nation") not in nations
                or not _slug(item.get("slug"))
                or not isinstance(item.get("nome"), str)
            ):
                raise ValueError("invalid UK authority record")
        for path in records:
            if path.startswith("indice/data-uk/stats/"):
                if PurePosixPath(path).stem not in nations:
                    raise ValueError(f"invalid UK stats nation: {path}")
                data = _parse_json(extracted / path)
                if not isinstance(data, dict):
                    raise ValueError(f"invalid UK stats root: {path}")
                for authority, segments_data in data.items():
                    if (
                        not _slug(authority)
                        or not isinstance(segments_data, dict)
                        or not set(segments_data).issubset(segment_slugs)
                    ):
                        raise ValueError(f"invalid UK stats authority/segments: {path}")
                    for record in segments_data.values():
                        if not isinstance(record, dict) or not _is_int(record.get("e")) or record["e"] < 0:
                            raise ValueError(f"invalid UK aggregate record: {path}")

    snapshot = _parse_json(extracted / "frontend/src/generated/indice-snapshot.json")
    urls = snapshot.get("urls") if isinstance(snapshot, dict) else None
    if not isinstance(urls, dict) or any(not _is_int(value) or value < 0 for value in urls.values()):
        raise ValueError("invalid generated snapshot URL counters")
    return version


def _read_limited(stream: Any, limit: int) -> bytes:
    """Read at most limit+1 bytes so declared ZIP sizes cannot bypass the cap."""
    data = bytearray()
    while len(data) <= limit:
        chunk = stream.read(min(64 * 1024, limit + 1 - len(data)))
        if not chunk:
            break
        data.extend(chunk)
    if len(data) > limit:
        raise ValueError("manifest exceeds 2 MiB actual decompressed limit")
    return bytes(data)

def validate_archive(zip_path: Path, destination: Path, base: str) -> tuple[str, str]:
    if base not in {"br", "us", "uk"}:
        raise ValueError("invalid base")
    if destination.exists():
        raise ValueError("destination unexpectedly exists")
    if zip_path.stat().st_size > 1024 * 1024 * 1024:
        raise ValueError("artifact ZIP exceeds 1 GiB limit")
    destination.mkdir(mode=0o700, parents=False)

    try:
        with zipfile.ZipFile(zip_path) as archive:
            infos = archive.infolist()
            if len(infos) > 6000:
                raise ValueError("too many ZIP entries")
            seen: set[str] = set()
            file_infos: dict[str, zipfile.ZipInfo] = {}
            allowed_dirs: set[str] = set()
            total_uncompressed = 0

            for info in infos:
                name = info.filename
                if name in seen:
                    raise ValueError(f"duplicate ZIP entry: {name}")
                seen.add(name)
                if "\\" in name or name.startswith("/") or "\x00" in name:
                    raise ValueError(f"unsafe ZIP path: {name!r}")
                trimmed = name[:-1] if info.is_dir() else name
                parts = trimmed.split("/")
                if not trimmed or any(part in {"", ".", ".."} for part in parts):
                    raise ValueError(f"unsafe ZIP path component: {name!r}")
                mode = (info.external_attr >> 16) & 0xFFFF
                if stat.S_ISLNK(mode):
                    raise ValueError(f"symlink entry rejected: {name}")
                if info.flag_bits & 1:
                    raise ValueError("encrypted ZIP entries are forbidden")
                file_type = stat.S_IFMT(mode)
                if info.is_dir():
                    if file_type and file_type != stat.S_IFDIR:
                        raise ValueError(f"non-directory ZIP entry: {name}")
                    continue
                if file_type and file_type != stat.S_IFREG:
                    raise ValueError(f"non-regular ZIP entry: {name}")
                if mode & 0o111:
                    raise ValueError(f"executable payload entry rejected: {name}")
                if name == "manifest.json":
                    if info.file_size > 2 * 1024 * 1024:
                        raise ValueError("manifest too large")
                    file_infos[name] = info
                    continue
                if not _allowed(base, name):
                    raise ValueError(f"unexpected payload file: {name}")
                if info.file_size > 100 * 1024 * 1024:
                    raise ValueError(f"file exceeds 100 MiB limit: {name}")
                if info.file_size and info.compress_size == 0:
                    raise ValueError(f"invalid compressed size: {name}")
                if info.compress_size and info.file_size / info.compress_size > 200:
                    raise ValueError(f"suspicious compression ratio: {name}")
                total_uncompressed += info.file_size
                if total_uncompressed > 1024 * 1024 * 1024:
                    raise ValueError("payload exceeds 1 GiB uncompressed limit")
                file_infos[name] = info
                for index in range(1, len(parts)):
                    allowed_dirs.add("/".join(parts[:index]) + "/")

            if "manifest.json" not in file_infos:
                raise ValueError("manifest missing")
            for name in seen:
                if name.endswith("/") and name not in allowed_dirs:
                    raise ValueError(f"unexpected directory entry: {name}")

            with archive.open(file_infos["manifest.json"]) as manifest_stream:
                manifest_bytes = _read_limited(manifest_stream, 2 * 1024 * 1024)
            manifest = json.loads(
                manifest_bytes,
                object_pairs_hook=_unique_object,
                parse_constant=_reject_constant,
                parse_float=_parse_float,
            )
            if (
                not isinstance(manifest, dict)
                or set(manifest) != {"schema", "base", "files"}
                or not _is_int(manifest["schema"])
                or manifest["schema"] != 1
                or manifest["base"] != base
                or not isinstance(manifest["files"], list)
            ):
                raise ValueError("manifest schema/base mismatch")

            records: dict[str, dict[str, Any]] = {}
            for row in manifest["files"]:
                if not isinstance(row, dict) or set(row) != {"path", "size", "sha256"}:
                    raise ValueError("invalid manifest row")
                path = row["path"]
                if not isinstance(path, str) or not _allowed(base, path) or path in records:
                    raise ValueError(f"invalid or duplicate manifest path: {path!r}")
                if not _is_int(row["size"]) or row["size"] < 0:
                    raise ValueError("invalid manifest size")
                if not isinstance(row["sha256"], str) or not re.fullmatch(r"[0-9a-f]{64}", row["sha256"]):
                    raise ValueError("invalid manifest digest")
                records[path] = row

            actual = set(file_infos) - {"manifest.json"}
            if actual != set(records):
                raise ValueError("manifest/archive file set mismatch")

            for path, row in records.items():
                info = file_infos[path]
                if info.file_size != row["size"]:
                    raise ValueError(f"manifest size mismatch: {path}")
                target = destination.joinpath(*PurePosixPath(path).parts)
                target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                digest = hashlib.sha256()
                written = 0
                flags = os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0)
                descriptor = os.open(target, flags, 0o600)
                with os.fdopen(descriptor, "wb") as output, archive.open(info) as source:
                    while True:
                        chunk = source.read(1024 * 1024)
                        if not chunk:
                            break
                        written += len(chunk)
                        if written > row["size"] or written > 100 * 1024 * 1024:
                            raise ValueError(f"actual decompressed size exceeds limit: {path}")
                        digest.update(chunk)
                        output.write(chunk)
                if written != row["size"] or digest.hexdigest() != row["sha256"]:
                    raise ValueError(f"content digest mismatch: {path}")
                if target.is_symlink() or not target.is_file() or target.stat().st_nlink != 1:
                    raise ValueError(f"unsafe extracted file: {path}")
                os.chmod(target, 0o644)

        required_by_base = {
            "br": {
                "indice/data/meta.json",
                "indice/data/municipios.json",
                "indice/data/subclasses.json",
                "indice/data/lastmod.json",
                "frontend/src/generated/indice-snapshot.json",
            },
            "us": {
                "indice/data-us/meta.json",
                "indice/data-us/counties.json",
                "frontend/src/generated/indice-snapshot.json",
            },
            "uk": {
                "indice/data-uk/meta.json",
                "indice/data-uk/authorities.json",
                "frontend/src/generated/indice-snapshot.json",
            },
        }
        required = required_by_base[base]
        if not required.issubset(records):
            raise ValueError(f"required files missing: {sorted(required - set(records))}")
        stats_prefix = {"br": "indice/data/stats/", "us": "indice/data-us/stats/", "uk": "indice/data-uk/stats/"}[base]
        if not any(path.startswith(stats_prefix) for path in records):
            raise ValueError("no stats files in payload")

        # Parse every JSON file before schema checks; duplicate keys and NaN/Infinity fail closed.
        for path in records:
            if path.endswith(".json"):
                _parse_json(destination / path)
        version = _validate_semantics(base, destination, records)
        branch = f"indice/dados-{base}-{version}-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}"
        return version, branch
    except Exception:
        # A rejected payload must not leave a partial tree available to later steps.
        import shutil
        shutil.rmtree(destination, ignore_errors=True)
        raise


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--zip", required=True, type=Path)
    parser.add_argument("--destination", required=True, type=Path)
    parser.add_argument("--base", required=True, choices=("br", "us", "uk"))
    args = parser.parse_args()
    version, branch = validate_archive(args.zip, args.destination, args.base)
    output = Path(os.environ["GITHUB_OUTPUT"])
    with output.open("a", encoding="utf-8") as stream:
        stream.write(f"version={version}\nbranch={branch}\n")
    print(f"PASS: validated {args.base} data, version {version}; extracted data files only")


if __name__ == "__main__":
    main()
