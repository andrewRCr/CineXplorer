# Work Sans web fonts

The variable WOFF2 files are distributed under [OFL.txt](OFL.txt).
To regenerate them, run this in the font directory with the original variable TTF files from repository history.

```sh
font_env=$(mktemp -d)
uv venv "$font_env"
uv pip install --python "$font_env/bin/python" 'fonttools[woff]==4.69.1' 'brotli==1.2.1'
"$font_env/bin/python" - <<'PYTHON'
from subprocess import run
from sys import executable
from fontTools.subset import parse_unicodes
from fontTools.ttLib import TTFont

latin = (
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,"
    "U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,"
    "U+2212,U+2215,U+FEFF,U+FFFD"
)
for source, name in [
    ("WorkSans-VariableFont_wght.ttf", "WorkSans"),
    ("WorkSans-Italic-VariableFont_wght.ttf", "WorkSans-Italic"),
]:
    with TTFont(source) as font:
        points = font.getBestCmap().keys()
    extended = ",".join(
        f"U+{point:04X}" for point in sorted(points - set(parse_unicodes(latin)))
    )
    for part, selection in [("latin", latin), ("extended", extended)]:
        run([
            executable, "-m", "fontTools.subset", source, "--flavor=woff2",
            f"--unicodes={selection}", "--layout-features=*", "--name-IDs=*",
            "--name-languages=*", "--name-legacy", "--glyph-names",
            f"--output-file={name}-{part}.woff2",
        ], check=True)
PYTHON
rm -r "$font_env"
```
