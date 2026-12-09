# E-commerce app: build guide

## What does this project build?

This project uses a React frontend, a Node.js/Express API, RTK Query for data fetching, and Supabase for the database and authentication. Users can create accounts, sign in, browse and manage products, add items to a cart, and create orders at checkout. An online payment gateway is not currently included.

## Required tools and accounts

1. **Node.js and npm** — to run the JavaScript app and install packages.
2. **Code editor** — for example, Visual Studio Code.
3. **Supabase account/project** — for the PostgreSQL database and Supabase Auth.
4. **Terminal/browser** — for local development and checking the app.

To allow sign-up without email verification, open **Authentication → Sign In / Providers → Email** in the Supabase Dashboard, turn off **Confirm email**, and save the setting. New users will then be able to sign in without confirming their email.

## App structure

- `frontend/` — React UI, Supabase sign-in, RTK Query API calls, and cart.
- `backend/` — Express REST API; verifies JWTs and runs Supabase queries according to each user's permissions.
- `backend/supabase/schema.sql` — database tables, Row Level Security (RLS) policies, and the database function for creating orders.
- Root `package.json` — dependencies and development commands for both apps.

Product prices are entered and displayed in Pakistani rupees (PKR).

Both the browser and server use the Supabase **publishable/anon key**. Never put the secret/service-role key in the browser. Supabase RLS policies enforce database permissions; frontend checks alone are not relied upon.

## Setup and build steps

1. Install Node.js, then run `npm install` from the project root.
2. Create a Supabase project. Get its URL and publishable/anon key from the project settings.
3. Run `backend/supabase/schema.sql` in the Supabase SQL Editor to create the tables, RLS policies, sample products, and `create_order` function. If you have already run an older version of the SQL, run the updated file again to add the demo products.
4. Copy `frontend/.env.example` to `frontend/.env` and `backend/.env.example` to `backend/.env`. Set your Supabase URL/key in both files. The server's `PORT` is its local API port; do not commit secrets to Git.
5. Run `npm run dev` from the project root to start the frontend and API. Vite's default frontend address is `http://localhost:5173`; the API is at `http://localhost:4000`.
6. Sign up or sign in. Browse the products; signed-in users can add, edit, and delete their own products.
7. Add products to the cart and check out. The API verifies product details and prices against the database before creating an order. Payments are not included yet.
8. Run `npm test` for backend validation tests and `npm run build` to build the frontend for production.

## API and data flow

React components call RTK Query endpoints. Each protected request sends the Supabase access token to Express through `Authorization: Bearer ...`. Express verifies the token and forwards the same user token with Supabase queries, allowing RLS to enforce ownership.

- `GET /api/health` — API status.
- `GET /api/products` — list products.
- `POST /api/products`, `PUT /api/products/:id`, `DELETE /api/products/:id` — authenticated product CRUD.
- `GET /api/orders` — orders for the signed-in user.
- `POST /api/orders` — create an order from cart items; the server does not trust prices supplied by the client.
- `/login` — separate sign-in/sign-up page.

## Important precautions

- Do not commit or share `.env` files or Supabase secret keys.
- For production, configure HTTPS, trusted origins, Supabase email-auth settings, and deployment secrets.
- Order checkout runs atomically through a database function. Database RLS policies enforce product and order ownership.
- A payment provider, inventory/reservations, shipping, and production hosting are separate future features.
