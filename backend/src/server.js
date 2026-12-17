import { createApp } from './app.js';
import { getEnvConfig } from './config/env.js';

const config = getEnvConfig();
const app = createApp({ config });

app.listen(config.port, () => {
  console.log(`Epson Connect V2 API listening on http://localhost:${config.port}`);
  console.log(`Swagger UI available at http://localhost:${config.port}/api-docs`);
});
