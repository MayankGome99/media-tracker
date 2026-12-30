# Media Tracker

![Java](https://img.shields.io/badge/Java-21-orange) ![Spring Boot](https://img.shields.io/badge/Spring%20Boot-4.2.0-6DB33F) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-336791) ![Docker](https://img.shields.io/badge/Docker-multi--stage-2496ED) ![CI](https://github.com/MayankGome99/media-tracker/actions/workflows/ci.yml/badge.svg)

A personal media tracking app and multi-source search tool for **manhua, manhwa, anime, manga, novels, web series, and movies**. Keep a library with status, ratings, and progress, and search MangaDex, AniList, and TVMaze from one interface.

**Live Demo:** https://mayank-gome.onrender.com/

> Hosted on Render's free tier with Neon PostgreSQL. The first load after inactivity can take **~50 seconds** while the service spins up.

---

## Features

- **Library:** Create, edit, and delete entries with format and status filters, progress tracking (stepper), and a dark/light theme toggle.
- **Explore:** Live search with debounce and autocomplete across MangaDex, AniList, and TVMaze, backed by short-lived in-memory caching.
- **Guest View (default):** Anyone can browse the library and use Explore without logging in.
- **Owner Login:** Unlocks create, update, progress increment, and delete actions.

## Architecture

| Concern | Approach |
|---|---|
| External search | **Strategy Pattern:** `ExternalSearchService` delegates to one provider strategy per source (MangaDex, AniList, TVMaze) under `service/external`. Adding a source means adding a strategy; the service stays unchanged. |
| Cover images | Backend image proxy at `/api/external/cover` serves MangaDex covers. |
| Auth | Spring Security with HTTP Basic Auth, stateless sessions, and `BCryptPasswordEncoder`. The frontend verifies owner credentials via `/api/auth/verify`. |
| Persistence | Spring Data JPA / Hibernate with Bean Validation. H2 file database locally (`./data/mediadb`); PostgreSQL (Neon) in production. |
| Testing & CI | Isolated service unit tests (**JUnit 5 + Mockito**) and controller slice tests (**MockMvc**) covering CRUD flows, validation, and `404` handling, run automatically on every push via **GitHub Actions**. |
| Frontend | Vanilla HTML, CSS, and JavaScript served as static resources from `src/main/resources/static`. No frontend framework or build step. |
| Packaging | Maven (wrapper included) and a multi-stage `Dockerfile`, deployed on Render. |

## Tech Stack

- **Backend:** Java 21, Spring Boot 4.2.0, Spring Web MVC, Spring Data JPA / Hibernate, Bean Validation, Spring Security
- **Testing & CI:** JUnit 5, Mockito, Spring MockMvc, GitHub Actions
- **Databases:** H2 (local), PostgreSQL on Neon (production)
- **Frontend:** HTML, CSS, JavaScript
- **Integrations:** MangaDex, AniList, TVMaze
- **Build & Deploy:** Maven, Docker (Eclipse Temurin 21 JRE Alpine), Render

---

## Running Locally

**Prerequisite:** JDK 21 (Maven is not needed; the wrapper is included).

```bash
git clone [https://github.com/MayankGome99/media-tracker.git](https://github.com/MayankGome99/media-tracker.git)
cd media-tracker

# macOS / Linux
./mvnw spring-boot:run

# Windows
./mvnw.cmd spring-boot:run
```

The app starts with the default profile on an H2 file database at `./data/mediadb`. Open http://localhost:8080 for Guest View.

**Owner login (local):** username `Mayank`, password from the `OWNER_PASSWORD` environment variable (defaults to `local-dev-only` if unset). Click **Owner Login** in the UI and enter them.

---

## Testing

The test suite runs automatically on every push and pull request to `main` via GitHub Actions (`.github/workflows/ci.yml`), or locally with:

```bash
# macOS / Linux
./mvnw test

# Windows
./mvnw.cmd test
```

- **Service Unit Tests (JUnit 5 + Mockito):** Verifies `MediaItemService` CRUD operations (`create`, `getById`, `update`, `delete`), `ResourceNotFoundException` paths, and repository interaction guardrails (`verify` / `never`).
- **Controller Tests (MockMvc):** Verifies HTTP contracts (`200 OK`, `400 Bad Request`, `404 Not Found`) and request validation.

---

## Production Deployment

Production runs with the `prod` profile against PostgreSQL (Neon), built from the included `Dockerfile` and deployed on Render.

| Variable | Purpose |
|---|---|
| `SPRING_PROFILES_ACTIVE` | `prod` enables the PostgreSQL configuration |
| `DB_URL` | JDBC URL for the PostgreSQL database |
| `DB_USERNAME` | Database username |
| `DB_PASSWORD` | Database password |
| `OWNER_PASSWORD` | Owner login password (`app.owner.password`) |
| `OWNER_USERNAME` | Optional owner username (defaults to `Mayank`) |

**Docker (multi-stage):** A Maven build stage packages the app, then an Eclipse Temurin 21 JRE (Alpine) stage runs the JAR.

**Render:** Create a Web Service from this repo using the Docker runtime, add the variables above, and deploy.

---

## Author

**Mayank Gome** · [GitHub @MayankGome99](https://github.com/MayankGome99)
