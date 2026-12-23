import { createContext, useContext, type MouseEvent } from "react";
import { useLocation, useNavigate } from "react-router";
import { readBackState, type BackState, type StepPlace } from "./backSteps";

/** the name "Back" shows for the page these links are on */
export const BackStepPageName = createContext<string | undefined>(undefined);
/** the part of the page these links are in */
export const BackStepPlace = createContext<StepPlace | undefined>(undefined);

/**
 * what a link to a film or a person needs so "Back" can return to it: a press that adds this page to the steps behind
 * the next, and the marks a landing finds it by. undefined outside a film's or a person's page
 */
export function useBackStepLink(to: string, id: number) {
    const name = useContext(BackStepPageName);
    const place = useContext(BackStepPlace);
    const location = useLocation();
    const navigate = useNavigate();

    if (!name || !place) return undefined;

    return {
        "data-step-place": place,
        "data-step-id": id,
        onClick(event: MouseEvent<HTMLAnchorElement>) {
            if (
                event.defaultPrevented ||
                event.button !== 0 ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                event.shiftKey ||
                event.currentTarget.hasAttribute("target")
            )
                return;

            event.preventDefault();
            const { steps } = readBackState(location.state);
            const nextState: BackState = {
                steps: [
                    ...steps,
                    {
                        address: location.pathname + location.search,
                        name,
                        link: { place, id },
                        top: event.currentTarget.getBoundingClientRect().top,
                    },
                ],
            };
            void navigate(to, { state: nextState });
        },
    };
}
