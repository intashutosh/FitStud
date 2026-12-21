import argparse
import json
from collections import Counter
from pathlib import Path

PROJECT_ROOT = Path(r"C:\Users\coder\Documents\Backup\projects_sem5\FitStud")
JSON_PATH = PROJECT_ROOT / "backend" / "src" / "main" / "resources" / "repdb" / "exercises.json"
IMAGES_DIR = PROJECT_ROOT / "frontend" / "assets" / "repdb" / "flat"
TS_PATH = PROJECT_ROOT / "frontend" / "src" / "lib" / "repdb-images.ts"  # hyphenated
PREVIEW_FILE = Path(__file__).resolve().parent / "removed_preview.txt"
REQUIRE_PREFIX = "../../assets/repdb/flat"

# Strict blocklist: only obvious non-gym categories/equipment/IDs
DROP_CATEGORIES = {"stretching"}
DROP_EQUIPMENT = {
    "bosu_ball",
    # Uncomment any below only if you decide you don't want them:
    # "stability_ball",
    # "loop_band",
}

DROP_IDS = {
    # Non-stretching yoga poses
    "boat-pose",
    "bow-pose",
    "chair-pose",
    "crescent-lunge",
    "crow-pose",
    "dancer-pose",
    "dolphin-pose",
    "downward-dog-knee-tuck",
    "downward-dog-to-knee-drive",
    "downward-dog-to-plank",
    "downward-dog-to-upward-dog",
    "eagle-pose",
    "extended-side-angle",
    "half-moon-pose",
    "locust-pose",
    "revolved-chair-pose",
    "revolved-crescent-lunge",
    "supported-shoulderstand",
    "three-legged-dog",
    "tree-pose",
    "warrior-one",
    "warrior-three",
    "warrior-two",
    # Non-stretching pilates exercises
    "pilates-kneeling-side-kick",
    "pilates-leg-pull-back",
    "pilates-leg-pull-front",
    "pilates-roll-over",
    "pilates-side-bend",
    # Rehab / balance / posture holds
    "chin-tuck-hold",
    "heel-to-toe-walk",
    "isometric-neck-side",
    "supported-single-leg-stand",
    "tandem-stance",
}

# Add any ID here if you ever want to protect it from the rules above
KEEP_OVERRIDE_IDS: set[str] = set()


def get_drop_reason(ex: dict) -> str | None:
    ex_id = ex.get("id", "")
    if ex_id in KEEP_OVERRIDE_IDS:
        return None
    cat = (ex.get("category") or "").lower()
    if cat in DROP_CATEGORIES:
        return f"category={cat}"
    eq = (ex.get("equipment") or "").lower()
    if eq in DROP_EQUIPMENT:
        return f"equipment={eq}"
    if ex_id in DROP_IDS:
        return "non_gym_blocklist"
    return None


def build_ts_content(exercises: list[dict], available_images: set[str]) -> tuple[str, int, list[str]]:
    lines = [
        "// Generated from RepDB's free-tier exercises.json. Keep require() paths static for Metro.",
        "// Values are local bundled assets; use main when start/peak are unavailable.",
        "export type RepDbExerciseImages = { start?: number; peak?: number; main?: number };",
        "",
        "export const REPDB_EXERCISE_IMAGES: Record<string, RepDbExerciseImages> = {",
    ]
    written = 0
    missing: list[str] = []

    for ex in sorted(exercises, key=lambda x: x["id"]):
        flat = (ex.get("images") or {}).get("flat") or {}
        parts = []
        for key in ("start", "peak", "main"):
            rel_path = flat.get(key)
            if not rel_path:
                continue
            fname = Path(rel_path).name
            if fname not in available_images:
                missing.append(fname)
                continue
            parts.append(f"{key}: require('{REQUIRE_PREFIX}/{fname}')")

        if parts:
            lines.append(f'  "{ex["id"]}": {{ {", ".join(parts)} }},')
            written += 1

    lines.extend([
        "};",
        "",
        "export function getRepDbExerciseImage(repdbId?: string | null): number | null {",
        "  if (!repdbId) return null;",
        "  const images = REPDB_EXERCISE_IMAGES[repdbId];",
        "  if (!images) return null;",
        "  return images.main ?? images.start ?? images.peak ?? null;",
        "}",
        "",
    ])
    return "\n".join(lines), written, missing


