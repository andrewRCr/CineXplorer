"""a biography's credit to Wikipedia is found, read and taken out of the text"""

import pytest

from apps.movie.services.wikipedia_credit import WikipediaCredit, split_wikipedia_credit

TEXT = "Ada Marlow (born 4 May 1971) is a made-up director.\n\nShe lives in Porto."
LICENSE = "licensed under CC-BY-SA, full list of contributors on Wikipedia"


@pytest.mark.parametrize(
    ("credit", "article"),
    [
        pytest.param(
            f"Description above from the Wikipedia article Ada Marlow, {LICENSE}.",
            "Ada Marlow",
            id="usual",
        ),
        pytest.param(
            f"Description above is from the Wikipedia article Ada Marlow, {LICENSE}.",
            "Ada Marlow",
            id="is",
        ),
        pytest.param(
            f"Description above from the Wikipedia article Ada Marlow, {LICENSE}",
            "Ada Marlow",
            id="no-period",
        ),
        pytest.param(
            f"Description above from the Wikipedia Ada Marlow {LICENSE}.",
            "Ada Marlow",
            id="word-missing",
        ),
        pytest.param(
            f"Description above from the Wikipedia articleAda Marlow, {LICENSE}.",
            "Ada Marlow",
            id="run-in",
        ),
        pytest.param(
            f"Description above from the Wikipedia Ada Marlow, article {LICENSE}.",
            "Ada Marlow",
            id="after",
        ),
        pytest.param(
            f"Description above from the Wikipedia article about Ada Marlow, {LICENSE}.",
            "Ada Marlow",
            id="about",
        ),
        pytest.param(
            f"Description above from the Wikipedia article\xa0Ada Marlow,\xa0 {LICENSE}.",
            "Ada Marlow",
            id="no-break-spaces",
        ),
        pytest.param(
            f"Description above from the Wikipedia article Ada Marlow (film editor), {LICENSE}.",
            "Ada Marlow (film editor)",
            id="qualified-name",
        ),
        pytest.param(
            f"Description above from the Wikipedia article Ada Marlow Jr., {LICENSE}.",
            "Ada Marlow Jr.",
            id="own-period",
        ),
        pytest.param(
            f'Description above from the Wikipedia article "Odd Ada" Marlow, {LICENSE}.',
            '"Odd Ada" Marlow',
            id="own-quotes",
        ),
        pytest.param(
            f"Description above from the Wikipedia article Ada Marlow, {LICENSE}\xa0.",
            "Ada Marlow",
            id="blank-before-period",
        ),
        pytest.param("From Wikipedia .", None, id="alone-blank-before-period"),
        pytest.param("Description above from the Wikipedia.", None, id="names-nothing"),
        pytest.param('Source: Article "Ada Marlow" from Wikipedia', "Ada Marlow", id="source"),
        pytest.param(
            'Source: Article "Ada Marlow" from Wikipedia in English, licensed under CC-BY-SA.',
            "Ada Marlow",
            id="source-with-more",
        ),
        pytest.param(
            "Source: Article “Ada Marlow” from Wikipedia in English.",
            "Ada Marlow",
            id="source-curly-quotes",
        ),
        pytest.param("From Wikipedia", None, id="from"),
        pytest.param("From Wikipedia, the free encyclopedia.", None, id="from-encyclopedia"),
        pytest.param("Wikipedia", None, id="alone"),
        pytest.param("[biography (excerpted) from Wikipedia]", None, id="bracketed"),
        pytest.param("[biography from Wikipedia].", None, id="bracketed-period"),
        pytest.param("[biography from Wikipedia]:", None, id="bracketed-colon"),
        pytest.param("[biography from Wikipedia]\xa0:", None, id="bracketed-spaced-colon"),
        pytest.param("[CC BY-SA 4.0, 13.06.2020, from Wikipedia]", None, id="bracketed-date"),
        pytest.param("[CC BY-SA 4.0, 3.0.2020, from Wikipedia]", None, id="bracketed-short-date"),
    ],
)
@pytest.mark.parametrize(
    "gap", [" ", "\n\n", "\xa0", "\n\n\u200b"], ids=["space", "lines", "no-break", "zero-width"]
)
def test_closing_credit_comes_out_and_names_its_article(
    credit: str, article: str | None, gap: str
) -> None:
    assert split_wikipedia_credit(f"{TEXT}{gap}{credit}") == (
        TEXT,
        WikipediaCredit(article, "4.0"),
    )


