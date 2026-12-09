# RoomSync

CISC Department room management system (Central Mindanao University).

- `index.html`, `pages/`, `css/`, `js/` — frontend (plain HTML/CSS/JS)
- `backend/` — Node.js + Express + MySQL API (see [backend/README.md](backend/README.md))

## Running it

1. Set up and start the backend (`cd backend && npm run dev`). It runs on http://localhost:3000.
2. Serve the frontend with VS Code Live Server and open **http://127.0.0.1:5500/index.html**.
   The backend only accepts requests from the URLs in `FRONTEND_URL` in `backend/.env`. If you open the
   frontend from a different address (for example `localhost:5500`), add it there, separated by a comma.
3. Sign in with an account created through `/api/auth/register` or `npm run create-registrar`.

The frontend calls the API through `js/api.js`. To point it at a different backend, change `API_BASE`
there and in the login script in `index.html`.
