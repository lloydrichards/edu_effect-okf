import { Array, Effect, Layer } from "effect";
import { EmbeddingModel } from "effect/unstable/ai";

const vectorFor = (input: string): Array<number> =>
  Array.reduce(input.split(""), [0, 0, 0], (vector, character, index) =>
    Array.map(vector, (value, vectorIndex) =>
      vectorIndex === index % vector.length
        ? value + character.charCodeAt(0)
        : value,
    ),
  );

export const DeterministicEmbeddingLive = Layer.effect(
  EmbeddingModel.EmbeddingModel,
  EmbeddingModel.make({
    embedMany: ({ inputs }) =>
      Effect.succeed({
        results: Array.map(inputs, vectorFor),
        usage: { inputTokens: undefined },
      }),
  }),
);
