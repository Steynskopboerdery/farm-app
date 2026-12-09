"""Marks, crops and shrinks the How to use pictures.

Run in the folder where `HELP=1 node shots.cjs` saved <id>.png and boxes.json:
    python3 /home/user/farm-app/.claude/skills/test-in-browser/make-help-images.py /home/user/farm-app/public/help
Each picture gets a red rounded box around the thing to tap with the step number, is cropped to the part of the
screen around it and saved as WebP (about 30-60 KB).
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
boxes = json.load(open('boxes.json'))
font_path = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
font = ImageFont.truetype(font_path, 30) if os.path.exists(font_path) else ImageFont.load_default()
RED = (226, 38, 38)
SCALE = 2          # pictures are taken at deviceScaleFactor 2
CROP_H = 1040      # 520 screen pixels shown per picture

for shot, info in boxes.items():
    im = Image.open(f'{shot}.png').convert('RGB')
    W, H = im.size
    b = info.get('box')
    top = 0
    if b:
        x0, y0 = b['x'] * SCALE - 10, b['y'] * SCALE - 10
        x1, y1 = (b['x'] + b['width']) * SCALE + 10, (b['y'] + b['height']) * SCALE + 10
        x0, y0, x1, y1 = max(6, x0), max(6, y0), min(W - 6, x1), min(H - 6, y1)
        d = ImageDraw.Draw(im)
        d.rounded_rectangle((x0, y0, x1, y1), radius=22, outline=RED, width=7)
        cx, cy = min(W - 30, x1 - 6), max(30, y0 + 4)
        d.ellipse((cx - 26, cy - 26, cx + 26, cy + 26), fill=RED, outline='white', width=3)
        d.text((cx, cy), str(info['n']), fill='white', font=font, anchor='mm')
        mid = (y0 + y1) / 2
        top = int(min(max(0, mid - CROP_H / 2), H - CROP_H))
        if y1 - y0 > CROP_H - 40:   # a big thing (a whole sheet): show it from its top
            top = int(max(0, min(y0 - 40, H - CROP_H)))
    im = im.crop((0, top, W, min(H, top + CROP_H)))
    im = im.resize((im.width * 3 // 4, im.height * 3 // 4), Image.LANCZOS)
    im.save(os.path.join(out, f'{shot}.webp'), 'WEBP', quality=72, method=6)
    print(shot, 'marked' if b else 'NO MARK', os.path.getsize(os.path.join(out, f'{shot}.webp')) // 1024, 'KB')
