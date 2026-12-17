import path from "node:path";
import { createApp } from "./app";
import { openDatabase } from "./db";

const PORT = Number(process.env.PORT ?? 4000);
const DB_PATH = process.env.DB_PATH ?? path.resolve(__dirname, "..", "data", "opsqueue.db");

const db = openDatabase(DB_PATH);
const app = createApp(db);

const server = app.listen(PORT, () => {
  console.log(`Ops Queue API listening on http://localhost:${PORT}  (db: ${DB_PATH})`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);