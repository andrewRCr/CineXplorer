# CineXplorer Meta Product Requirements Document (META-PRD)

## 1. Purpose

CineXplorer is a web application for movie enthusiasts to discover, track, and engage with movies.
It allows users to browse movie information, get personalized recommendations, maintain personal watchlists,
rate and review movies, and keep a log of movies they have watched. The application leverages The Movie Database
(TMDB) for its movie data.

**Product principle:** CineXplorer is not a TMDB wrapper. TMDB is the data, not the design: the app chooses, frames and
orders what it shows, so it feels warm and curated, like a cinema's program, never like flipping through records.

## 2. Core Features

### User Authentication & Profiles

- User registration with email verification
- Secure login/logout system
- User profile management and editing
- Personal preferences and settings

### Movie Discovery & Browsing

- Browse one catalog of movies by release window (All films, In theaters, Coming soon), with filters and sorting
- Advanced search functionality with multiple filters
- Movie detail pages with comprehensive information
- Actor and key crew profile pages

### Personal Movie Management

- **Watchlist**: Movies the user wants to watch
    - "Next Up" queue of selected watchlist movies, reordered by number or by dragging
- **Library**: Movies the user has watched
    - "Favorites" section of liked movies, reordered by number or by dragging
    - Personal ratings
- **History**: A separate page for viewings, reviews and the user's own changes
- **Reviews**: User-generated movie reviews and ratings

### Personalized Recommendations

- "For You" page with curated movie suggestions
- Metadata-based recommendation engine
- Recommendations based on user preferences and history

## 3. Out-of-Scope Features

- Social features (e.g., following users, activity feeds)
- TV show tracking
- Third-party streaming platform integration (stretch goal only)

## 4. User Flow (Target)

A user registers and logs in. They can browse movies or go to their "For You" page for recommendations.
On a movie page, they can add it to their watchlist, mark it as watched (adding it to their library),
like, rate, or review it. They can view actor/director pages by clicking links from a movie detail page.
On their "Watchlist" page, the user can reorder "Next Up" by number or by dragging.
They can visit their "Library" page to see all watched movies, including a special "Favorites" section
that is also reorderable. Finally, they can edit their basic profile information.

## 5. Success Metrics

- **User Engagement**: Users actively maintain watchlists and library
- **Discovery**: Users find and explore new movies through browsing and recommendations
- **Personalization**: Users rate movies and receive relevant recommendations
- **Retention**: Users return to track progress and discover new content

## 6. Technical Requirements

- **Performance**: Fast page loads and responsive interactions
- **Reliability**: Stable data persistence and API integration
- **Scalability**: Architecture supports growing user base and data
- **Security**: Secure user authentication and data protection
- **Accessibility**: Usable across different devices and abilities

## 7. Data Sources

- **Primary**: The Movie Database (TMDB) API for movie metadata
- **User-Generated**: Ratings, reviews, watchlists, and favorites
- **Derived**: Recommendation algorithms based on user behavior
