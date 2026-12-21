from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

root = Path(__file__).resolve().parent.parent
image = Image.new('RGB', (1200, 630), '#F4F1EA')
draw = ImageDraw.Draw(image)
def font(size, bold=False):
    names = ['C:/Windows/Fonts/arialbd.ttf' if bold else 'C:/Windows/Fonts/arial.ttf',
             '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf' if bold else '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf']
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default(size=size)

draw.ellipse((770, 40, 1300, 570), fill='#DDEABF')
draw.ellipse((815, 85, 1255, 525), outline='#A9BB82', width=3)
draw.rounded_rectangle((860, 125, 1160, 455), radius=32, fill='#FAF8F3', outline='#D7D1C5', width=3)
draw.rounded_rectangle((920, 192, 1095, 365), radius=42, fill='#E8F2D2')
draw.polygon([(1018, 214), (956, 298), (1004, 298), (995, 342), (1062, 259), (1015, 259)], fill='#1C1917')
draw.rounded_rectangle((65, 78, 153, 166), radius=25, fill='#E8F2D2')
draw.polygon([(119, 91), (88, 133), (111, 133), (107, 154), (139, 113), (116, 113)], fill='#1C1917')
draw.text((172, 91), 'EVIO', font=font(62, True), fill='#1C1917')
draw.text((65, 230), 'EV charging,', font=font(65, True), fill='#1C1917')
draw.text((65, 310), 'connected.', font=font(65, True), fill='#638027')
draw.text((68, 437), 'Find chargers and plan your journey.', font=font(27), fill='#625F56')
image.save(root / 'public' / 'evio-share.png', optimize=True)
