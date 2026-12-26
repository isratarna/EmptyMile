from io import BytesIO

from django.core.exceptions import ValidationError
from PIL import Image, ImageOps

MAX_BYTES = 10 * 1024 * 1024
MAX_PIXELS = 50_000_000
MAX_SIDE = 1600  # enough to read every letter on a card

TOO_BIG = "ছবিটা অনেক বড়। ১০ এমবির ছোট ছবি দিন। The photo is too big. Send one under 10 MB."
NOT_A_PHOTO = "এটা ছবি হিসেবে খোলা যায়নি। JPG বা PNG ছবি দিন। We could not open this as a photo. Send a JPG or PNG."


def clean_photo(file):
    """Draws the photo again as a new, small JPEG. The place it was taken and anything hidden in the file are left behind."""
    if file.size > MAX_BYTES:
        raise ValidationError(TOO_BIG)
    try:
        with Image.open(file, formats=("JPEG", "PNG", "WEBP")) as photo:
            too_big = photo.width * photo.height > MAX_PIXELS
            if not too_big:
                photo.thumbnail((MAX_SIDE, MAX_SIDE))
                upright = ImageOps.exif_transpose(photo).convert("RGBA")
    except Image.DecompressionBombError:
        too_big = True
    except Exception as error:  # a broken file can fail in many ways, and none of them is our bug
        raise ValidationError(NOT_A_PHOTO) from error
    if too_big:
        raise ValidationError(TOO_BIG)
    page = Image.new("RGB", upright.size, "white")
    page.paste(upright, mask=upright)
    out = BytesIO()
    page.save(out, "JPEG", quality=80)
    return out.getvalue()
