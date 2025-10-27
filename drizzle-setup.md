Instructions from supabase
.env
DATABASE_URL="postgresql://postgres.trqqrzyrpagmkwdurksz:[YOUR-PASSWORD]@aws-1-ap-south-1.pooler.supabase.com:6543/postgres"

my password is "Sh1rayuk1cute!" i don't know if we need to do something with "!" or not. 

index.tsx

import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { users } from './schema'

const connectionString = process.env.DATABASE_URL

// Disable prefetch as it is not supported for "Transaction" pool mode
const client = postgres(connectionString, { prepare: false })
const db = drizzle(client);

const allUsers = await db.select().from(users);
        



these are instructions i got from gpt on makng the drizzle setup clean. i need to do different schemas for different "apps" just like django, and edit and modify models and migrate very simply without breaking anything just like django too

| Django habit                  | What you do in Drizzle                                               |
| ----------------------------- | -------------------------------------------------------------------- |
| `models.py` per app           | Create one `schema.ts` per app                                       |
| Auto migrations               | Run `drizzle-kit generate` then `drizzle-kit push`                   |
| `INSTALLED_APPS`              | Import all your schema files once in `drizzle.config.ts`             |
| `manage.py`                   | Use the `drizzle-kit` CLI directly                                   |
| ORM queries                   | Use `db.query.<table>` and `where()` instead of `.objects.filter()`  |
| Separate apps with migrations | You can literally do that by folder structure — Drizzle doesn’t care |

we can do aliases as well
{
  "scripts": {
    "db:makemigrations": "drizzle-kit generate --name",
    "db:migrate": "drizzle-kit migrate",
    "db:push": "drizzle-kit push",
    "db:check": "drizzle-kit check"
  }
}

