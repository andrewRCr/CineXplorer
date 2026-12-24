"""find the credit to Wikipedia that TMDB leaves in a biography, and take it out of the text.

contributors copy biographies from Wikipedia, and TMDB's text then ends or starts with a credit in
one of a few forms. only some of them name the article. a mention of Wikipedia in the text itself
is not a credit, and stays.
"""

from __future__ import annotations

import re
from typing import Literal, NamedTuple

# spaces, no-break ones included, and the zero-width characters TMDB's text can hold
_BLANK = r"[\s\u200b-\u200d\u2060\ufeff]"
_WIKIPEDIA = rf"Wikipedia(?:, the free encyclopedia)?(?:{_BLANK}*[.:])?"

_DESCRIPTION_START = re.compile(r"Description above (?:is )?from the Wikipedia")
_DESCRIPTION_END = re.compile(rf"(?:^|Wikipedia)(?:{_BLANK}*[.:])?{_BLANK}*$")
_SOURCE = re.compile(
    rf"Source: Article [\"“](?P<article>.+)[\"”] from Wikipedia(?P<rest>.*){_BLANK}*$"
)
_OPENING = re.compile(rf"^{_BLANK}*From {_WIKIPEDIA}(?={_BLANK}|$)")
# a closing credit that names nothing: a bracketed note, or the words alone after the end of a
# sentence or a line
_CLOSING = re.compile(
    rf"(?:\[(?P<note>[^\[\]]*from Wikipedia)\](?:{_BLANK}*[.:])?"
    rf"|(?P<text>^|\n|[.!?][\"”\u2019')\]]*){_BLANK}*(?:From )?{_WIKIPEDIA}){_BLANK}*$"
)


class WikipediaCredit(NamedTuple):
    """where a biography came from, as far as its credit says"""

    article: str | None
    license_version: Literal["3.0", "4.0"]


def split_wikipedia_credit(biography: str) -> tuple[str, WikipediaCredit | None]:
    """separate a biography from its credit to Wikipedia.

    Args:
        biography: TMDB's text

    Returns:
        the text without its opening and closing credits, and what they say. a text with no credit
        comes back unchanged, with None.
    """
    text = biography
    credit: WikipediaCredit | None = None

    if closing := _find_closing_credit(text):
        end, credit = closing
        text = text[:end]
    if opening := _OPENING.match(text):
        text = text[opening.end() :]
        credit = credit or WikipediaCredit(None, "4.0")

    if credit is None:
        return biography, None
    return _strip(text), credit


def _find_closing_credit(text: str) -> tuple[int, WikipediaCredit] | None:
    """the closing credit, and where the text before it ends"""
    for start in _DESCRIPTION_START.finditer(text):
        named, licensed, rest = text[start.end() :].partition("licensed under")
        if _DESCRIPTION_END.search(rest or named):
            article = _read_article(named) if licensed else None
            return start.start(), WikipediaCredit(article, _read_license(rest))
    if source := _SOURCE.search(text):
        return source.start(), WikipediaCredit(
            _strip(source["article"]) or None, _read_license(source["rest"])
        )
    if closing := _CLOSING.search(text):
        end = closing.end("text") if closing["text"] is not None else closing.start()
        return end, WikipediaCredit(None, _read_license(closing["note"] or ""))
    return None


def _read_article(named: str) -> str | None:
    """the article's name, without "article" before or after it or "about" at its start"""
    # the word can run into the name that follows it
    name = _strip_name(_strip_name(named).removeprefix("article"))
    name = _strip_name(re.sub(r"\barticle$", "", name))
    return _strip_name(re.sub(r"^about\b", "", name)) or None


def _read_license(terms: str) -> Literal["3.0", "4.0"]:
    # a date can hold the same characters
    return "3.0" if re.search(r"(?<![\d.])3\.0(?!\.?\d)", terms) else "4.0"


def _strip(text: str) -> str:
    return re.sub(rf"^{_BLANK}+|{_BLANK}+$", "", text)


def _strip_name(name: str) -> str:
    """the name without the blanks and commas around it"""
    return re.sub(rf"^(?:{_BLANK}|,)+|(?:{_BLANK}|,)+$", "", name)
