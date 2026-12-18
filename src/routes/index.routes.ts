import type { FastifyInstance } from "fastify";
import { analyzeRoutes } from "@/routes/analyze.route";

export async function registerRoutes(fastify: FastifyInstance) {
  await fastify.register(analyzeRoutes);
}
