import postgres from 'postgres';
import { config } from 'dotenv';

config({ path: '.env.local' });

async function main() {
  const sql = postgres(process.env.DATABASE_URL!);

  const migration = `
DROP FUNCTION IF EXISTS get_user_emails(uuid[]);

CREATE FUNCTION get_user_emails(user_ids uuid[])
RETURNS TABLE (id uuid, email character varying)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT au.id, au.email::character varying
  FROM auth.users au
  WHERE au.id = ANY(user_ids);
END;
$$;

GRANT EXECUTE ON FUNCTION get_user_emails(uuid[]) TO authenticated;
`;

  await sql.unsafe(migration);
  console.log('Function created successfully');
  await sql.end();
}

main();
