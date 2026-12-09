---
name: mural-image-prep
description: Prepares a photo for the Mural wall plotter. Crops to the subject, removes the background, tunes the tones, and simulates the zig-zag print to judge the result. Use when the user wants Mural to draw a photo, or asks to prepare, clean up or optimize an image for a zig-zag or pen plotter drawing.
---

# Prepare a photo for a Mural zig-zag print

Mural draws a photo as horizontal zig-zag lines: a darker area gets taller zig-zags. The print is a coarse halftone, with a line each 3 to 10 mm and a pen of about 1 mm. You prepare the image so that the subject survives the halftone. The user then uploads the prepared image on the Mural page and selects **Optimize**.

The script does each deterministic step. You supply the judgement.

```bash
uv run <this skill's directory>/scripts/prep.py photo.jpg -o out/run1.png --grid
uv run <this skill's directory>/scripts/prep.py photo.jpg -o out/run1.png --width-mm 700 --crop 0.1,0,0.9,1 --subject 0.15,0.05,0.85,1 --gamma 1.6 --solid --lift
```

`--help` lists each option, the order of the steps, and the output fields. A box is `x0,y0,x1,y1` in fractions of the source image, for each option that takes a box. Give each run a new `-o` name, so that you can go back to the best run.

## Steps

1. **Get the inputs.** You need the image path, the drawing width in mm, the pen width, and if the user wants a fast drawing. The drawing width is `safeWidth` in `GET http://<board address>/getState`. If the board does not answer, ask the user one time. With no answer, use 700 mm and a 1.5 mm pen. Pass `--width-mm` and `--pen` in each run, because they set the scale of the simulated print.
2. **Survey.** Run with `--grid` and read the grid image. Decide what the subject is, then the crop box and the subject box. A photo with a transparent background is already cut out: its opaque part is the subject, and it needs no subject box. Run `--grid` again with your boxes: the grid shows them on the source. This step is complete when the crop box frames the subject closely and the subject box holds all of the subject.
3. **Prepare.** Run with your options and read the sheet. The sheet has three panels: source, prepared, print.
4. **Judge the print panel** with the checks below. The print panel is the result. The prepared panel always looks better than the print. Change the options for one failed check and run again. This step is complete when each check passes. After 6 prepare runs, stop, go back to the best run, and name the check that fails.
5. **Report.** Show the sheet to the user and give the path of the prepared image. Give these page settings: renderer **Raster Zig-Zag**, **Match Image Tones** on, **Lift On Background** on if the background is white, **Spacing** at your `--spacing` value, then **Optimize**.

## Checks for the print panel

The sheet shows the wall as from across the room. Read `<output>-print.png` when you must see single lines. Sizes on the wall come from `drawing_mm` in the output.

| Check | Fix when it fails |
|---|---|
| The subject is clear at one glance. | Crop tighter. The subject must fill the frame. |
| Each key feature (an eye, a mouth, a hand) is a separate shape, at least 2 line spacings tall on the wall. | Crop tighter, or use a smaller `--spacing`, or tell the user that the feature is too small. |
| The subject has a light tone, a middle tone and a dark tone. | The print is one dark mass: raise `--gamma` (1.5 to 2.5), add `--local-contrast 2`. The print is pale: lower `--gamma`. |
| The background does not compete with the subject. | Set `--subject`: the background becomes white. Use `--background fade` when the scene gives context. |
| Flat areas (skin, sky, fur, grass) have no ragged noise. | `--smooth-mm` at the line spacing. |
| The subject has no white gaps: no holes in it and no breaks in its edge. | `--solid`. |
| The mask follows the subject. | Subject parts are missing: `--keep` boxes on them. Background stays: `--drop` boxes on it, or a tighter `--subject` box. |

## Limits to tell the user

- **Something in front of the subject** (grass, a fence, a hand) stays in the print, and local contrast makes it stronger. Suggest a different photo.
- **A subject with the tones of its background** gives a mask with straight edges. More `--keep` and `--drop` boxes help. If 3 runs do not fix it, use `--background fade` or no `--subject`, and say why.

## Facts about the renderer

- **White costs nothing.** At a lightness of 94 % or more the renderer draws a flat line, and with Lift On Background it lifts the pen. A white background is the largest saving in drawing time. Simulate it with `--lift`.
- **Ink costs time.** The drawing time follows `mean_darkness`. Between two runs that pass the checks, the one with less ink is faster.
- **The lightest tone is not white.** A line without zig-zags is already ink. With the pen lift, a highlight of 5 mm or more inside the subject prints as a gap.
- **The print reads darker than the image.** Most photos need a gamma above 1.
- **Detail finer than the line spacing does not print.** The prepared image has 2 pixels for each mm. More resolution has no effect.

## Line spacing of the simulation

Use `--spacing 5`. For a fast drawing use `--spacing 8` from the first run. Optimize starts from the Spacing value on the page and can change it to meet the time limit of the user.
