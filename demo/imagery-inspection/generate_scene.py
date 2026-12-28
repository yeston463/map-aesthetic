"""Generate a deterministic synthetic satellite-like scene for imagery-inspection.

Purely synthetic data (no real geography or third-party satellite tiles).
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent / 'data' / 'scene.png'
W, H = 1024, 768


def main():
    rng = np.random.default_rng(42)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)

    # Low-frequency vegetation/soil ground texture
    base = np.zeros((H, W, 3), dtype=np.float32)
    noise = rng.normal(0, 6, (H // 8, W // 8)).astype(np.float32)
    macro = np.asarray(
        Image.fromarray(np.clip(noise * 4 + 128, 0, 255).astype(np.uint8))
        .resize((W, H), Image.Resampling.BICUBIC)
        .filter(ImageFilter.GaussianBlur(8)),
        dtype=np.float32,
    ) - 128
    base[:, :, 0] = 92 + macro * 0.25 + np.sin(xx / 180) * 6
    base[:, :, 1] = 114 + macro * 0.30 + np.cos(yy / 160) * 8
    base[:, :, 2] = 74 + macro * 0.18

    fine = rng.normal(0, 4.5, (H, W, 3)).astype(np.float32)
    img = Image.fromarray(np.clip(base + fine, 0, 255).astype(np.uint8), mode='RGB')
    draw = ImageDraw.Draw(img, 'RGBA')

    # Agricultural parcels
    parcels = [
        ((40, 60, 240, 210), (118, 134, 82, 235)),
        ((248, 60, 430, 190), (138, 126, 86, 235)),
        ((60, 470, 290, 660), (96, 122, 72, 235)),
        ((680, 450, 960, 690), (126, 132, 84, 235)),
        ((690, 80, 940, 260), (74, 98, 64, 235)),
    ]
    for box, color in parcels:
        draw.rectangle(box, fill=color, outline=(72, 84, 58, 180), width=2)

    # Meandering river channel
    river_pts = [
        (360, -20), (390, 110), (470, 210), (440, 340),
        (520, 460), (610, 560), (590, 700), (630, 790),
    ]
    draw.line(river_pts, fill=(138, 130, 108, 220), width=62, joint='curve')
    draw.line(river_pts, fill=(44, 78, 92, 255), width=46, joint='curve')
    draw.line(river_pts, fill=(52, 92, 108, 210), width=24, joint='curve')

    # Urban yard / industrial pad (ROI-02 target)
    draw.rectangle((660, 290, 830, 410), fill=(154, 152, 146, 255), outline=(112, 110, 106, 255), width=2)
    for rx in range(678, 815, 36):
        draw.rectangle((rx, 312, rx + 24, 348), fill=(182, 180, 174, 255), outline=(92, 96, 100, 255))
        draw.rectangle((rx, 362, rx + 24, 392), fill=(132, 136, 140, 255), outline=(88, 92, 96, 255))

    # Straight road corridor crossing river
    draw.line([(0, 360), (1024, 350)], fill=(192, 186, 174, 255), width=10)
    draw.line([(0, 360), (1024, 350)], fill=(224, 220, 210, 255), width=5)

    # Eroded bank scar inside ROI-01
    draw.ellipse((460, 232, 502, 292), fill=(166, 148, 116, 235))

    # Synthetic soft cloud patch (ROI-03)
    cloud = Image.new('L', (W, H), 0)
    cd = ImageDraw.Draw(cloud)
    for cx, cy, rx, ry in [(210, 290, 62, 40), (255, 310, 48, 36), (170, 325, 44, 30)]:
        cd.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=228)
    cloud = cloud.filter(ImageFilter.GaussianBlur(14))
    white = Image.new('RGB', (W, H), (242, 245, 246))
    img = Image.composite(white, img, cloud)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, optimize=True)
    print(f'Wrote {OUT} ({W}x{H})')


if __name__ == '__main__':
    main()
