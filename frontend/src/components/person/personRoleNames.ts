import type { PersonDetail } from "@/types/movie";

export type PersonRole = PersonDetail["roles"][number];

export const personRoleNames = {
    actor: "Actor",
    director: "Director",
    writer: "Writer",
    cinematographer: "Cinematographer",
    editor: "Editor",
    composer: "Composer",
} satisfies Record<PersonRole, string>;
