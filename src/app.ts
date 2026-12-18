import { SERVER_CONFIG } from "@/constants";
import { createServer } from "@/server";

async function start() {
  const server = await createServer();

  try {
    await server.listen({ port: SERVER_CONFIG.port, host: SERVER_CONFIG.host });
    server.log.info(`Server is running at http://localhost:${SERVER_CONFIG.port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }

  const shutdown = async () => {
    server.log.info("Shutting down server gracefully...");
    await server.close();
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start();
