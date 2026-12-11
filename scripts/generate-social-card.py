from PIL import Image, ImageDraw, ImageFont

image = Image.new("RGB", (1200, 630), "#790d16")
draw = ImageDraw.Draw(image)
for y in range(630):
    ratio = y / 630
    draw.line((0, y, 1200, y), fill=(int(121 - 40 * ratio), int(13 + 15 * ratio), int(22 + 12 * ratio)))
for x in range(-50, 1300, 90):
    draw.line([(x, 0), (x + 210, 210)], fill="#b68a4a", width=3)
    draw.line([(x + 8, 0), (x + 218, 210)], fill="#d5232c", width=2)
draw.rounded_rectangle((60, 140, 1140, 550), radius=34, fill="#f8f3ec")
draw.rectangle((60, 520, 1140, 550), fill="#b5121b")
for x in range(80, 1120, 48):
    draw.polygon([(x, 535), (x + 20, 524), (x + 40, 535), (x + 20, 546)], outline="#f8f3ec", width=2)
font_path = "C:/Windows/Fonts/arial.ttf"
bold_path = "C:/Windows/Fonts/arialbd.ttf"
draw.text((105, 205), "MARTAROMBO ONLINE", font=ImageFont.truetype(bold_path, 68), fill="#790d16")
draw.text((110, 310), "Ruang Percakapan Batak", font=ImageFont.truetype(font_path, 39), fill="#282321")
draw.text((110, 385), "Berbincang • Marga • Tarombo • Budaya", font=ImageFont.truetype(font_path, 27), fill="#6c5149")
image.save("public/social-card.png", optimize=True)

icon = Image.new("RGBA", (64, 64), "#790d16")
pen = ImageDraw.Draw(icon)
pen.line([(32, 6), (11, 25), (32, 57), (53, 25), (32, 6)], fill="#f8f3ec", width=4, joint="curve")
pen.line([(11, 25), (53, 25)], fill="#f8f3ec", width=3)
pen.line([(32, 6), (32, 55)], fill="#f8f3ec", width=3)
icon.save("src/app/favicon.ico", sizes=[(16, 16), (32, 32), (64, 64)])
