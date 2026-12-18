import Fastify from "fastify";
import type { TypeBoxTypeProvider } from "@fastify/type-provider-typebox";
import cors from "@fastify/cors";
import { CustomError } from "@/classes/CustomError";
import { SERVER_CONFIG } from "@/constants";
import { multipartPlugin } from "@/plugins";
import { registerRoutes } from "@/routes/index.routes";

export async function createServer() {
  const fastify = Fastify({
    logger: true,
  }).withTypeProvider<TypeBoxTypeProvider>();

  await fastify.register(cors, {
    origin: SERVER_CONFIG.corsOrigin,
  });

  fastify.setErrorHandler((error, request, reply) => {
    request.log.error(error);

    if (error instanceof CustomError) {
      return reply.status(error.statusCode).send({
        success: false,
        error: error.message,
      });
    }

    const fastifyErr = error as { code?: string; validation?: unknown; message?: string };
    if (fastifyErr.code === "FST_REQ_FILE_TOO_LARGE") {
      return reply.status(413).send({
        success: false,
        error: "Uploaded file exceeds the 8 MB maximum size limit.",
      });
    }

    if (fastifyErr.code === "FST_FILES_LIMIT") {
      return reply.status(400).send({
        success: false,
        error: "Too many files uploaded. Upload 1 photo for /analyze or 3 photos for /analyze/compare.",
      });
    }

    if (fastifyErr.validation) {
      return reply.status(400).send({
        success: false,
        error: "Validation failed",
        details: fastifyErr.validation,
      });
    }

    return reply.status(500).send({
      success: false,
      error: "Internal Server Error",
    });
  });

  await fastify.register(multipartPlugin);
  await fastify.register(registerRoutes);

  return fastify;
}
