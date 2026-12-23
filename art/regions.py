"""The four regions of the valley, in the order they are travelled: what each is made of and the light it lies in.

A level names its region in its file. The page has its half of this, sky and
what lives there, in `src/page/regions.js`.
"""

REGIONS = {
    # earth: near the surface, below it, its bands; turf: dark, light, fringe; blades: two greens, dark and light each;
    # sun: colour and strength; sky: the light from all around
    "meadow": {"earth": ("#55433b", "#6d5a49", "#94805f"), "turf": ("#567a3f", "#7f9f4c", "#3d5c3a"),
               "blades": (("#6f9446", "#8fae55"), ("#4c7040", "#63874a")),
               "sun": ((1.0, 0.9, 0.72), 3.4), "sky": "#bfe0e2"},
    "banks": {"earth": ("#8a6d4c", "#a88a5e", "#dcc292"), "turf": ("#9a9f58", "#c9c578", "#7c7a45"),
              "blades": (("#b0b264", "#d6cf86"), ("#83924f", "#a1aa62")),
              "sun": ((1.0, 0.95, 0.82), 3.7), "sky": "#c9e6ea"},
    "heath": {"earth": ("#463c4b", "#5f5165", "#9584a0"), "turf": ("#4c7a68", "#7da78b", "#35564f"),
              "blades": (("#6f9f86", "#94bd9d"), ("#7c6596", "#a184b4")),
              "sun": ((1.0, 0.82, 0.8), 3.0), "sky": "#bdb9e6"},
    "ridge": {"earth": ("#683c35", "#86523f", "#c48e63"), "turf": ("#a17f38", "#cda44b", "#754f31"),
              "blades": (("#c79a42", "#e2ba60"), ("#a8643a", "#c67f48")),
              "sun": ((1.0, 0.8, 0.56), 3.6), "sky": "#dccad6"},
}


def light_of(region):
    """What `new_scene` needs to light a picture of this region."""
    color, strength = REGIONS[region]["sun"]
    return {"sun": strength, "sun_color": color, "sky_color": REGIONS[region]["sky"]}
