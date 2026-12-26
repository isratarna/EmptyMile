"""Loading plans: what the hub pages show, and sample trips until real ones exist.

A trip is a dict:
  id, leaves (datetime), left (has the truck gone?), sample
  truck: number, name, max_kg, inside [length, width, height]
  stops: [{name}] in driving order, so stop 1 is the first drop-off
  items: every single box or sack, in the order it is loaded:
    stop (1 = first drop-off), shipment, kind (carton, crate, sack or bale), name, kg,
    size [along, across, up] and at [from the front wall, from the left wall, above the floor]
Every text (number, name) is {"bn": ..., "en": ...}, and a page shows only one of them.
All lengths are in metres. Left and right are as seen from the truck's back door.
"""

from datetime import datetime, time
from itertools import groupby

from django.utils import timezone

TANGAIL = {"name": {"bn": "টাঙ্গাইল", "en": "Tangail"}}
SIRAJGANJ = {"name": {"bn": "সিরাজগঞ্জ", "en": "Sirajganj"}}
BOGURA = {"name": {"bn": "বগুড়া", "en": "Bogura"}}
JOYPURHAT = {"name": {"bn": "জয়পুরহাট", "en": "Joypurhat"}}
NATORE = {"name": {"bn": "নাটোর", "en": "Natore"}}
PABNA = {"name": {"bn": "পাবনা", "en": "Pabna"}}
RAJSHAHI = {"name": {"bn": "রাজশাহী", "en": "Rajshahi"}}


# The painted truck's own colours, in an order that keeps neighbours easy to tell apart, and the letters that can be
# read on each. Gold is only for the current step.
BLACK, WHITE = "#000", "#fff"
STOP_COLOURS = [
    ("#e2542c", BLACK),
    ("#0f6b5c", WHITE),
    ("#f3e3c0", BLACK),
    ("#1d4e9e", WHITE),
    ("#d83a6a", BLACK),
    ("#7c1420", WHITE),
    ("#f08a2a", BLACK),
]


