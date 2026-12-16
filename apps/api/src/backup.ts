import { spawn } from "node:child_process";
import { createCipheriv, randomBytes } from "node:crypto";
import { testing } from "./db.js";
// Run on a single worker. pg_dump includes bytea media and audio.
export async function backup() {
  const { DRIVE_FOLDER, DRIVE_TOKEN, BACKUP_KEY, DATABASE_URL } = process.env;
  if (testing || !DRIVE_FOLDER || !DRIVE_TOKEN || !DATABASE_URL || !BACKUP_KEY)
    return;
  const db = new URL(DATABASE_URL);
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", Buffer.from(BACKUP_KEY, "hex"), iv);
  const dump = spawn(
    "pg_dump",
    ["--format=custom", "--schema=public", "--no-owner", "--no-acl"],
    {
      windowsHide: true,
      env: {
        PATH: process.env.PATH,
        SystemRoot: process.env.SystemRoot,
        PGHOST: db.hostname,
        PGPORT: db.port || "5432",
        PGUSER: decodeURIComponent(db.username),
        PGPASSWORD: decodeURIComponent(db.password),
        PGDATABASE: db.pathname.slice(1),
        PGSSLMODE: "require",
      },
    },
  );
  const done = new Promise<void>((ok, fail) => {
    dump.on("error", fail);
    dump.on("close", (code) =>
      code === 0 ? ok() : fail(Error("dump failed")),
    );
  });
  dump.stderr.resume();
  const chunks = [iv];
  let bytes = 0;
  dump.stdout.on("data", (b) => {
    bytes += b.length;
    if (bytes > 128 * 1024 * 1024) dump.kill();
    else chunks.push(cipher.update(b));
  });
  await done;
  if (bytes === 0 || bytes > 128 * 1024 * 1024)
    throw Error("Snapshot outside size limit");
  chunks.push(cipher.final(), cipher.getAuthTag());
  const boundary = randomBytes(16).toString("hex");
  const metadata = {
    name: "a1ops-" + new Date().toISOString() + ".dump.gcm",
    parents: [DRIVE_FOLDER],
  };
  const body = Buffer.concat([
    Buffer.from(
      "--" +
        boundary +
        "\r\nContent-Type: application/json\r\n\r\n" +
        JSON.stringify(metadata) +
        "\r\n--" +
        boundary +
        "\r\nContent-Type: application/octet-stream\r\n\r\n",
    ),
    ...chunks,
    Buffer.from("\r\n--" + boundary + "--\r\n"),
  ]);
  const r = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + DRIVE_TOKEN,
        "Content-Type": "multipart/related; boundary=" + boundary,
      },
      body,
      signal: AbortSignal.timeout(180000),
    },
  );
  if (!r.ok) throw Error("Drive upload failed");
}
