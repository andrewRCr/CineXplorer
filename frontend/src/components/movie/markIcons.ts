import {
    RiBookmarkFill,
    RiBookmarkLine,
    RiEyeFill,
    RiEyeLine,
    RiHeart3Fill,
    RiHeart3Line,
} from "react-icons/ri";

export const markIcons = {
    watched: { off: RiEyeLine, on: RiEyeFill },
    liked: { off: RiHeart3Line, on: RiHeart3Fill },
    watchlist: { off: RiBookmarkLine, on: RiBookmarkFill },
};
