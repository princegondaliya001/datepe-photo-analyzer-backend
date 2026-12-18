import type { FastifyInstance } from "fastify";
import fp from "fastify-plugin";
import multipart from "@fastify/multipart";
import { UPLOAD_CONSTRAINTS } from "@/constants";

async function multipartPlugin(fastify: FastifyInstance) {
  await fastify.register(multipart, {
    limits: {
      fileSize: UPLOAD_CONSTRAINTS.maxFileSizeBytes,
      files: UPLOAD_CONSTRAINTS.comparePhotoCount,
    },
  });
}

export default fp(multipartPlugin, { name: "multipart" });
