# Backend

## SQL Server setup

1. Create a database named `shoe_ecommerce` in SQL Server.
2. Run `database/schema.sql` against that database.
3. Copy `.env.example` to `.env` and enter your SQL Server Authentication login.
4. For a named instance such as SQL Server Express, set `DB_INSTANCE` to the instance name. Leave it empty when connecting by TCP port.
5. Install dependencies with `npm install`, then start the API with `npm run dev`.

The database login and password belong only in the ignored `.env` file. Do not commit or share that file.

The product API is available at `/api/products`; behavior events use `/api/behaviors`.
