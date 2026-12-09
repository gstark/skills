---
name: pcb-preorder-review
description: >-
  Pre-order verification runbook and automated-gate design checklist for KiCad +
  JLCPCB PCBA + 3D-printed enclosure projects. Use when setting up PCB check
  scripts or before uploading Gerbers/BOM/CPL and leaving a JLCPCB quote ready
  for payment to prevent CPL rotation bugs, component overdriving, micro-via or
  Standard-PCBA surcharges, and PCB-to-enclosure collisions.
---

# PCB Pre-Order Review Runbook

Run every gate below before telling the user a JLCPCB quote is ready to submit, and build the automated gates into each new PCB project's `check.py` / `justfile`.

## 1. Automated Pre-Flight Gates (Build Into `check.py` / `just order`)
- **Single source of truth between PCB and enclosure:**
  - Never hand-type component bounding boxes in `.scad`. Emit a generated `pcb_keepout.scad` from the PCB script (every tall component's exact `(x, y, w, h, z_height)` in enclosure coordinates, or export the KiCad 3D mesh via `kicad-cli`), and run the housing 3D CSG collision check automatically as part of `just order`.
- **Automated JLCPCB DFM & Economic-PCBA pre-flight:**
  - Inspect every `*.drl` file inside the Gerber zip and assert **all drills are `>= 0.300 mm`** (catches KiCad `*_ThermalVias` footprints that inject `0.20 mm` micro-vias and trigger a `$66.20` surcharge).
  - Query JLCPCB's live catalog API (`https://jlcpcb.com/api/overseas-pcb-order/v1/shoppingCart/smtGood/selectSmtComponentList`) for every LCSC part in the BOM and assert:
    - `stockCount >= 100`
    - `componentProductType == 0` (**Economic PCBA eligible**), unless explicitly allowlisted. Flag any `componentProductType == 2` part (e.g., bottom-pad LGA modules requiring X-ray) and check for a castellated/WROOM equivalent before defaulting to Standard PCBA.
  - Assert every DNP through-hole part (`J*`, `BZ*`, `SW*`) has polarity (`+`/`-`) or Pin-1 / pin-name legends on its insertion silkscreen side (e.g., `B.SilkS` for room-side THT on a single-sided `F.Cu` board).
- **Component rating metadata in `parts.py`:**
  - Require active, power, and inductive parts (`U*`, `Q*`, `D*`, `BZ*`) to declare datasheet rated voltage and max current alongside their supply rail (including fresh-battery peak, e.g., `6.1 V` for 4×AA) so overdriving mismatches (`6.1 V` on a `3.0 V` buzzer) fail loudly.

## 2. Datasheet Electrical & Sourcing Audit
- Never trust schematic comments for voltage or current limits. Verify directly from each part's datasheet:
  - Supply rail max voltage `<=` part rated operating voltage.
  - Peak load current `<=` transistor/driver max current, with base/gate drive sufficient for saturation.
  - Any custom footprint matches the official datasheet land pattern to `<= 0.05 mm` (crop and inspect leader lines at high zoom).
- For DNP / hand-soldered parts (headers, buzzers, switches), verify **live distributor stock** (DigiKey/Mouser) before locking the footprint/pitch.

## 3. Silkscreen & Hand-Solder Usability
- Every DNP through-hole part (`J*`, `BZ*`, `SW*`) must have unambiguous polarity (`+`/`-`) or Pin-1 / pin-name labels on the **insertion silkscreen side** (`B.SilkS`) so headers cannot be soldered backwards.
- Include board version number and author byline on silkscreen, clear of pads and components.

## 4. PCB ↔ Enclosure Clearance Check
- Whenever any PCB footprint, position, or component height changes, update the enclosure's `pcb_model()` (or regenerate `pcb_keepout.scad`) and re-run 3D CSG collision checks across all moving angles **before** uploading to JLCPCB.
- Verify screw heads/bosses (standoffs, gear keepers) have sufficient Z clearance below the PCB face and THT solder joints (counterbore flush where needed).

## 5. Mandatory 4×-Zoom JLCPCB 3D Placement Audit
- **Never approve placements from a full-board screenshot.**
- Crop the live JLCPCB 3D preview to **4× zoom** for every polarized part (`U*`, `D*`, `Q*`, `J*`, `SW*`) and confirm:
  - Connector openings face off the intended board edge with all pins and shield tabs centered on pads/slots.
  - Diode cathode bands (`-`) match the silkscreen cathode bracket and schematic net (`K` vs `A`).
  - Every IC/transistor Pin-1 dot matches its silkscreen marker.
- Also screenshot the Bottom side to confirm insertion-side silkscreen is right-reading and legible.

## 6. JLCPCB Quote-Line Verification
Before handing the Quote & Order page to the user, verify on the live page:
- `Via Covering: $0.00`, `Surface Finish: $0.00`, `PCB Build Time: $0.00` (watch out: changing Surface Finish can silently switch Build Time to `2-3 days +$66.20`).
- `Economic PCBA` selected (when all parts are eligible), `Top Side` only, `Confirm Parts Placement: Yes`.
- Active quote uses the latest Gerber, BOM, and CPL timestamps.

## 7. Independent Second-Model Adversarial Review
- Before the user clicks **Save to Cart**, delegate a read-only pre-order review to a second model with the schematic, custom footprints, Gerbers, BOM/CPL, 4× placement crops, and enclosure SCAD. Fix any blockers and re-verify before final handoff.
