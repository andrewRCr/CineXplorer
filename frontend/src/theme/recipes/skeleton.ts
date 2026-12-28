import { defineRecipe } from "@chakra-ui/react";

export const skeletonRecipe = defineRecipe({
    base: {
        // the built-in fade for loaded content also uses !important
        _motionReduce: { animation: "none!" },
    },
});
