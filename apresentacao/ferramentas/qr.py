"""QR codes do slide Obrigado (ficam dentro dos quadrados de vidro; src/vidro.js lê img/qr-*.png).

Uso: python ferramentas/qr.py NOME URL   (NOME: linkedin ou github)
Precisa do pacote qrcode (pip install qrcode).
"""
import sys

import qrcode

nome, url = sys.argv[1], sys.argv[2]
qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=16, border=4)
qr.add_data(url)
qr.make(fit=True)
# SVG vetorial: nítido em qualquer tamanho no slide (o PNG só serve de reserva)
import qrcode.image.svg
qr.make_image(image_factory=qrcode.image.svg.SvgPathFillImage).save(f"img/qr-{nome}.svg")
qr.make_image(fill_color="#0b0f0d", back_color="white").convert("RGB").resize((512, 512), 0).save(f"img/qr-{nome}.png")
print(f"img/qr-{nome}.svg", url)
