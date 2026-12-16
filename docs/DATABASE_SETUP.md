# PostgreSQL setup

PACLIPS uses Prisma ORM with PostgreSQL. Use a hosted PostgreSQL database such as Neon or
Supabase for development, or a PostgreSQL server managed by the host. Docker is not used.

1. Create a PostgreSQL database with your provider and copy its connection string.
2. Copy `.env.example` to `.env` and set `DATABASE_URL` to that connection string. Prisma CLI loads `.env` through `dotenv/config`.
3. Install the dependencies and generate the Prisma client with the package scripts.
4. Create and apply the initial migration with `npm.cmd run db:migrate -- --name init`.
5. Load fictional sample records with `npm.cmd run db:seed`.

The Prisma CLI uses `prisma.config.ts`; it reads the database URL from the environment. The
fallback URL points only to a local PostgreSQL server and is not a hosted credential. Do not
commit `.env.local` or put a production connection string in source control.

`db:seed` is repeatable and uses stable sample identifiers. It creates fictional brands and
accounts only; it does not create passwords. See [SEED_ACCOUNTS.md](./SEED_ACCOUNTS.md).

## Applying later schema changes

Milestone 7 adds manual funding requests and their status relation. After pulling the project
changes, create/apply the migration with:

```powershell
npm.cmd run db:migrate -- --name brand_funding_requests
```

Then regenerate Prisma Client if the install hook did not do so:

```powershell
npm.cmd run db:generate
```
