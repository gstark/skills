---
name: bambu-slice
description: Slice and export 3D models with the Bambu Studio CLI. Use when the user wants to slice an STL or 3MF, make G-code or a sliced 3MF, or pick printer, process and filament settings from the command line.
---

# Bambu Studio CLI

Binary: `/Applications/BambuStudio.app/Contents/MacOS/BambuStudio`

## Usage Pattern

```bash
/Applications/BambuStudio.app/Contents/MacOS/BambuStudio [OPTIONS] [file.3mf/file.stl ...]
```

## Settings & Filaments

- `--load-settings "machine.json;process.json"` — load process/machine settings
- `--load-filaments "filament1.json;filament2.json;..."` — load filament configs
- `--load-filament-ids "1,2,3,1"` — assign filament ids per object
- `--load-defaultfila 1` — use first filament as default for unassigned objects

Priority: CLI flags > --load-settings/--load-filaments > values embedded in 3mf

## Transforms

- `--scale factor` — scale model by float factor
- `--rotate degrees` — rotate around Z axis
- `--rotate-x degrees` / `--rotate-y degrees`
- `--arrange 1` — auto-arrange on plate (0=disable, 1=enable)
- `--orient 1` — auto-orient (0=disable, 1=enable)
- `--ensure-on-bed` — lift objects partially below bed
- `--repetitions count` — repeat whole model
- `--clone-objects "1,3,1,10"` — clone objects from load list

## Slicing

- `--slice 0` — slice all plates (use `i` for plate index)
- `--no-check` — skip validity/gcode conflict checks
- `--mstpp seconds` — max slicing time per plate
- `--mtcpp count` — max triangle count per plate

## Export

- `--export-3mf output.3mf` — export as 3MF
- `--export-stl` — export all objects as single STL
- `--export-stls` — export objects as multiple STLs
- `--export-png 0` — export plate thumbnails (0=all, i=plate i)
- `--export-slicedata dir/` — export slice data to directory
- `--export-settings settings.json` — dump current settings
- `--outputdir dir/` — set output directory for all exports
- `--min-save 1` — export 3mf with minimum size

## Info & Debug

- `--info` — print model information
- `--debug level` — 0:fatal, 1:error, 2:warning, 3:info, 4:debug, 5:trace
- `--pipe pipename` — send progress to named pipe

## Timelapse & Multicolor

- `--enable-timelapse` — enable timelapse for this slice
- `--allow-multicolor-oneplate` — allow multiple colors on one plate
- `--allow-mix-temp 1` — allow mixed high/low temp filaments

## Downward Compatibility

- `--downward-check` — check machine downward compatibility
- `--downward-settings "machine1.json;machine2.json;..."` — machines to check against

## Camera (for PNG export)

- `--camera-view angle` — 0:Iso, 1:Top_Front, 2:Left, 3:Right, 10-12:Iso variants

## Example: Headless Slice & Export

```bash
/Applications/BambuStudio.app/Contents/MacOS/BambuStudio \
  --load-settings machine.json \
  --load-filaments filament.json \
  --slice 0 \
  --export-3mf output.3mf \
  input.stl
```

## Example: Scale, Arrange, Slice, Export PNG

```bash
/Applications/BambuStudio.app/Contents/MacOS/BambuStudio \
  --scale 1.5 \
  --arrange 1 \
  --orient 1 \
  --slice 0 \
  --export-png 0 \
  --outputdir ./output \
  model.stl
```
