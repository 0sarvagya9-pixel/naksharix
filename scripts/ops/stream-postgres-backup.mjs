import { spawnSync } from "node:child_process";

try {
  const url = new URL(process.env.BACKUP_DATABASE_URL || "");
  const database = decodeURIComponent(url.pathname.slice(1));
  if (!["postgres:", "postgresql:"].includes(url.protocol) ||
      !url.hostname || !url.username || !database) {
    throw new Error("Invalid database connection");
  }
  const connection = {
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: database,
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: "system",
    PGOPTIONS: "-c default_transaction_read_only=on",
  };
  for (const [parameter, variable] of [
    ["channel_binding", "PGCHANNELBINDING"],
    ["connect_timeout", "PGCONNECT_TIMEOUT"],
    ["application_name", "PGAPPNAME"],
    ["sslnegotiation", "PGSSLNEGOTIATION"],
  ]) {
    if (url.searchParams.has(parameter)) connection[variable] = url.searchParams.get(parameter);
  }
  // Docker forwards named fields from its environment. Its arguments and the
  // pg_dump process arguments contain neither a credential nor the source URI.
  const environmentArgs = Object.keys(connection).flatMap(name => ["--env", name]);
  const result = spawnSync("docker", [
    "run", "--rm", "--network", "host", ...environmentArgs, "postgres:17-alpine",
    "pg_dump", "--no-password", "--format=custom", "--no-owner", "--no-privileges",
  ], {
    env: { PATH: process.env.PATH, ...connection },
    stdio: ["ignore", "inherit", "ignore"],
  });
  if (result.status !== 0) throw new Error("Export failed");
} catch {
  console.error("PostgreSQL backup export failed. No ciphertext will be uploaded.");
  process.exitCode = 1;
}
