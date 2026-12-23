import type { components } from "@/types/api";

type Detail = components["schemas"]["MovieDetailSchema"];
type Person = components["schemas"]["PersonDetailSchema"];
type Film = components["schemas"]["PersonFilmSchema"];
type Role = Film["roles"][number];
type Facts = Pick<
    Person,
    "birthday" | "place_of_birth" | "deathday" | "biography" | "wikipedia"
>;

const roleOrder: Role[] = [
    "actor",
    "director",
    "writer",
    "cinematographer",
    "editor",
    "composer",
];
const crewRoles = new Map<string, Role>([
    ["Director", "director"],
    ["Writer", "writer"],
    ["Screenplay", "writer"],
    ["Director of Photography", "cinematographer"],
    ["Editor", "editor"],
    ["Original Music Composer", "composer"],
    ["Composer", "composer"],
]);

function filmCredit(detail: Detail, personId: number, today: string) {
    const cast = detail.cast ?? [];
    const billing = cast.findIndex(({ id }) => id === personId);
    const crew = (detail.crew ?? [])
        .filter(({ id }) => id === personId)
        .map(({ job }) => crewRoles.get(job ?? ""));
    // film roles follow display order and come from the film's cast and jobs
    const roles = roleOrder.filter((role) =>
        role === "actor" ? billing >= 0 : crew.includes(role),
    );
    if (roles.length === 0) return undefined;

    const character = cast[billing]?.character;
    const film: Film = {
        tmdb_id: detail.tmdb_id,
        title: detail.title,
        poster_path: detail.poster_path,
        backdrop_path: detail.backdrop_path,
        backdrop_aim: null,
        release_date: detail.release_date,
        vote_average: detail.vote_average,
        vote_count: detail.vote_count,
        runtime: null,
        genre_ids: detail.genre_ids,
        overview: detail.overview,
        user_movie_data: detail.user_movie_data,
        roles,
        // the credited part supplies the displayed character
        characters: character ? [character] : [],
        // a film is released on its date and thereafter, using the UTC day
        released: Boolean(detail.release_date && detail.release_date <= today),
    };
    // credited roles earn full votes except acting below fifth billing, which earns a quarter
    const scores = new Map(
        roles.map((role) => [
            role,
            (film.vote_count ?? 0) * (role === "actor" && billing >= 5 ? 1 : 4),
        ]),
    );
    return { film, scores, best: Math.max(...scores.values()) };
}

function newestFirst(a: Film, b: Film) {
    return (b.release_date ?? "").localeCompare(a.release_date ?? "");
}

function filmography(details: Detail[], id: number, today: string) {
    const credits = details.flatMap(
        (detail) => filmCredit(detail, id, today) ?? [],
    );
    // films run newest first, with ties settled by votes then ascending ID
    const films = credits
        .map(({ film }) => film)
        .sort(
            (a, b) =>
                newestFirst(a, b) ||
                (b.vote_count ?? 0) - (a.vote_count ?? 0) ||
                a.tmdb_id - b.tmdb_id,
        );
    // after twelve films, take up to ten released films by best credited score, then date and ID
    const knownFor =
        films.length <= 12
            ? []
            : credits
                  .filter(({ film }) => film.released)
                  .sort(
                      (a, b) =>
                          b.best - a.best ||
                          newestFirst(a.film, b.film) ||
                          a.film.tmdb_id - b.film.tmdb_id,
                  )
                  .slice(0, 10)
                  .map(({ film }) => film.tmdb_id);
    const rankedRoles = roleOrder
        .flatMap((role) => {
            const scores = credits.flatMap(
                (credit) => credit.scores.get(role) ?? [],
            );
            return scores.length
                ? [
                      {
                          role,
                          count: scores.length,
                          score: scores.reduce((sum, score) => sum + score, 0),
                      },
                  ]
                : [];
        })
        .sort((a, b) => b.score - a.score || b.count - a.count);
    const topScore = rankedRoles[0]?.score ?? 0;
    // header roles rank by total score, film count and display order, with a fifth of the lead score required
    const roles = rankedRoles
        .slice(0, 3)
        .filter(({ score }) => score * 5 >= topScore)
        .map(({ role }) => role);
    return { films, known_for: knownFor, roles };
}