def main() -> None:
    parser = argparse.ArgumentParser(description="Safe strict-blocklist cleanup for RepDB JSON, images, and TS map.")
    parser.add_argument(
        "--apply",
        action="store_true",
        help="Write updated exercises.json, delete unused .webp files, and update repdb-images.ts.",
    )
    args = parser.parse_args()

    for path in (JSON_PATH, IMAGES_DIR, TS_PATH):
        if not path.exists():
            raise FileNotFoundError(f"Expected path not found: {path}")

    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    exercises = data.get("exercises", [])

    kept: list[dict] = []
    removed: list[tuple[dict, str]] = []

    for ex in exercises:
        reason = get_drop_reason(ex)
        if reason:
            removed.append((ex, reason))
        else:
            kept.append(ex)

    # Collect image filenames referenced by kept exercises
    keep_images: set[str] = set()
    for ex in kept:
        flat = (ex.get("images") or {}).get("flat") or {}
        for rel_path in flat.values():
            if rel_path:
                keep_images.add(Path(rel_path).name)

    disk_files = [p for p in IMAGES_DIR.iterdir() if p.is_file()]
    disk_names = {p.name for p in disk_files}
    images_to_delete = [p for p in disk_files if p.name not in keep_images]
    missing_on_disk = keep_images - disk_names

    # Always write preview list so you can inspect every removal
    preview_lines = [
        f"Original: {len(exercises)} | Keep: {len(kept)} | Remove: {len(removed)}",
        f"Images on disk: {len(disk_files)} | Keep: {len(disk_names & keep_images)} | Delete: {len(images_to_delete)}",
        "-" * 90,
    ]
    for ex, reason in sorted(removed, key=lambda item: (item[1], item[0]["id"])):
        preview_lines.append(f"{ex['id']:<40} | {ex.get('name_en', ''):<36} | {reason}")
    PREVIEW_FILE.write_text("\n".join(preview_lines) + "\n", encoding="utf-8")

    print(f"Exercises : {len(exercises)} total -> {len(kept)} keep, {len(removed)} remove")
    for reason, count in sorted(Counter(r for _, r in removed).items()):
        print(f"  - {reason:<22}: {count}")
    print(f"Images    : {len(disk_files)} on disk -> {len(disk_names & keep_images)} keep, {len(images_to_delete)} delete")
    if missing_on_disk:
        print(f"Warning   : {len(missing_on_disk)} referenced image(s) missing on disk (e.g. {sorted(missing_on_disk)[:5]})")
    print(f"Preview   : {PREVIEW_FILE}")

    if not args.apply:
        print("\n[DRY RUN] Nothing modified. Open removed_preview.txt to verify, then re-run with --apply.")
        return

    # 1. Update exercises.json (preserves original order for a minimal git diff)
    out_data = dict(data)
    out_data["count"] = len(kept)
    out_data["exercises"] = kept
    JSON_PATH.write_text(json.dumps(out_data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    # 2. Delete unreferenced images
    freed_bytes = 0
    for p in images_to_delete:
        freed_bytes += p.stat().st_size
        p.unlink()

    # 3. Regenerate repdb-images.ts against kept exercises & remaining disk files
    remaining_names = {p.name for p in IMAGES_DIR.iterdir() if p.is_file()}
    ts_content, ts_count, skipped = build_ts_content(kept, remaining_names)
    TS_PATH.write_text(ts_content, encoding="utf-8")

    print("\nApplied changes:")
    print(f"  - Updated JSON   : {JSON_PATH} ({len(kept)} exercises)")
    print(f"  - Deleted images : {len(images_to_delete)} files ({freed_bytes / (1024 * 1024):.2f} MB freed)")
    print(f"  - Updated TS map : {TS_PATH} ({ts_count} entries)")
    if skipped:
        print(f"  - Skipped missing image refs in TS map: {len(skipped)}")


if __name__ == "__main__":
    main()