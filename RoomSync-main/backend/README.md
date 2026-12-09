# RoomSync Backend

Node.js + Express.js + MySQL REST API for RoomSync. The frontend talks to this using `fetch()`, and every response is JSON like this:

```json
{ "success": true, "message": "...", "data": { } }
```

When `success` is `false`, show `message` to the user. It's already written in plain words.

## Setup

1. Install Node.js (v18+) and MySQL (v8+), or XAMPP.
2. Open a terminal in the `backend` folder and run `npm install`
3. Create the database: `mysql -u root -p < database/schema.sql` (or paste `schema.sql` into phpMyAdmin)
4. Copy `.env.example` to `.env`, then put in your MySQL password and a long random `JWT_SECRET`.
5. Create the first Registrar account (nobody can sign up as Registrar from the app):
   `npm run create-registrar -- registrar@cmu.edu.ph Password123 "Juan Dela Cruz"`
6. Run `npm run dev`, then open http://localhost:3000/api/health

## How the frontend should call the API

After login, save `data.token` and send it with every request:

```js
const res = await fetch('http://localhost:3000/api/room-requests/my-requests', {
  headers: { 'Authorization': 'Bearer ' + token }
});
const json = await res.json();
if (!json.success) showError(json.message);
```

For POST/PUT/PATCH with a body, also add `'Content-Type': 'application/json'`.
For schedule import, send `FormData` with the file under the name `file` (don't set Content-Type).

## Folder structure

```
server.js                     starts the server and connects all routes
src/config/db.js              MySQL connection
src/middleware/auth.js        verifyToken (logged in?) + allowRoles (right role?)
src/middleware/upload.js      Excel/CSV upload settings (5 MB max)
src/utils/validators.js       CMU email, password, date and time checks
src/utils/conflict.js         overlap checking (imported classes + approved requests)
src/utils/notify.js           saves notifications
src/controllers/              the actual logic
src/routes/                   URL -> controller
database/schema.sql           7 tables based on the ERD (draft for the DBA)
database/sample_schedule*.csv sample import files (one good, one with errors on purpose)
scripts/createRegistrar.js    makes the first Registrar
```

## API endpoints

S = Student, F = Faculty, R = Registrar

### Account
| Method | URL | Who | Body / Query |
|---|---|---|---|
| POST | /api/auth/register | public | `full_name, email, password, student_id, dept_program, year_level` (always becomes student) |
| POST | /api/auth/login | public | `login_id` (full email or just the part before @), `password` |
| GET | /api/auth/me | S F R | |
| GET | /api/profile | S F R | |
| PUT | /api/profile | S F R | `full_name, dept_program, year_level` (email and role are locked) |

### Rooms and availability
| Method | URL | Who | Body / Query |
|---|---|---|---|
| GET | /api/rooms | S F R | `?search=` |
| GET | /api/rooms/availability | S F R | `?date=&start=&end=` (empty = right now). Returns only room name + status |
| GET | /api/rooms/:id/schedule | S F R | `?date=`. S/F get time + status only. R gets the details |
| POST | /api/rooms | R | `room_name, location, room_type, description, status` |
| PUT | /api/rooms/:id | R | same fields. `{ "status": "inactive" }` deactivates |

Status values: `Available`, `Occupied` (imported class), `Reserved` (approved request), `Unknown` (no imported schedule for that date yet).

### Room-use requests
| Method | URL | Who | Body / Query |
|---|---|---|---|
| POST | /api/room-requests | S F | see example below |
| GET | /api/room-requests/my-requests | S F R | `?status=pending&search=` (own requests only) |
| GET | /api/room-requests/:id | owner or R | |
| POST | /api/room-requests/:id/cancel | owner | only while pending |
| POST | /api/room-requests/:id/approve | R | `assigned_room_id` (required), `assigned_date, assigned_start_time, assigned_end_time` (default = requested) |
| POST | /api/room-requests/:id/reject | R | `rejection_reason` (required) |

### Registrar
| Method | URL | Body / Query |
|---|---|---|
| GET | /api/registrar/dashboard | counts, incoming requests, conflict alerts, recent imports |
| GET | /api/registrar/requests | `?status=&search=` |
| POST | /api/registrar/check-conflict | `room_id, date, start_time, end_time, request_id` |
| GET | /api/registrar/schedules | `?date=&room_id=` (imported classes + approved requests) |
| GET | /api/registrar/users | |
| PATCH | /api/registrar/users/:id/role | `role`: student / faculty / registrar |
| GET | /api/schedule-imports | import history |
| POST | /api/schedule-imports/preview | form-data `file`. Checks only, saves nothing |
| POST | /api/schedule-imports/confirm | form-data `file` (same file again). Saves only if there are 0 problems |

### Notifications
| Method | URL | Body / Query |
|---|---|---|
| GET | /api/notifications | `?filter=unread` or `read` |
| PATCH | /api/notifications/:id/read | |
| PATCH | /api/notifications/read-all | |

### Example: submit a request

```json
{
  "activity_title": "Capstone Defense",
  "activity_type": "Thesis/Capstone Defense",
  "purpose": "Final defense of group 3",
  "requested_date": "2026-11-23",
  "requested_start_time": "8:00 AM",
  "requested_end_time": "9:00 AM",
  "expected_attendees": 10,
  "preferred_room_id": 1,
  "alternative_date": "2026-11-24",
  "alternative_start_time": "1:00 PM",
  "alternative_end_time": "2:00 PM",
  "additional_notes": "Needs projector"
}
```

`activity_type` must be one of: `Examination`, `Thesis/Capstone Defense`, `Research Presentation`, `Meeting`, `Other`.
Times can be `"8:00 AM"` (like the frontend dropdowns) or `"08:00"`.

## Schedule import file format

| Date | Start | End | Room | Subject / Activity | Faculty |
|---|---|---|---|---|---|
| 2026-11-23 | 7:30 AM | 9:00 AM | Room 101 | IT 101 - BSIT 1A | Prof. Santos |

- Date: `YYYY-MM-DD`, `MM/DD/YYYY`, or a real Excel date cell
- Room must match a room name in Manage Rooms (not case sensitive)
- The checks: missing columns, invalid date/time, end before start, unknown room, duplicate rows, overlapping rows, overlap with saved schedules or approved requests
- Faculty is read and shown in the preview, but the ERD has no column for it, so it is not saved

## Status codes

| Code | Meaning |
|---|---|
| 400 | Missing or invalid input |
| 401 | Not logged in / token expired |
| 403 | Your role is not allowed to do this |
| 404 | Not found (also used when it's someone else's request) |
| 409 | Conflict (room/time already taken, duplicate room name, email already used) |
| 500 | Server or database problem |
