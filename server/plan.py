"""Render one anonymous A4 planning sheet from the validated Saath calculation."""
import json
import sys
from pathlib import Path
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas

data = json.load(sys.stdin)
plan = data["plan"]
regular = "DejaVuSans"
bold = "DejaVuSans-Bold"
for font in (regular, bold):
    path = Path("/usr/share/fonts/truetype/dejavu") / (font + ".ttf")
    pdfmetrics.registerFont(TTFont(font, str(path)))

navy, teal, stone, amber = "#102941", "#00695b", "#506478", "#984308"
W, H = A4
c = Canvas(sys.stdout.buffer, pagesize=A4, pageCompression=1)
c.setTitle("Saath | Family premium plan")
c.setAuthor("Saath")


def box(x, y, w, h, color, radius=0):
    c.setFillColor(HexColor(color))
    c.roundRect(x, H-y-h, w, h, radius, stroke=0, fill=1)


def write(x, y, s, size=10, color=navy, heavy=False, right=False, limit=None):
    font = bold if heavy else regular
    if limit:
        size = min(size, limit * size / max(1, pdfmetrics.stringWidth(s, font, size)))
    c.setFont(font, size)
    c.setFillColor(HexColor(color))
    (c.drawRightString if right else c.drawString)(x, H-y, s)


def money(n):
    digits = str(n)
    left, tail = digits[:-3], digits[-3:]
    while left:
        tail = left[-2:] + "," + tail
        left = left[:-2]
    return "₹" + tail


premium = data["premium"]
shock = data["shock"]
scenario = f"{shock}% income dip in {data['period']}" if shock else "Baseline forecast"
case = "Adjusted savings" if plan["extra"] else "Original savings"
box(0, 0, W, 5, "#ec922f")
write(34, 38, "Saath", 21, navy, True)
write(W-34, 36, "SAMPLE HOUSEHOLD" if data["example"] else "PRIVATE HOUSEHOLD PLAN", 8.6, teal, True, True)
write(34, 77, "Family premium plan", 24, navy, True)
write(34, 98, f"January – December    /    {scenario}    /    {case}", 10, stone)
box(34, 116, W-68, 68, navy, 10)
for i, (label, amount) in enumerate([
    ("Life cover", money(data["cover"])),
    ("Monthly premium", money(premium)),
    ("Months funded", f'{plan["fundedMonths"]} of 12' if premium else "—"),
    ("Funding gap", money(plan["totalShortfall"]) if premium else "—")
]):
    x = 48+i*131
    write(x, 139, label, 9, "#c4d5e2")
    write(x, 165, amount, 14, "#ffdb9f" if i==3 and plan["totalShortfall"] else "#ffffff", True, limit=112)
write(34, 214, "Savings calendar", 14, navy, True)
write(W-34, 214, "Opening reserve   "+money(data["reserve"]), 10, teal, True, True)
cols = (44, 170, 268, 354, 450, W-44)
box(34, 226, W-68, 25, "#ebf0f4", 4)
for i, title in enumerate(["Month", "Income", "Set aside", "Premium", "Reserve left", "Shortfall"]):
    write(cols[i], 242, title, 8.8, stone, True, bool(i))
for i, r in enumerate(plan["rows"]):
    y = 251+i*21
    if r["extra"] or r["shortfall"]:
        box(34, y, W-68, 21, "#e8f6f0" if r["extra"] else "#fff1dd")
    box(34, y+20.5, W-68, .5, "#e0e7ec")
    for j, v in enumerate([r["month"], money(r["income"]), money(r["contribution"]), money(premium), money(r["reserve"]), money(r["shortfall"]) if r["shortfall"] else "—"]):
        color = teal if j == 2 else amber if j == 5 and r["shortfall"] else navy
        write(cols[j], y+14, v, 9.2, color, j==2, bool(j), 79)
write(34, 524, "Total set aside   "+money(plan["contributed"]), 10, navy, True)
write(W-34, 524, "Closing reserve   "+money(plan["closingReserve"]), 10, navy, True, True)
if plan["extra"]:
    additions = "    ·    ".join(r["month"]+" +"+money(r["extra"]) for r in plan["rows"] if r["extra"])
    write(34, 548, "Included above     "+additions, 9.5, teal, True, limit=W-68)
elif not premium:
    write(34, 548, "Enter a premium to assess funding.", 10, amber, True)
elif plan["totalShortfall"]:
    first = next(r["month"] for r in plan["rows"] if r["shortfall"])
    write(34, 548, f'The first gap is in {first}. An extra {money(plan["totalShortfall"])} in the opening reserve would cover all gaps.', 9.2, amber, True, limit=W-68)
else:
    write(34, 548, "The forecast covers all 12 premiums. Confirm actual payment dates with your insurer.", 9.4, teal)
write(34, 585, "Family checklist", 14, navy, True)
write(W-34, 585, f'{plan["ready"]} of 5 marked complete', 9, teal, True, True)
for i, label in enumerate(data["checklistLabels"]):
    y = 609+i*21
    done = data["checklist"][i]
    box(35, y-9, 11, 11, teal if done else "#9aabb9", 2)
    if done:
        write(36, y, "✓", 10, "#ffffff", True)
    else:
        box(36, y-8, 9, 9, "#ffffff", 1)
    write(54, y, label, 9.6, stone if done else navy)
box(34, 715, W-68, 1, "#d7dfe6")
write(34, 739, "How to read this plan", 10, navy, True)
for i, line in enumerate([
    "Savings are capped at 20% of income left after expenses. Each month’s savings precede the premium.",
    "The reserve earns no interest. Shortfalls remain unpaid in this model. Expense deficits are separate.",
    "These figures are estimates. This sheet does not verify cover, make payments or update a nominee."
]):
    write(34, 757+i*14, line, 8.7, stone, limit=W-68)
write(34, 815, "Saath   /   Family planning aid", 8.3, stone, True)
write(W-34, 815, "01   /   01", 8.3, stone, True, True)
c.showPage()
c.save()
