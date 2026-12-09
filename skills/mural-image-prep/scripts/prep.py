# /// script
# requires-python = ">=3.10"
# dependencies = ["opencv-python-headless>=4.8", "numpy", "pillow"]
# ///
"""Prepares a photo for the zig-zag renderer of the Mural wall plotter.

Writes three files:
  <output>            the prepared image (gray PNG) that the user uploads
  <output>-sheet.png  source, prepared image and simulated zig-zag print, at most 2000 px
  <output>-print.png  the simulated print alone, 4 px for each mm

A box is x0,y0,x1,y1 in fractions (0..1) of the source image, for each option that takes a box.

Order of the steps: crop, smooth, local contrast, levels, gamma, solid, background.

Output fields: drawing_mm is the size on the wall, lines the count of zig-zag lines at --spacing,
white_part the part of the drawing that is white (no zig-zag there, no line with --lift),
mean_darkness the ink load (the drawing time follows it).
"""
import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageOps

PX_PER_MM = 2        # of the prepared image; the pen cannot print finer detail
SIM_PX_PER_MM = 4    # of the simulated print
WHITE_DARKNESS = 0.06  # the renderer draws a flat line, or lifts the pen, at or below this
MIN_LIFT_RUN = 5       # samples of 1 mm
SOLID_DARKNESS = 0.1   # the lightest tone of a subject with --solid
SHEET_PX = 2000        # an agent sees an image at 2000 px at most


def box(text):
    values = [float(v) for v in text.split(',')]
    if len(values) != 4 or not (0 <= values[0] < values[2] <= 1 and 0 <= values[1] < values[3] <= 1):
        raise argparse.ArgumentTypeError('a box is x0,y0,x1,y1 with 0 <= x0 < x1 <= 1 and 0 <= y0 < y1 <= 1')
    return values


def load(path):
    """RGB uint8, upright, with transparent pixels on white, and the alpha (0..1) of an image
    with a transparent background (more than 2 % of it), else None."""
    image = ImageOps.exif_transpose(Image.open(path)).convert('RGBA')
    white = Image.new('RGBA', image.size, (255, 255, 255, 255))
    alpha = np.asarray(image.getchannel('A'), np.float32) / 255
    return np.asarray(Image.alpha_composite(white, image).convert('RGB')), (alpha if (alpha < 0.5).mean() > 0.02 else None)


def to_px(b, w, h):
    return round(b[0] * w), round(b[1] * h), round(b[2] * w), round(b[3] * h)


def inside(b, frame):
    """Box `b` in fractions of the box `frame`. Both come in fractions of the source."""
    fx0, fy0, fx1, fy1 = frame
    clip = lambda v, low, high: (min(max(v, low), high) - low) / (high - low)
    return [clip(b[0], fx0, fx1), clip(b[1], fy0, fy1), clip(b[2], fx0, fx1), clip(b[3], fy0, fy1)]


def grid_sheet(rgb, boxes, path):
    """The source with a grid each 10 % to read box fractions from, and the boxes of this run."""
    scale = 1400 / max(rgb.shape[:2])
    out = cv2.cvtColor(cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2BGR)
    h, w = out.shape[:2]

    def text(label, at, color):
        cv2.putText(out, label, at, cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 3, cv2.LINE_AA)
        cv2.putText(out, label, at, cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1, cv2.LINE_AA)

    for i in range(1, 10):
        x, y = round(w * i / 10), round(h * i / 10)
        for p0, p1 in (((x, 0), (x, h)), ((0, y), (w, y))):
            cv2.line(out, p0, p1, (0, 0, 0), 2)
            cv2.line(out, p0, p1, (0, 255, 255), 1)
        text(f'x .{i}', (x + 4, 16), (0, 255, 255))
        text(f'y .{i}', (4, y - 5), (0, 255, 255))
    for label, b, color in boxes:
        x0, y0, x1, y1 = to_px(b, w, h)
        cv2.rectangle(out, (x0, y0), (x1 - 1, y1 - 1), (0, 0, 0), 5)
        cv2.rectangle(out, (x0, y0), (x1 - 1, y1 - 1), color, 3)
        text(label, (x0 + 6, y0 + 36), color)
    cv2.imwrite(str(path), out)


