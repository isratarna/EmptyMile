from django import template

from ..plans import bangla

register = template.Library()


@register.filter
def digits(number, lang):
    """1050 becomes 1,050 in English and ১,০৫০ in Bangla."""
    return bangla(f"{number:,}") if lang == "bn" else f"{number:,}"
