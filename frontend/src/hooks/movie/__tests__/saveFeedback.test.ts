import { expect, it } from "vitest";
import { effectWords } from "../saveFeedback";

// no save or second press the server answers has these as a further effect, so only the words are checked
it("names a film moved out of Next Up, a restored Watched and a restored rating", () => {
    expect(effectWords.saved.user_next_up.off).toBe("out of Next Up");
    expect(effectWords.restored.user_next_up.off).toBe("out of Next Up");
    expect(effectWords.restored.user_watched.on).toBe("watched");
    expect(effectWords.restored.user_rating.on).toBe("rating restored");
});
