# Tickr: Event Ticket Booking System
 
A full-stack event ticket booking application built for the Incubyte TDD kata. Users register, browse and search upcoming events, book tickets and cancel bookings. Admins create, edit and delete events and add seats.
 
- **Backend:** Node.js 22, TypeScript (strict), Express 5, PostgreSQL 16, Knex, JWT auth, Zod validation
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router
- **Tests:** Jest + Supertest against a real, separate PostgreSQL test database (188 tests, written test-first)
 
## Screenshots
 
| Light | Dark |
|---|---|
| ![Events, light](docs/screenshots/events-light.png) | ![Events, dark](docs/screenshots/events-dark.png) |
| ![Book dialog](docs/screenshots/book-dialog.png) | ![My bookings](docs/screenshots/my-bookings.png) |
| ![Admin](docs/screenshots/admin.png) | ![Login](docs/screenshots/login.png) |
 
 
---
 
## Features
 
**Users**
- Register and log in (JWT, 1 hour by default). An expired token sends you back to the login page with a message.
- Browse upcoming events, soonest first. Search by name, venue, category, date range and price range.
- Book tickets with a quantity stepper and live total. The **Book** button is disabled when the event is sold out or has started.
- **My Bookings** lists every booking (newest first) with a **Cancel** button only where cancelling is still allowed.
 
**Admins**
- Create, edit and delete events, and add seats to an event.
- Admin is a superset of user: admins can also book and see their own bookings.
 
**Design**
- Warm "ember" palette (orange and crimson) with a light and a dark theme. In dark mode the colours are lifted rather than darkened so they keep their glow.
- Switching theme plays a circular reveal from the toggle button (View Transitions API), with a colour cross-fade fallback. The saved theme is applied before React loads, so there is no flash.
- Light motion only where it helps: staggered card entrance, hover lift, dialog pop-in, toasts, skeleton loaders. `prefers-reduced-motion` is respected.
- Responsive from phone to desktop.
 
---
 
## Getting started
 
### Prerequisites
- Node.js 22+
- Docker Desktop (for PostgreSQL)
 
### 1. Databases
From the repository root:
```bash
docker compose up -d
```
This starts two PostgreSQL 16 containers: **dev on port 5435** and **test on port 5434**. (5435 avoids a clash with a local Postgres on the default ports.)
 
### 2. Backend
```bash
cd backend
cp .env.example .env        # Windows PowerShell: copy .env.example .env
```
Edit `.env` and set `JWT_SECRET` to a long random string, for example:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Then:
```bash
npm ci
npm run migrate                                          # create the tables in the dev database
npm run seed:admin -- admin@example.com 'AdminPass1!'    # create the first admin
npm run dev                                              # API on http://localhost:3000
```
Registration always creates a normal `user`. There is no public way to become an admin; admins are created with the seed script (or `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`).
 
### 3. Frontend
In a second terminal:
```bash
cd frontend
npm ci
npm run dev                                              # http://localhost:5173
```
The Vite dev server proxies `/api` to `http://localhost:3000`, so the browser sees a single origin and no CORS setup is needed in development.
 
### 4. Try it
1. Open http://localhost:5173 and log in as the admin you seeded.
2. Open **Admin**, create a few events, then log out and register a normal user to book them.
 
### Environment variables (`backend/.env`)
| Variable | Purpose |
|---|---|
| `PORT` | API port (default 3000) |
| `DATABASE_URL` | Dev database, `postgres://app:app@localhost:5435/ticketing_dev` |
| `TEST_DATABASE_URL` | Test database, `postgres://app:app@localhost:5434/ticketing_test` |
| `JWT_SECRET` | Secret used to sign tokens (required) |
| `JWT_EXPIRES_IN_SECONDS` | Token lifetime (default 3600) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional defaults for `npm run seed:admin` |
 
---
 
## API overview
 
All errors share one shape: `{ "error": { "code": "...", "message": "..." } }`. Money is an integer in paise (`ticketPriceMinor: 49900` is ₹499.00).
 
| Method and path | Access | Purpose |
|---|---|---|
| `POST /api/auth/register` | public | Create a user account |
| `POST /api/auth/login` | public | Returns `{ token, user }` |
| `GET /api/events` | logged in | Upcoming events, soonest first |
| `GET /api/events/search` | logged in | Filter by `name`, `venue`, `category`, `from`, `to`, `minPriceMinor`, `maxPriceMinor` |
| `POST /api/events` | admin | Create an event |
| `PUT /api/events/:id` | admin | Update an event (seats change only via booking, cancel and add-seats) |
| `DELETE /api/events/:id` | admin | Delete an event (blocked if it has any booking) |
| `POST /api/events/:id/add-seats` | admin | `{ "seats": 50 }` |
| `POST /api/events/:id/book` | logged in | `{ "tickets": 2 }` |
| `GET /api/bookings/me` | logged in | Own bookings, newest first, each with a computed `cancellable` flag |
| `POST /api/bookings/:id/cancel` | owner only | Cancel a booking and return its seats |
 
