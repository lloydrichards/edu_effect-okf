import { afterAll, assert, beforeAll, describe, it } from "@effect/vitest";
import { Array, Effect, Layer } from "effect";
import { EmbeddingModel } from "effect/unstable/ai";
import {
  GenericContainer,
  type StartedTestContainer,
  Wait,
} from "testcontainers";
import { DeterministicEmbeddingLive } from "../testing/DeterministicEmbedding";
import { RagService } from "./RagService";

let chroma: StartedTestContainer | undefined;
const chromaUrlKey = "CHROMA_URL";

beforeAll(async () => {
  chroma = await new GenericContainer("chromadb/chroma:1.5.0")
    .withExposedPorts(8000)
    .withWaitStrategy(Wait.forHttp("/api/v2/heartbeat", 8000))
    .start();
  process.env[chromaUrlKey] =
    `http://${chroma.getHost()}:${chroma.getMappedPort(8000)}`;
});

afterAll(async () => {
  await chroma?.stop();
  delete process.env[chromaUrlKey];
});

const TestLayer = Layer.mergeAll(
  RagService.Default,
  DeterministicEmbeddingLive,
);

describe("RagService ChromaDB E2E", () => {
  it.live("ingests and retrieves deterministic embeddings from ChromaDB", () =>
    Effect.gen(function* () {
      const model = yield* EmbeddingModel.EmbeddingModel;
      const rag = yield* RagService;
      const documents = ["cats chase yarn", "dogs fetch balls"];
      const embeddings = yield* model.embedMany(documents);

      yield* rag.ingest({
        collection: "okf_e2e_vectors",
        ids: ["cats", "dogs"],
        documents,
        embeddings: Array.map(embeddings.embeddings, (embedding) => [
          ...embedding.vector,
        ]),
      });

      const query = yield* model.embed("cats chase yarn");
      const hits = yield* rag.retrieve({
        collection: "okf_e2e_vectors",
        embedding: [...query.vector],
        limit: 1,
      });

      assert.strictEqual(hits.length, 1);
      assert.strictEqual(hits[0]?.id, "cats");
    }).pipe(Effect.provide(TestLayer)),
  );
});