@pytest.mark.parametrize(
    "credit",
    [
        "From Wikipedia ",
        "From Wikipedia\n\n",
        "From Wikipedia: ",
        "From Wikipedia\u200b: ",
        "From Wikipedia, the free encyclopedia\n",
        "From Wikipedia, the free encyclopedia. ",
        "\u200b From Wikipedia, the free encyclopedia:\xa0\n\u200b",
    ],
)
def test_opening_credit_comes_out_and_names_no_article(credit: str) -> None:
    assert split_wikipedia_credit(f"{credit}{TEXT}") == (TEXT, WikipediaCredit(None, "4.0"))


@pytest.mark.parametrize("ending", ["\n", "\xa0", "\u200b", " \u200b\n\n"])
def test_blanks_after_a_closing_credit_go_with_it(ending: str) -> None:
    credit = f"Description above from the Wikipedia article Ada Marlow, {LICENSE}."

    assert split_wikipedia_credit(f"{TEXT}\n\n{credit}{ending}") == (
        TEXT,
        WikipediaCredit("Ada Marlow", "4.0"),
    )


@pytest.mark.parametrize(
    "closing",
    [
        f"Description above from the Wikipedia article Ada Marlow, {LICENSE}.",
        'Source: Article "Ada Marlow" from Wikipedia in English.',
    ],
)
def test_opening_and_closing_credits_both_come_out_and_the_named_article_decides(
    closing: str,
) -> None:
    biography = f"From Wikipedia, the free encyclopedia\n\n{TEXT}\n\n{closing}"

    assert split_wikipedia_credit(biography) == (TEXT, WikipediaCredit("Ada Marlow", "4.0"))


def test_two_credits_that_name_no_article_both_come_out() -> None:
    assert split_wikipedia_credit(f"From Wikipedia. {TEXT}\n\nFrom Wikipedia") == (
        TEXT,
        WikipediaCredit(None, "4.0"),
    )


@pytest.mark.parametrize(
    "credit",
    [
        "Description above from the Wikipedia article Ada Marlow, licensed under CC-BY-SA 3.0, "
        "full list of contributors on Wikipedia.",
        "Description above from the Wikipedia article Ada Marlow, licensed under CC-BY-SA 3.0, "
        "full list of contributors on Wikipedia\u200b .",
        'Source: Article "Ada Marlow" from Wikipedia in English, licensed under CC-BY-SA 3.0.',
    ],
)
def test_older_license_is_kept_where_the_credit_names_it(credit: str) -> None:
    assert split_wikipedia_credit(f"{TEXT}\n\n{credit}") == (
        TEXT,
        WikipediaCredit("Ada Marlow", "3.0"),
    )


def test_older_license_is_kept_where_a_bracketed_credit_names_it() -> None:
    text = f"{TEXT} Her film Marlow 4.0 came last."

    assert split_wikipedia_credit(f"{text} [CC BY-SA 3.0, from Wikipedia]") == (
        text,
        WikipediaCredit(None, "3.0"),
    )


def test_version_in_the_text_or_the_article_name_is_not_the_license() -> None:
    text = f"{TEXT} Her film Marlow 3.0 came last."
    credit = f"Description above from the Wikipedia article Marlow 3.0, {LICENSE}."

    assert split_wikipedia_credit(f"{text}\n\n{credit}") == (
        text,
        WikipediaCredit("Marlow 3.0", "4.0"),
    )


@pytest.mark.parametrize(
    "biography",
    [
        "",
        TEXT,
        f"  {TEXT}\u200b\n",
        "Ada Marlow wrote about Wikipedia for years, and then made a film.",
        "Ada Marlow founded a rival to Wikipedia.",
        "Ada Marlow quoted a line from Wikipedia. It was wrong.",
        "From Wikipedian to director, Ada Marlow has done it all.",
        "Ada Marlow is a director. [She took her name from Wikipedia] She lives in Porto.",
    ],
)
def test_biography_with_no_credit_is_returned_as_it_was(biography: str) -> None:
    assert split_wikipedia_credit(biography) == (biography, None)