export function createPersonCatalogue(
    first: Detail,
    second: Detail,
    movieDetail: (id: number) => Detail,
) {
    const [star] = first.cast ?? [];
    const [director] = first.crew ?? [];
    if (!star || !director)
        throw new Error("Expected a starring role and a director");

    const starAsDirector = {
        id: star.id,
        name: star.name,
        profile_path: star.profile_path,
        job: "Director",
    };
    const directorAsActor = {
        id: director.id,
        name: director.name,
        profile_path: director.profile_path,
        character: "Stationmaster",
    };
    const newcomer = {
        id: 201,
        name: "Nell Voss",
        profile_path: null,
        character: "Kit",
    };
    const facts = new Map<number, Partial<Facts>>([
        [
            star.id,
            {
                birthday: "1948-05-12",
                place_of_birth: "Port Alder, Oregon",
                deathday: "2019-07-15",
                biography: `${star.name} played the mapmaker in ${first.title} (${first.release_date?.slice(0, 4)}), drawing on years spent repairing marine radios with her father. As a child she collected the stories that fishing crews brought home, writing each one in a notebook that she kept beside the kitchen window. She joined a travelling theatre company after leaving school and made her first films on weekends with its stagehands. When she began directing, she returned to the coast to make a series of dramas about families whose work depended on the tide. She continued to teach new performers at the town hall each winter, where rehearsals often ended with the cast sharing a meal and trading stories of their own.`,
                wikipedia: {
                    article: star.name,
                    license_version: "4.0",
                },
            },
        ],
        [
            director.id,
            {
                biography: `${director.name} learned to make films in a workshop behind a neighbourhood cinema. He began by recording the voices of the people who waited outside in the rain, then asked them to help him turn those conversations into short dramas. His crews stayed together across several decades, building sets in empty shops and giving free screenings in the towns where they filmed. His first long film followed a ferry crew through one winter, and he spent two years editing it at his mother's kitchen table. It played for a single week in the port where it was made, and the harbour office kept a print that children were still being shown a generation later. He turned down larger productions for most of his life, saying that he could not direct anyone whose family he had not met. When a studio finally lent him its stages, he filled them with market stalls bought from a square that was about to be cleared, and hired the traders to run them between takes. He was known for long rehearsals and short shoots. Actors remembered walking a scene through empty streets before dawn until nobody could say where the camera would stand, then finishing it in one take while the bakers opened their doors. He kept every rehearsal notebook, and lent them to anyone who wrote to ask. In later years he taught in the same workshop, where each student had to repair a projector before touching a camera. Several of them went on to shoot his last films, and he credited them above himself. He still answers letters from the towns where he worked, and returns each autumn to show one of the old films outdoors, on a sheet hung between two fishing boats. The harbour itself runs through nearly everything he made. He filmed it in fog, in ice and once during a strike, when the cranes stood still for eleven weeks and the crew slept aboard a dredger so as not to miss the morning they moved again. Sailors who had never been in a cinema came to see whether he had got the knots right, and he reshot a whole reel when they told him he had not. His brother recorded the sound for all of these films, carrying the machine in a pram. Between them they kept a library of doors, engines, gulls and footsteps, sorted by street, which other directors borrowed for years without knowing whose shoes they were hearing. Late in life he wrote a short book about failure, listing every scene he had abandoned and what each had cost. Students still copy out its last page, where he says that a film is finished when the people in it would recognise the weather. The workshop is now a small museum. Its door is unlocked on Saturdays, the repaired projectors all run, and visitors are asked to leave a sound behind before they go.`,
            },
        ],
    ]);

    function careerFilm(id: number, index: number, year = 1979): Detail {
        const month = String((index % 12) + 1).padStart(2, "0");
        return {
            ...movieDetail(id),
            release_date: `${year - Math.floor(index / 12)}-${month}-01`,
            vote_count: 20 + (index % 30),
            genre_ids: [18],
            genres: [{ id: 18, name: "Drama" }],
        };
    }

    const extra = [
        ...Array.from({ length: 11 }, (_, index) => ({
            ...careerFilm(1001 + index, index),
            // a title too long for the back link's label
            ...(index === 10 && {
                title: "The Improbable Voyage of the Lighthouse Keeper's Youngest Daughter",
            }),
            cast: [{ ...star, character: "June" }],
            crew: index < 5 ? [starAsDirector] : [],
        })),
        ...Array.from({ length: 198 }, (_, index) => ({
            // the two films with full casts lie several rows into the director's grid
            ...careerFilm(2001 + index, index, index < 28 ? 1984 : 1979),
            cast: index === 197 ? [directorAsActor] : [],
            crew: [director],
        })),
        { ...careerFilm(3001, 0), cast: [newcomer] },
    ];
    const details = [first, second, ...extra];
    const profiles = new Map(
        details
            .flatMap(({ cast, crew }) => [...(cast ?? []), ...(crew ?? [])])
            .map(({ id, name, profile_path }) => [
                id,
                { id, name, profile_path: profile_path ?? null },
            ]),
    );
    const today = new Date().toISOString().slice(0, 10);
    const people = new Map<number, Person>();
    for (const [id, profile] of profiles) {
        people.set(id, {
            ...profile,
            birthday: null,
            place_of_birth: null,
            deathday: null,
            biography: "",
            wikipedia: null,
            ...facts.get(id),
            ...filmography(details, id, today),
        });
    }

    return {
        people,
        extraFilms: new Map(extra.map((film) => [film.tmdb_id, film])),
    };
}