def bangla(number):
    return str(number).translate(str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯"))


def in_language(value, lang):
    """Keep one language: every {"bn": ..., "en": ...} inside the value becomes a plain text."""
    if isinstance(value, list):
        return [in_language(part, lang) for part in value]
    if not isinstance(value, dict):
        return value
    return value[lang] if value.keys() == {"bn", "en"} else {key: in_language(part, lang) for key, part in value.items()}


def clock(moment):
    hour = moment.hour
    parts = [(4, "রাত"), (6, "ভোর"), (12, "সকাল"), (15, "দুপুর"), (18, "বিকাল"), (20, "সন্ধ্যা"), (24, "রাত")]
    part = next(name for end, name in parts if hour < end)
    digits = f"{hour % 12 or 12}:{moment.minute:02}"
    return {"bn": f"{part} {bangla(digits)}", "en": f"{digits} {'am' if hour < 12 else 'pm'}"}


def for_page(trip, lang):
    """The trip in one language, with everything a page shows: its steps, totals, clock time, and a number and
    colour for each stop."""
    stops = []
    for number, stop in enumerate(trip["stops"], start=1):
        colour, ink = STOP_COLOURS[(number - 1) % len(STOP_COLOURS)]
        count = sum(item["stop"] == number for item in trip["items"])
        stops.append({**stop, "number": {"bn": bangla(number), "en": str(number)}, "colour": colour, "ink": ink, "count": count})
    trip = {**trip, "stops": stops}
    return in_language(
        {**trip, "clock": clock(trip["leaves"]), "steps": loading_steps(trip), "totals": totals(trip), "from_above": from_above(trip)},
        lang,
    )


def from_above(trip):
    """One box for each pile, seen from above with the driver on the right. The page draws it before the 3D is
    ready, or instead of it on a phone that cannot do 3D."""
    length, width, _ = trip["truck"]["inside"]
    piles = {}
    for item in trip["items"]:
        (along, across, _), (deep, wide, _) = item["at"], item["size"]
        stop = trip["stops"][item["stop"] - 1]
        x = round(length - along - deep, 3)
        middle = {"cx": round(x + deep / 2, 3), "cy": round(across + wide / 2, 3)}
        piles[along, across] = {"x": x, "y": across, "deep": deep, "wide": wide, **middle, "stop": stop}
    return {"box": f"-0.04 -0.04 {length + 1.4:.2f} {width + 0.08:.2f}", "length": length, "width": width, "piles": list(piles.values())}


def loading_steps(trip):
    """Turn single items into steps a person can follow: one step is one row of the same goods."""
    steps, first = [], 0
    alike = groupby(trip["items"], key=lambda i: (i["shipment"], i["kind"], i["name"]["en"], i["size"], i["at"][0]))
    for _, items in alike:
        items = list(items)
        across, high = (len({item["at"][side] for item in items}) for side in (1, 2))
        full = len(items) == across * high
        steps.append(
            {
                **{key: items[0][key] for key in ("stop", "shipment", "kind", "name")},
                "to": trip["stops"][items[0]["stop"] - 1],
                "first": first,
                "count": len(items),
                "kg": sum(item["kg"] for item in items),
                "where": place(trip, items, first),
                "how": {
                    "bn": f"পাশাপাশি {bangla(across)}টা, {'' if full else 'সবচেয়ে বেশি '}{bangla(high)} থাক উঁচু",
                    "en": f"{across} side by side, {'' if full else 'up to '}{high} high",
                },
            }
        )
        first += len(items)
    return steps


def place(trip, items, first):
    """Where a row goes, in words: how deep, which side, and on the floor or on top."""
    width = trip["truck"]["inside"][1]
    depth = items[0]["at"][0]
    left = min(item["at"][1] for item in items)
    right = max(item["at"][1] + item["size"][1] for item in items)
    wall = max(
        (i["at"][0] + i["size"][0] for i in trip["items"][:first] if i["at"][1] < right and i["at"][1] + i["size"][1] > left),
        default=0,
    )
    if depth < 0.05:
        words = [("সামনের দেয়াল ঘেঁষে", "against the front wall")]
    elif 0 <= depth - wall < 0.05:
        words = [("আগের মাল ঘেঁষে", "against the goods already in")]
    else:
        words = [(f"সামনের দেয়াল থেকে {bangla(f'{depth:.1f}')} মিটার", f"{depth:.1f} m from the front wall")]
    if right - left > width * 0.7:
        words.append(("পুরো চওড়া জুড়ে", "wall to wall"))
    elif (left + right) / 2 < width * 0.45:
        words.append(("বাঁ দিকে", "on the left"))
    elif (left + right) / 2 > width * 0.55:
        words.append(("ডান দিকে", "on the right"))
    else:
        words.append(("মাঝখানে", "in the middle"))
    if min(item["at"][2] for item in items) > 0.05:
        words.append(("আগের মালের উপরে", "on top of the goods already in"))
    return dict(zip(("bn", "en"), (", ".join(part) for part in zip(*words, strict=True)), strict=True))


def totals(trip):
    """How full the truck is, and how its weight is spread. It gives numbers, not a "safe" or "not safe"."""
    length, width, height = trip["truck"]["inside"]
    kg = sum(item["kg"] for item in trip["items"])
    space = sum(item["size"][0] * item["size"][1] * item["size"][2] for item in trip["items"])
    # the centre of the weight, as a part of the length and of the width
    back, right = (
        sum(item["kg"] * (item["at"][side] + item["size"][side] / 2) for item in trip["items"]) / (kg * whole) if kg else 0.5
        for side, whole in enumerate((length, width))
    )
    return {
        "kg": kg,
        "kg_percent": round(100 * kg / trip["truck"]["max_kg"]),
        "space_percent": round(100 * space / (length * width * height)),
        "front": round(100 * (1 - back)),
        "back": 100 - round(100 * (1 - back)),
        "left": round(100 * (1 - right)),
        "right": 100 - round(100 * (1 - right)),
    }


# shortcut: sample trips. Replace todays_trips() when the Trip table (#14) and the packer (#12) exist; the pages stay.
def todays_trips(now=None):
    now = timezone.localtime(now)
    trips = []
    for number, (hour, minute, truck, stops, rows) in enumerate(SAMPLES, start=1):
        leaves = timezone.make_aware(datetime.combine(now.date(), time(hour, minute)))
        items = [item for row in rows for item in sample_row(truck["inside"][1], *row)]
        trips.append(
            {"id": number, "leaves": leaves, "left": leaves <= now, "sample": True, "truck": truck, "stops": stops, "items": items}
        )
    return trips


def sample_row(bed_width, stop, shipment, goods, depth, across, count, side="middle"):
    """One row across the truck: `across` side by side, then the next layer on top, until `count` are in."""
    kind, name, size, kg = goods
    gap = {"left": 0, "middle": (bed_width - across * size[1]) / 2, "right": bed_width - across * size[1]}[side]
    return [
        {
            "stop": stop,
            "shipment": shipment,
            "kind": kind,
            "name": name,
            "kg": kg,
            "size": size,
            "at": [depth, round(gap + n % across * size[1], 3), round(n // across * size[2], 3)],
        }
        for n in range(count)
    ]


SUGAR = ("sack", {"bn": "চিনির বস্তা", "en": "Sugar sacks"}, [0.5, 0.75, 0.2], 50)
SPICE = ("sack", {"bn": "মসলার বস্তা", "en": "Spice sacks"}, [0.5, 0.7, 0.2], 40)
CLOTH = ("bale", {"bn": "কাপড়ের গাঁট", "en": "Cloth bales"}, [0.7, 0.74, 0.55], 85)
YARN = ("bale", {"bn": "সুতার গাঁট", "en": "Yarn bales"}, [0.5, 0.75, 0.5], 60)
GLASS = ("crate", {"bn": "কাচের জিনিসের ক্রেট", "en": "Glassware crates"}, [0.55, 0.56, 0.45], 28)
FRUIT = ("crate", {"bn": "ফলের ক্রেট", "en": "Fruit crates"}, [0.5, 0.42, 0.34], 20)
TOYS = ("carton", {"bn": "খেলনার কার্টন", "en": "Toy cartons"}, [0.5, 0.56, 0.5], 12)
PLASTIC = ("carton", {"bn": "প্লাস্টিকের জিনিসের কার্টন", "en": "Plastic goods cartons"}, [0.6, 0.74, 0.6], 9)
SOAP = ("carton", {"bn": "সাবানের কার্টন", "en": "Soap cartons"}, [0.4, 0.5, 0.35], 18)

LARGE = {"name": {"bn": "বড় খোলা ট্রাক", "en": "Large open truck"}, "inside": [5.5, 2.3, 2.0], "max_kg": 7500}
MEDIUM = {"name": {"bn": "মাঝারি খোলা ট্রাক", "en": "Medium open truck"}, "inside": [4.3, 2.1, 1.8], "max_kg": 3000}
SMALL = {"name": {"bn": "ছোট খোলা ট্রাক", "en": "Small open truck"}, "inside": [3.7, 1.8, 1.5], "max_kg": 1500}

# each row: stop, shipment, goods, metres from the front wall, how many side by side, how many in all, side
SAMPLES = [
    (6, 30, {**SMALL, "number": {"bn": "ঢাকা মেট্রো-ন ১৪-০৭৮২", "en": "Dhaka Metro-Na 14-0782"}}, [SIRAJGANJ, PABNA], [
        (2, "EM-1018", CLOTH, 0, 2, 4),
        (2, "EM-1021", SOAP, 0.7, 3, 9),
        (1, "EM-1019", FRUIT, 1.1, 4, 12),
        (1, "EM-1019", FRUIT, 1.6, 4, 8),
    ]),
    (21, 0, {**LARGE, "number": {"bn": "রাজশাহী-ট ১১-২৩৪৫", "en": "Rajshahi-Ta 11-2345"}}, [TANGAIL, NATORE, RAJSHAHI], [
        (3, "EM-1024", SUGAR, 0, 3, 21),
        (3, "EM-1024", SUGAR, 0.5, 3, 21),
        (3, "EM-1027", CLOTH, 1.0, 3, 6),
        (2, "EM-1025", GLASS, 1.7, 4, 16),
        (2, "EM-1025", GLASS, 2.25, 4, 12),
        (2, "EM-1030", SPICE, 2.8, 2, 10, "left"),
        (2, "EM-1031", YARN, 2.8, 1, 2, "right"),
        (1, "EM-1026", TOYS, 3.3, 4, 12),
        (1, "EM-1026", TOYS, 3.8, 4, 12),
        (1, "EM-1032", PLASTIC, 4.3, 3, 5),
    ]),
    (22, 30, {**MEDIUM, "number": {"bn": "বগুড়া-ট ১১-০৪১৯", "en": "Bogura-Ta 11-0419"}}, [SIRAJGANJ, BOGURA, JOYPURHAT], [
        (3, "EM-1029", SPICE, 0, 3, 15),
        (3, "EM-1033", SOAP, 0.5, 4, 16),
        (2, "EM-1028", YARN, 0.9, 2, 6, "left"),
        (2, "EM-1034", FRUIT, 1.4, 5, 20),
        (2, "EM-1034", FRUIT, 1.9, 5, 10),
        (1, "EM-1035", TOYS, 2.4, 3, 9),
        (1, "EM-1035", TOYS, 2.9, 3, 6),
    ]),
    (23, 30, {**LARGE, "number": {"bn": "ঢাকা মেট্রো-ট ১৬-৩৩০৮", "en": "Dhaka Metro-Ta 16-3308"}}, [BOGURA], [
        (1, "EM-1036", SUGAR, 0, 3, 12),
        (1, "EM-1036", SUGAR, 0.5, 3, 12),
        (1, "EM-1036", SUGAR, 1.0, 3, 12),
        (1, "EM-1036", SUGAR, 1.5, 3, 12),
        (1, "EM-1036", SUGAR, 2.0, 3, 12),
        (1, "EM-1037", PLASTIC, 2.5, 3, 9),
        (1, "EM-1037", PLASTIC, 3.1, 3, 6),
    ]),
]
