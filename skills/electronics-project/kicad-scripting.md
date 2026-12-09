# KiCad scripting

Check the KiCad version first. The pcbnew API changes between major versions. These facts are for KiCad 10 on macOS.

## Paths

| Tool | Path |
| ---- | ---- |
| Python with pcbnew | `/Applications/KiCad/KiCad.app/Contents/Frameworks/Python.framework/Versions/3.9/bin/python3` |
| kicad-cli | `/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli` |

- Filter the pcbnew output with `grep -v "swig\|assert\|Debug:"`, and the kicad-cli output with `grep -v Fontconfig`.
- KiCad must be closed when a script writes the PCB or the schematic. Make each writing script stop if KiCad has the project open.
- To debug a pcbnew crash, run Python with `-X faulthandler`.
- `--exit-code-violations` always gives a nonzero exit code. Read the JSON report instead.

## pcbnew API

- `fp.GetFPID().GetLibNickname()` returns a UTF8 object. Use `str()` before you compare it.
- `fp.GetFieldByName()` does not exist. Loop over `fp.GetFields()` and use `f.GetName()`.
- To add a field: `pcbnew.PCB_FIELD(fp, pcbnew.FIELD_T_USER, "Name")`, then `fp.Add(field)`.
- `fp.FootprintNeedsUpdate(libfp)` works. `pcbnew.FootprintLoad(libpath, name)` loads a library footprint.
- The DNP attribute flag is `FP_DNP` = 64.
- KiCad flips a footprint to the bottom with a top-to-bottom mirror. A left-to-right mirror is the same as a top-to-bottom mirror plus 180°. Bottom parts get the wrong rotation in the placement file if a script uses the other mirror.
- A footprint update from the library resets the silkscreen text of the footprint. Run the silkscreen script again after it.

## Freerouting

- Image names with `::` in the DSN file make Freerouting turn parts 180°. Rename them before export.
- The DSN export writes only the first outline of a zone.
- Planes in the DSN file become power planes, and Freerouting connects them only with vias. Add the planes after the import if you want normal routes.
- Before a new route, delete all tracks, vias, and the planes.

## 3D views

- `kicad-cli pcb export glb` gives a model for a web viewer. Its solder mask is semi-transparent and the silkscreen sits just above it. Make both opaque and two-sided in the viewer, and draw the silkscreen last, or the labels do not show.
- The artifact host does not accept `.glb` files. Pack the model as base64 in a `.js` file.

## Shell

- Write multi-step scripts in bash, not zsh. In zsh, `set -- $var` does not split words, and `$name:x` is a modifier.
