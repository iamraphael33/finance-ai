"""Requer reportlab, pdftoppm, pdfinfo, pdftotext e Tesseract por."""
from pathlib import Path
from reportlab.pdfgen.canvas import Canvas
from subprocess import check_call
from tempfile import TemporaryDirectory
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from media.worker import extract
with TemporaryDirectory() as folder:
    path=Path(folder)/'nota.pdf'
    doc=Canvas(str(path))
    doc.setFont('Helvetica',30)
    doc.drawString(55,670,'Mercado TOTAL R$ 42,90')
    doc.save()
    check_call(['pdftoppm','-singlefile','-png',str(path),str(path.with_suffix(''))])
    for doc in [path,path.with_suffix('.png')]:
        kind,text,cut=extract(doc)
        print(kind,text.strip())
        assert '42,90' in text and not cut
