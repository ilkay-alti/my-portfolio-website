import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const TEST_DB_PATH = path.resolve(process.cwd(), "prisma", "test.db");
const TEST_DB_JOURNAL = `${TEST_DB_PATH}-journal`;

function removeTestDbFiles() {
  for (const file of [TEST_DB_PATH, TEST_DB_JOURNAL]) {
    if (fs.existsSync(file)) {
      fs.rmSync(file, { force: true });
    }
  }
}

export async function setup() {
  removeTestDbFiles();
  execSync("npx prisma db push --skip-generate --accept-data-loss", {
    stdio: "pipe",
    env: {
      ...process.env,
      DATABASE_URL: "file:./test.db",
    },
  });
}

export async function teardown() {
  removeTestDbFiles();
}