def subject_mask(rgb, subject, keep, drop, feather_px):
    """0..1 mask of the subject. GrabCut learns the colors of the subject and of the background:
    outside `subject` and in `drop` is background, `keep` is subject, the rest it decides."""
    scale = min(1.0, 500 / max(rgb.shape[:2]))
    small = cv2.resize(rgb, None, fx=scale, fy=scale, interpolation=cv2.INTER_AREA)
    h, w = small.shape[:2]
    mask = np.full((h, w), cv2.GC_BGD, np.uint8)
    for boxes, label in (([subject], cv2.GC_PR_FGD), (keep, cv2.GC_FGD), (drop, cv2.GC_BGD)):
        for b in boxes:
            x0, y0, x1, y1 = to_px(b, w, h)
            mask[y0:y1, x0:x1] = label
    cv2.grabCut(cv2.cvtColor(small, cv2.COLOR_RGB2BGR), mask, None, np.zeros((1, 65)), np.zeros((1, 65)), 6, cv2.GC_INIT_WITH_MASK)
    fg = ((mask == cv2.GC_FGD) | (mask == cv2.GC_PR_FGD)).astype(np.uint8)
    # Only the largest piece, with its holes filled: loose specks print as stray dashes.
    count, labels, stats, _ = cv2.connectedComponentsWithStats(fg)
    if count > 1:
        fg = (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    contours, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    cv2.drawContours(fg, contours, -1, 1, cv2.FILLED)
    for b in drop:
        x0, y0, x1, y1 = to_px(b, w, h)
        fg[y0:y1, x0:x1] = 0
    full = cv2.resize(fg.astype(np.float32), (rgb.shape[1], rgb.shape[0]), interpolation=cv2.INTER_LINEAR)
    return cv2.GaussianBlur(full, (0, 0), max(0.5, feather_px)) if feather_px > 0 else full


def lightness_of(reflectance):
    r = np.clip(reflectance, 0, 1)
    return np.where(r <= 0.0031308, 12.92 * r, 1.055 * np.power(r, 1 / 2.4) - 0.055)


def reflectance_of(lightness):
    l = np.clip(lightness, 0, 1)
    return np.where(l <= 0.04045, l / 12.92, np.power((l + 0.055) / 1.055, 2.4))


def draw_lines(canvas, darkness_rows, ys_mm, to_displacement, lift=False):
    """Draws the center line of one zig-zag for each row of darkness (a sample each 1 mm), as the
    renderer does: a peak each 1 mm, to alternate sides of the line. With `lift`, the pen lifts
    over white at the ends of a line and over white runs of MIN_LIFT_RUN samples or more."""
    k = SIM_PX_PER_MM
    for y, darkness in zip(ys_mm, darkness_rows):
        n = darkness.size
        white = darkness <= WHITE_DARKNESS
        side = np.where(np.arange(n) % 2 == 0, 1.0, -1.0)
        displacement = np.where(white, 0, to_displacement(darkness))
        points = np.stack([np.arange(n) * k, (y + side * displacement) * k], axis=1)
        down = np.ones(n, bool)
        if lift:
            edges = np.flatnonzero(np.diff(np.concatenate([[False], white, [False]]).astype(np.int8)))
            for start, end in zip(edges[::2], edges[1::2]):
                if end - start >= MIN_LIFT_RUN or start == 0 or end == n:
                    down[start:end] = False
        edges = np.flatnonzero(np.diff(np.concatenate([[False], down, [False]]).astype(np.int8)))
        strokes = [np.round(points[start:end] * 16).astype(np.int32) for start, end in zip(edges[::2], edges[1::2])]
        cv2.polylines(canvas, strokes, False, 0, thickness=1, lineType=cv2.LINE_8, shift=4)


def inked(center_lines, pen_mm):
    """The print of a round pen along the center lines (0 on white 255). OpenCV line widths are
    not exact, so the ink comes from the distance to the center line."""
    distance = cv2.distanceTransform(center_lines, cv2.DIST_L2, 5)
    coverage = np.clip(pen_mm * SIM_PX_PER_MM / 2 + 0.5 - distance, 0, 1)
    return np.round(255 * (1 - coverage)).astype(np.uint8)


def tone_curve(spacing, amplitude, pen_mm):
    """darkness -> displacement [mm], so that equal steps of darkness print as equal steps of
    lightness (Match Image Tones of the page). The ink coverage is measured on drawn patches."""
    k = SIM_PX_PER_MM
    amplitudes = np.linspace(0, amplitude, 13)
    rows = 8
    coverage = []
    for a in amplitudes:
        patch = np.full((round(rows * spacing * k), 60 * k), 255, np.uint8)
        ys = (np.arange(rows) + 0.5) * spacing
        draw_lines(patch, [np.ones(61)] * rows, ys, lambda d: d * a)
        middle = inked(patch, pen_mm)[round(2 * spacing * k):round(6 * spacing * k), 10 * k:50 * k]
        coverage.append(1 - middle.mean() / 255)
    coverage = np.maximum.accumulate(np.array(coverage))
    light, dark = lightness_of(1 - coverage[0]), lightness_of(1 - coverage[-1])

    def to_displacement(darkness):
        target = 1 - reflectance_of(light - np.clip(darkness, 0, 1) * (light - dark))
        return np.interp(target, coverage, amplitudes)

    return to_displacement


def simulate(gray, spacing, amplitude, pen_mm, lift):
    """The zig-zag print of a prepared image (uint8 at PX_PER_MM), white paper and black ink."""
    h_mm, w_mm = gray.shape[0] / PX_PER_MM, gray.shape[1] / PX_PER_MM
    darkness = 1 - gray.astype(np.float32) / 255
    ys = np.arange(spacing / 2, h_mm, spacing)
    xs_px = np.clip((np.arange(0, int(w_mm) + 1) * PX_PER_MM).astype(int), 0, gray.shape[1] - 1)
    rows = []
    for y in ys:
        y0 = max(0, round((y - 0.5) * PX_PER_MM))
        rows.append(darkness[y0:y0 + PX_PER_MM].mean(axis=0)[xs_px])
    canvas = np.full((round(h_mm * SIM_PX_PER_MM), round(w_mm * SIM_PX_PER_MM)), 255, np.uint8)
    draw_lines(canvas, rows, ys, tone_curve(spacing, amplitude, pen_mm), lift)
    return inked(canvas, pen_mm)


def sheet(panels, path):
    """The panels with a label above each one, in the row or the column that shows them largest
    within SHEET_PX."""
    h, w = panels[0][1].shape[:2]
    n, label_px, gap = len(panels), 34, 12
    row_scale = min((SHEET_PX - n * gap) / (n * w), (SHEET_PX - label_px) / h)
    column_scale = min((SHEET_PX - gap) / w, (SHEET_PX - n * label_px) / (n * h))
    column = column_scale > row_scale
    scale = min(1.0, max(row_scale, column_scale))
    size = (int(w * scale), int(h * scale))
    tiles = []
    for label, image in panels:
        tile = cv2.resize(image, size, interpolation=cv2.INTER_AREA)
        tile = cv2.copyMakeBorder(tile, label_px, 0, gap // 2, gap // 2, cv2.BORDER_CONSTANT, value=40)
        cv2.putText(tile, label, (10, 23), cv2.FONT_HERSHEY_SIMPLEX, 0.6, 255, 1, cv2.LINE_AA)
        tiles.append(tile)
    cv2.imwrite(str(path), np.vstack(tiles) if column else np.hstack(tiles))


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument('input', type=Path)
    p.add_argument('-o', '--output', type=Path, help='prepared image (PNG). Default: <input>-mural.png')
    p.add_argument('--grid', action='store_true', help='only write <output>-grid.png: the source with a 10 %% grid and the boxes of this command')
    p.add_argument('--width-mm', type=float, default=700, help='width of the drawing on the wall: safeWidth of the board (default 700)')
    p.add_argument('--crop', type=box, default=[0, 0, 1, 1], help='part of the source to draw')
    p.add_argument('--subject', type=box, help='box around the subject. All outside it becomes background. A photo with a transparent background needs no box: its opaque part is the subject')
    p.add_argument('--keep', type=box, action='append', default=[], help='box that is subject for certain (repeat it)')
    p.add_argument('--drop', type=box, action='append', default=[], help='box that is background for certain (repeat it)')
    p.add_argument('--background', choices=['white', 'fade', 'keep'], default='white', help='what the background becomes when --subject is set (default white)')
    p.add_argument('--fade', type=float, default=0.7, help='with --background fade: 0 keeps the background, 1 is white (default 0.7)')
    p.add_argument('--feather-mm', type=float, default=3, help='soft edge of the subject on the wall (default 3)')
    p.add_argument('--solid', action='store_true', help='no white in the subject (in all of the image when it has no subject): its lightest tone is 90 %%, so it has no gaps')
    p.add_argument('--smooth-mm', type=float, default=0, help='flatten texture finer than this and keep edges (0 = off, try the line spacing)')
    p.add_argument('--local-contrast', type=float, default=0, help='CLAHE clip limit (0 = off, 1.5 mild, 3 strong). It also makes highlights whiter: add --solid')
    p.add_argument('--levels', default='0.5,99.5', help="percentiles of the subject that become black and white, or 'none' (default 0.5,99.5)")
    p.add_argument('--gamma', type=float, default=1, help='above 1 lightens the midtones, below 1 darkens them (default 1)')
    p.add_argument('--spacing', type=float, default=5, help='line spacing of the simulated print in mm (default 5)')
    p.add_argument('--amplitude', type=float, help='amplitude of the simulated print in mm (default 0.75 of the spacing)')
    p.add_argument('--lift', action='store_true', help='simulate Lift On Background: no line over white')
    p.add_argument('--pen', type=float, default=1.5, help='pen width of the simulated print in mm (default 1.5)')
    args = p.parse_args()

    output = args.output or args.input.with_name(args.input.stem + '-mural.png')
    stem = output.with_suffix('')
    rgb, alpha = load(args.input)
    if args.grid:
        boxes = [('crop', args.crop, (255, 255, 255))] if args.crop != [0, 0, 1, 1] else []
        boxes += [('subject', args.subject, (0, 255, 0))] if args.subject else []
        boxes += [('keep', b, (255, 160, 0)) for b in args.keep] + [('drop', b, (0, 0, 255)) for b in args.drop]
        grid_path = Path(f'{stem}-grid.png')
        grid_sheet(rgb, boxes, grid_path)
        print(json.dumps({'grid': str(grid_path), 'source_px': [rgb.shape[1], rgb.shape[0]]}))
        return

    x0, y0, x1, y1 = to_px(args.crop, rgb.shape[1], rgb.shape[0])
    rgb = rgb[y0:y1, x0:x1]
    width_px = round(args.width_mm * PX_PER_MM)
    scale = width_px / rgb.shape[1]
    size = (width_px, max(1, round(rgb.shape[0] * scale)))
    interpolation = cv2.INTER_AREA if scale < 1 else cv2.INTER_CUBIC
    rgb = cv2.resize(rgb, size, interpolation=interpolation)
    source_gray = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
    gray = source_gray.copy()

    if args.smooth_mm > 0:
        sigma = args.smooth_mm * PX_PER_MM / 2
        for _ in range(2):
            gray = cv2.bilateralFilter(gray, 0, 30, sigma)
    if args.local_contrast > 0:
        tiles = max(2, round(max(gray.shape) / (150 * PX_PER_MM)))
        gray = cv2.createCLAHE(clipLimit=args.local_contrast, tileGridSize=(tiles, tiles)).apply(gray)

    # A cut-out photo brings its own mask.
    mask = cv2.resize(alpha[y0:y1, x0:x1], size, interpolation=interpolation) if alpha is not None else None
    if args.subject:
        in_crop = lambda b: inside(b, args.crop)
        mask = subject_mask(rgb, in_crop(args.subject), [in_crop(b) for b in args.keep],
                            [in_crop(b) for b in args.drop], args.feather_mm * PX_PER_MM)
    value = gray.astype(np.float32)
    if args.levels != 'none':
        low, high = (float(v) for v in args.levels.split(','))
        subject_values = value[mask > 0.5] if mask is not None and (mask > 0.5).any() else value
        black, white = np.percentile(subject_values, [low, high])
        if white > black:
            value = np.clip((value - black) / (white - black), 0, 1) * 255
    if args.gamma != 1:
        value = 255 * np.power(value / 255, 1 / args.gamma)
    if args.solid:
        value = np.minimum(value, 255 * (1 - SOLID_DARKNESS))
    if mask is not None and args.background != 'keep':
        background = 255 if args.background == 'white' else value + (255 - value) * args.fade
        if args.solid:
            # The soft edge of the mask would fade the subject to white. Keep the subject solid
            # up to the middle of the edge, and white from there.
            mask = (mask > 0.5).astype(np.float32)
        value = value * mask + background * (1 - mask)
    prepared = np.clip(np.round(value), 0, 255).astype(np.uint8)
    cv2.imwrite(str(output), prepared)

    amplitude = args.amplitude if args.amplitude is not None else round(args.spacing * 0.75 * 2) / 2
    print_sim = simulate(prepared, args.spacing, amplitude, args.pen, args.lift)
    sim_path, sheet_path = Path(f'{stem}-print.png'), Path(f'{stem}-sheet.png')
    cv2.imwrite(str(sim_path), print_sim)
    sheet([('source', source_gray), ('prepared', prepared),
           (f'print: spacing {args.spacing:g}, amplitude {amplitude:g}, pen {args.pen:g} mm' + (', lift' if args.lift else ''), print_sim)],
          sheet_path)

    darkness = 1 - prepared.astype(np.float32) / 255
    print(json.dumps({
        'prepared': str(output),
        'sheet': str(sheet_path),
        'print': str(sim_path),
        'drawing_mm': [round(args.width_mm), round(prepared.shape[0] / PX_PER_MM)],
        'lines': int(prepared.shape[0] / PX_PER_MM / args.spacing),
        'white_part': round(float((darkness <= WHITE_DARKNESS).mean()), 3),
        'mean_darkness': round(float(darkness.mean()), 3),
    }, indent=1))


if __name__ == '__main__':
    sys.exit(main())