### Business rules and where they are enforced
| Rule | How |
|---|---|
| Unique event code | Codes are trimmed and upper-cased; a unique index in PostgreSQL decides duplicates (409 `EVENT_CODE_EXISTS`) |
| Ticket count is a whole number, at least 1, at most the seats left | Zod validation (400) plus an atomic `UPDATE ... WHERE seats_available >= n`; failures leave seats unchanged (409 `SEATS_UNAVAILABLE`) |
| No booking of past events | The same atomic update requires `starts_at > now()` (409 `EVENT_STARTED`) |
| Booking record | User, event, tickets, unit price and total price at booking time, booking time, status |
| Cancellation | Only the owner (others get 404, so booking ids are not revealed), only before the event starts, never twice (409), and the tickets go back to the seats in the same transaction |
| Numbers above the 32-bit database limit | Rejected with a clear 400 instead of crashing into a 500 |
 
---
 
## Architecture
 
```
backend/src
  routes/        HTTP only: parse the request, call a service, send the response
  services/      business rules (throw typed errors)
  repositories/  the only place with SQL (Knex)
  validation/    Zod schemas
  middleware/    authenticate, requireAdmin, error handler
  db/            Knex pool, migrations, Postgres error helpers
  app.ts         composition root: builds and connects the objects
frontend/src
  api/           typed API client (one place for tokens and error handling)
  auth/, theme/  context providers
  components/    reusable UI, dialogs and cards
  pages/         Events, My Bookings, Admin, Login and Register
```
 
### Key decisions
- **The database decides conflicts.** Seats are taken with one atomic `UPDATE ... WHERE seats_available >= n` inside a transaction, never "read, check, then write", so two people can't buy the last seat. A concurrency test fires 10 parallel requests at 5 seats and expects exactly 5 successes and 5 rejections.
- **Money as integer paise** (no floating point), **UTC `timestamptz`** for times, **UUID** ids.
- **Price snapshot:** a booking stores the unit and total price at booking time, so later price changes never rewrite history.
- **Cancel by a non-owner returns 404**, not 403, so the API doesn't reveal that someone else's booking exists.
- **Defence in depth:** rules are checked in validation and again by database constraints (unique index, foreign keys, `CHECK` constraints).
- **Knex over Prisma 7:** Prisma 7's ESM/driver-adapter setup conflicts with CommonJS + Jest, and the atomic seat update reads clearly as SQL-like code.
- **Deleting an event with bookings is blocked** (409 `EVENT_HAS_BOOKINGS`) so booking history is never lost.
 
### Known trade-offs
- JWTs are stateless, so a deleted or demoted user keeps access until the token expires (at most 1 hour by default). There is no refresh token or revocation.
- No rate limiting and no pagination (kept out of scope on purpose).
- `PUT /api/events/:id` requires a future date, so an event that has already started can't be edited.
- List and search show upcoming events only.
- Login does not equalise timing between unknown email and wrong password.
- Production deployment would need a CORS configuration or a reverse proxy (development uses the Vite proxy).
 
---
 
## Testing
 
The backend was built test-first: for every feature the git history shows a failing test commit `(red)` followed by the implementation commit `(green)`, with `refactor` commits when code was tidied.
 
```bash
cd backend
npm test                 # 12 suites, 188 tests, real PostgreSQL test database
npm run test:coverage    # with coverage
npx tsc --noEmit         # type check (ts-jest does not type-check tests)
```
 
Tests run against a separate database (port 5434) that is emptied between tests, and the reset helper refuses to run outside the test environment.
 
### Test report
```
Test Suites: 12 passed, 12 total
Tests:       188 passed, 188 total
```


