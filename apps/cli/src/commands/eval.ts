import { EvaluationReport } from "@repo/domain/Evaluation";
import { EvaluationService } from "@repo/okf";
import { Console, Effect, FileSystem, Option, Path, Schema } from "effect";
import { Command } from "effect/unstable/cli";
import { bundlePath } from "../args";
import { output, schema } from "../flags";

export const evaluate = Command.make(
  "eval",
  { bundlePath, output, schema },
  ({ bundlePath, output, schema }) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;
      const evaluation = yield* EvaluationService;
      const report = yield* evaluation.evaluate(bundlePath);

      // NOTE: JSON Schema generation, serialization, output-file handling, and
      // stdout are CLI projections. Keep the existing report and { report, schema }
      // payloads until the separate evaluation-profile work begins.
      const payload = schema
        ? {
            report,
            schema: Schema.toJsonSchemaDocument(EvaluationReport),
          }
        : report;
      const json = JSON.stringify(payload, null, 2);

      yield* Option.match(output, {
        onNone: () => Effect.void,
        onSome: (outputPath) =>
          Effect.gen(function* () {
            yield* fs.makeDirectory(path.dirname(outputPath), {
              recursive: true,
            });
            yield* fs.writeFileString(outputPath, json);
          }),
      });

      yield* Console.log(json);
    }).pipe(Effect.provide(EvaluationService.Live)),
).pipe(
  Command.withDescription("Explore an OKF bundle's structural properties"),
);
