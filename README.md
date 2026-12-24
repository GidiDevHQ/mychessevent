# MyChessEvent

MyChessEvent is a chess-focused event discovery and organizer platform for real-world chess communities. It is designed to help players discover nearby tournaments, club events, simuls, meetups, and other chess activities, while giving organizers a simple way to publish events, manage registrations, and build trust in their communities.

The project is intentionally being built in stages. The current goal is to validate the core loop first:

- Discover event
- View event details
- Register
- Attend
- Build chess history and reputation

## Product vision

The long-term goal is not just an event directory. MyChessEvent aims to evolve into a broader chess identity and community platform that includes:

- player profiles
- organizer profiles
- community trust and verification
- event management
- results and participation history
- reputation over time
- future club/community features

## Current status

This repo is in an early-stage MVP phase. The backend foundation is already in place for authentication and event discovery, with the next major work focused on:

- completing the auth lifecycle
- organizer event creation
- registration and cancellation
- organizer dashboard APIs
- moderation and reporting
- validation and testing

## Repository structure

```text
mychessevent/
├── apps/
│   └── api/
│       ├── prisma/
│       ├── src/
│       ├── .env.example
│       ├── package.json
│       └── tsconfig.json
├── packages/
├── package.json
├── README.md
└── .gitignore
```

## Backend stack

- NestJS
- TypeScript
- PostgreSQL
- Prisma ORM
- JWT authentication
- Redis + BullMQ (planned for future async background work)

## API modules

The current app structure includes:

- `apps/api/src/modules/auth`
  - registration
  - login
  - JWT auth
  - email verification
  - password reset
  - Google sign-up/sign-in with one-time code exchange
  - Google account profile completion
  - current user profile route

- `apps/api/src/modules/events`
  - event listing
  - event discovery API

- `apps/api/src/modules/profiles`
  - authenticated player profile retrieval and updates (`GET/PATCH /profiles/me`)

- `apps/api/prisma/schema.prisma`
  - `User`
  - `Profile`
  - `Event`
  - `EventRegistration`
  - `Report`
  - `VerificationToken`

## Local setup

### 1. Install dependencies

From the repo root:

```bash
npm install
```

### 2. Set environment variables

Copy the API environment example and update values:

```bash
cp apps/api/.env.example apps/api/.env
```

Example values:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/mychessevents"
PORT=8000
NODE_ENV=development
JWT_SECRET="your-super-secret-key-change-in-production"
JWT_EXPIRATION=7d
FRONTEND_URL="http://localhost:3000"
GOOGLE_CLIENT_ID="your_google_client_id"
GOOGLE_CLIENT_SECRET="your_google_client_secret"
GOOGLE_CALLBACK_URL="http://localhost:8000/auth/google/callback"
```

For Google sign-in, register the callback URL in Google Cloud Console and configure the
matching OAuth client values in `apps/api/.env`. The callback redirects to
`FRONTEND_URL/auth/google/callback` with a short-lived, single-use code. The frontend
exchanges it with `POST /auth/google/exchange`; the access token is returned in the
response body, not placed in the redirect URL. New Google users must complete their
profile with `POST /auth/complete-profile` before using profile-dependent features.

### 3. Run Prisma setup

```bash
cd apps/api
npx prisma generate
npx prisma migrate dev
```

### 4. Start the API

```bash
npm run start:dev
```

## MVP backlog

### Priority 1 — Core trust and auth

- [x] User registration and email verification
- [x] JWT login and authenticated profile access
- [x] Password reset request and single-use reset tokens
- [x] Google sign-up/sign-in with one-time exchange code
- [x] Google account profile completion
- [x] Player profile management

### Priority 2 — Core event workflow

- [ ] Organizer creates an event
- [ ] Event listing and detail retrieval
- [ ] User can register for an event
- [ ] User can cancel a registration
- [ ] Organizer can view participants

### Priority 3 — Trust and safety

- [ ] Event moderation workflow
- [ ] Reports and review flow
- [ ] Organizer verification model

### Priority 4 — Product maturity

- [ ] Organizer dashboard
- [ ] Validation and edge-case enforcement
- [ ] Automated tests for auth and event flows
- [ ] Notification foundation

### Future phases

- V2: community, clubs, reputation
- V3: payments and notifications infrastructure
- V4: tournament management
- V5: FIDE / Lichess / Chess.com integration
- V6: broader ecosystem growth

## Development principles

This project follows a strict MVP-first philosophy:

- Build around real user pain points
- Avoid premature complexity
- Keep the current version small and focused
- Add infrastructure only when the problem justifies it
- Understand and test what is built
- Do not build V6 while calling it V1

## Contribution approach

The project is intended to be both:

1. a real product with real user value
2. a learning vehicle for becoming a stronger full-stack engineer

As a result, the preferred workflow is:

- define the problem clearly
- discuss architecture and trade-offs
- plan the data model and API surface
- implement incrementally
- test the behavior
- review for security and maintainability
- only then expand scope

## Notes

This repository currently focuses on the backend and database foundation. The frontend and some later platform features are intentionally deferred until the core event loop is validated.

> **Email delivery note:** the current email service logs verification and reset links for development. Configure a real email provider before using these flows with real users.
