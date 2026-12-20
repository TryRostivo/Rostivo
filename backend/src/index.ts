import "dotenv/config";
import { app } from "./app";
import { migrate } from "./db/migrate";

const port = Number(process.env.PORT ?? 3001);
await migrate();
app.listen(port, "0.0.0.0", () => console.info(`Rostivo API listening on ${port}`));