File                   | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s 
-----------------------|---------|----------|---------|---------|-------------------
All files              |   96.96 |     88.8 |   98.88 |   97.54 |                   
 src                   |      98 |       50 |     100 |     100 |                   
  app.ts               |     100 |      100 |     100 |     100 |                   
  config.ts            |   85.71 |       50 |     100 |     100 | 7-21              
  errors.ts            |     100 |      100 |     100 |     100 |                   
 src/db                |     100 |      100 |     100 |     100 |                   
  errors.ts            |     100 |      100 |     100 |     100 |                   
  knex.ts              |     100 |      100 |     100 |     100 |                   
 src/middleware        |   86.66 |    78.57 |      80 |   89.65 |                   
  authenticate.ts      |     100 |      100 |     100 |     100 |                   
  errorHandler.ts      |   71.42 |       50 |      50 |   76.92 | 6,20-22           
  requireAdmin.ts      |     100 |      100 |     100 |     100 |                   
 src/models            |     100 |      100 |     100 |     100 |                   
  event.ts             |     100 |      100 |     100 |     100 |                   
  user.ts              |     100 |      100 |     100 |     100 |                   
 src/repositories      |     100 |      100 |     100 |     100 |                   
  bookingRepository.ts |     100 |      100 |     100 |     100 |                   
  eventRepository.ts   |     100 |      100 |     100 |     100 |                   
  userRepository.ts    |     100 |      100 |     100 |     100 |                   
 src/routes            |     100 |      100 |     100 |     100 |                   
  auth.routes.ts       |     100 |      100 |     100 |     100 |                   
  booking.routes.ts    |     100 |      100 |     100 |     100 |                   
  events.routes.ts     |     100 |      100 |     100 |     100 |                   
 src/services          |   94.87 |    87.75 |     100 |   94.44 |                   
  adminSeeder.ts       |     100 |      100 |     100 |     100 |                   
  authService.ts       |   94.73 |     87.5 |     100 |   94.44 | 27                
  bookingService.ts    |   92.85 |    93.75 |     100 |      92 | 23-24             
  eventService.ts      |    90.9 |    71.42 |     100 |    90.9 | 18,53,75          
  passwordHasher.ts    |     100 |      100 |     100 |     100 |                   
  tokenService.ts      |     100 |      100 |     100 |     100 |                   
 src/test              |   95.83 |    91.66 |     100 |     100 |                   
  authHelpers.ts       |     100 |      100 |     100 |     100 |                   
  factories.ts         |     100 |      100 |     100 |     100 |                   
  resetDb.ts           |   83.33 |       50 |     100 |     100 | 7                 
 src/validation        |     100 |      100 |     100 |     100 |                   
  authSchema.ts        |     100 |      100 |     100 |     100 |                   
  bookingSchema.ts     |     100 |      100 |     100 |     100 |                   
  eventSchema.ts       |     100 |      100 |     100 |     100 |                   
  limits.ts            |     100 |      100 |     100 |     100 |                   
  parse.ts             |     100 |      100 |     100 |     100 |                   

 
| Area | What the tests cover |
|---|---|
| Auth | Register, duplicate emails, validation, login, token expiry and tampering, role checks |
| Events | Create, list, update, delete, unique code, past dates, malformed ids |
| Search | Each filter, combined filters, reversed ranges, `%` and `_` treated literally |
| Booking | Happy path, price snapshot, invalid ticket counts, sold out, started events, **concurrent bookings of the last seats** |
| Cancel | Owner only, twice, after start, seats returned exactly once |
| Integer limits | Oversized prices, seats, filters and booking totals give a clean 400 |
 
The frontend is type-checked and built with `npm run build` and was tested manually; automated UI tests are a next step.
 
---
 
## My AI Usage
 
### Tools
- **Claude (Anthropic), in claude.ai chats.** This is the only AI tool I used. The full, unedited chat history is linked in [`prompts/claude-chat-links.md`](prompts/claude-chat-links.md).
 
### How I used it
- **Planning:** I used Claude to discuss the stack, database schema, API and error design before writing code.
- **Tests and code:** Claude drafted failing tests and then the minimum implementation, one small cycle at a time. I ran the red, pasted the failure, and only then took the green. Every commit where it helped carries a `Co-authored-by: Claude` trailer.
- **Debugging:** Claude helped diagnose a Jest connection-pool problem, a Postgres port clash and strict TypeScript errors.
- **Frontend:** Claude generated the React/Tailwind application structure and components, which I ran and reviewed.
- **Review:** Claude cloned my repository to check the code against my real files and to point out gaps such as the integer-overflow bug.
 
### What I checked and corrected
Working with AI taught me to verify rather than trust. Things found by running the code or tests, not by the AI:
1. A test helper default parameter made a "no token" test pass for the wrong reason.
2. Dependencies were installed locally but missing from `package.json`; a fresh clone would not have compiled.
3. ts-jest does not type-check, so `tsc --noEmit` became a required step before every green commit.
4. A closed shared connection pool broke later test suites.
5. Oversized numbers caused 500 errors, which led to the integer-limit tests and fix.
 
### Reflection

1. AI helped me to do brainstroming ideas around what concepts, tools and process can involve. After discussing ideas it helped me generate boilerplate for backend configuration and drafted me test cases. When i find query regarding transaction, routing, schemas,etc it explained me throughout process  
     
2. IT suggested me idea of having two different databases one for test and actual one. First we had kind of debate on why we should go with seperate databases, then later it explained me how can we get rid of tests effect without getting affect on real one. So i researched and found that developers do used different databses and kind of good habit when we deal with test cases.
     
3. It taught me how TDD is most valuable concept which should be followed by every developer who develops system who has to ensure that all necessary test cases are checked which prevent furtehr bugs.
  
4. I will make sure that in my following projects I will implement test cases before writing actual functions due to which we can keep track on failures and actual failure causing implementations.  
 

## Project history
 
The repository was created on 11 Dec 2026. Commit types: `test` (red), `feat` (green), `refactor`, `fix`, `chore`, `docs`.
 
## Deployment
Not deployed. The app runs locally with the steps above.
 