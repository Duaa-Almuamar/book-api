import { env } from "./config/env.js";
import { app } from "./app.js";
import { seedAdmin } from "./services/user.service.js";

// The admin account comes from .env and is created before the server accepts requests.
const admin = await seedAdmin(env.ADMIN_EMAIL, env.ADMIN_PASSWORD);
console.log(`Seeded ADMIN user: ${admin.email}`);

app.listen(env.PORT, () => {
  console.log(`Book API listening on http://localhost:${env.PORT}`);
});
