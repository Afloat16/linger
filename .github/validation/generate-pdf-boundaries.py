from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase import pdfdoc
from reportlab.pdfbase.cidfonts import UnicodeCIDFont
from reportlab.pdfbase.ttfonts import TTFont

out = Path(__file__).parent / "text-boundaries.pdf"
c = canvas.Canvas(str(out), invariant=1, pageCompression=0, pagesize=(612, 792))
# Keep embedded font bytes ASCII without changing any decoded PDF stream.
c._doc.defaultStreamFilters = [pdfdoc.PDFBase85Encode]
c.setTitle("PDF text boundary regression cases")

def form(name, text, font="Helvetica", size=12):
    c.beginForm(name, 0, -100, 500, 100)
    c.setFont(font, size)
    c.drawString(0, 0, text)
    c.endForm()

def place(name, x, y):
    c.saveState()
    c.translate(x, y)
    c.doForm(name)
    c.restoreState()

form("header", "Header line")
form("body", "Body line")
place("header", 72, 720)
place("body", 72, 700)
c.showPage()

form("left", "LeftBox")
form("right", "RightBox")
place("left", 72, 720)
place("right", 250, 720)
c.showPage()

c.setFont("Helvetica", 12)
c.drawString(72, 720, "See diagram")
form("label", "Figure label")
c.saveState()
c.translate(72, 600)
c.scale(1.5, 1.5)
c.doForm("label")
c.restoreState()
c.showPage()

c.setFont("Helvetica", 12)
c.drawString(400, 720, "$1,250.00")
c.drawString(72, 720, "Total")
c.showPage()

c.setFont("Helvetica", 24)
c.drawString(72, 720, "Title")
c.setFont("Helvetica", 12)
c.drawString(72, 708, "Body text")
c.showPage()

form("inlineBold", "Open", "Helvetica-Bold")
form("inlinePlain", "AI")
place("inlineBold", 72, 720)
place("inlinePlain", 72 + pdfmetrics.stringWidth("Open", "Helvetica-Bold", 12), 720)
c.showPage()

c.setFont("Helvetica", 12)
c.drawString(72, 720, "A")
c.setFont("Helvetica-Bold", 12)
c.drawString(72 + pdfmetrics.stringWidth("A", "Helvetica", 12) - 0.5, 720, "V")
c.showPage()

form("rotatedFirst", "Rotated")
form("rotatedSecond", "words")
form("rotatedNext", "Next line")
c.saveState()
c.translate(100, 100)
c.rotate(30)
place("rotatedFirst", 0, 0)
place("rotatedSecond", 150, 0)
place("rotatedNext", 0, -24)
c.restoreState()
c.showPage()

t = c.beginText(72, 720)
t.setFont("Helvetica", 12)
t.textOut("m")
t.setRise(5)
t.setFont("Helvetica", 6)
t.textOut("2")
t.setRise(0)
t.setFont("Helvetica", 12)
t.textOut("X")
c.drawText(t)
c.showPage()

pdfmetrics.registerFont(UnicodeCIDFont("HeiseiMin-W3", isVertical=True))
pdfmetrics.registerFont(UnicodeCIDFont("HeiseiKakuGo-W5", isVertical=True))
t = c.beginText(200, 720)
t.setFont("HeiseiMin-W3", 12)
t.textOut("AB")
t.setFont("HeiseiKakuGo-W5", 12)
t.textOut("CD")
c.drawText(t)
c.showPage()

pdfmetrics.registerFont(TTFont("BoundaryRegular", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("BoundaryBold", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"))
c.setFont("BoundaryRegular", 12)
c.drawString(150, 720, "\u05d0")
c.setFont("BoundaryBold", 12)
c.drawString(150 - pdfmetrics.stringWidth("\u05d1", "BoundaryBold", 12), 720, "\u05d1")
c.showPage()

form("edgeNote", "Note:")
form("edgeBody", "Indented body line")
place("edgeNote", 72, 720)
place("edgeBody", 101, 700)
c.showPage()

form("edgeFooter", "Confidential footer")
place("edgeNote", 72, 750)
place("edgeFooter", 101, 100)
c.showPage()

form("edgeAmount", "$100.00")
form("edgeSubtotal", "Subtotal")
place("edgeAmount", 200, 720)
place("edgeSubtotal", 156, 700)
c.showPage()

c.setFont("Helvetica", 12)
c.drawString(72, 720, "Note:")
form("edgeCaption", "Figure caption")
place("edgeCaption", 101, 600)
c.showPage()

place("edgeNote", 72, 720)
c.setFont("Helvetica", 12)
c.drawString(101, 700, "Page body")
c.showPage()
c.save()
print(out, out.stat().st_size)
