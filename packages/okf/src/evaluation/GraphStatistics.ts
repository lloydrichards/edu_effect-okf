import { Array as Arr, Graph, Option, Order, pipe } from "effect";
import type { TopologyEdge } from "./EvaluationTopology";
import { uniqueUndirectedEndpoints } from "./EvaluationTopology";

export const proportion = (part: number, total: number) =>
  total === 0 ? 0 : part / total;

const nearestRankFrom = (sorted: ReadonlyArray<number>, percentile: number) =>
  Arr.get(sorted, Math.ceil(percentile * sorted.length) - 1).pipe(
    Option.getOrElse(() => 0),
  );

/** Sorts once and applies one consistent empty-distribution and percentile policy. */
export const summarizeDistribution = (values: ReadonlyArray<number>) => {
  const sorted = Arr.sort(values, Order.Number);
  return {
    p50: nearestRankFrom(sorted, 0.5),
    p90: nearestRankFrom(sorted, 0.9),
  };
};

export const summarizeExtendedDistribution = (
  values: ReadonlyArray<number>,
) => ({
  ...summarizeDistribution(values),
  max: Arr.reduce(values, 0, (maximum, value) => Math.max(maximum, value)),
});

export const normalizedEntropy = (counts: ReadonlyArray<number>) => {
  const total = Arr.reduce(counts, 0, (sum, count) => sum + count);
  if (counts.length <= 1 || total === 0) return 0;

  return (
    Arr.reduce(counts, 0, (entropy, count) => {
      const probability = count / total;
      return entropy - probability * Math.log(probability);
    }) / Math.log(counts.length)
  );
};

export const weakComponentSizes = (
  conceptIds: ReadonlyArray<string>,
  topology: ReadonlyArray<TopologyEdge>,
) => {
  const topologyGraph = Graph.undirected<string, void>((mutable) => {
    const nodeById = new Map(
      pipe(
        conceptIds,
        Arr.map((id) => [id, Graph.addNode(mutable, id)] as const),
      ),
    );

    for (const { sourceId, targetId } of topology) {
      const source = nodeById.get(sourceId);
      const target = nodeById.get(targetId);
      if (source !== undefined && target !== undefined) {
        Graph.addEdge(mutable, source, target, undefined);
      }
    }
  });

  return pipe(Graph.connectedComponents(topologyGraph), Arr.map(Arr.length));
};

export const analyzeDegrees = (
  conceptIds: ReadonlyArray<string>,
  topology: ReadonlyArray<TopologyEdge>,
) => {
  const inbound = new Map<string, number>(
    pipe(
      conceptIds,
      Arr.map((id) => [id, 0] as const),
    ),
  );
  const outbound = new Map<string, number>(
    pipe(
      conceptIds,
      Arr.map((id) => [id, 0] as const),
    ),
  );

  for (const { sourceId, targetId } of topology) {
    outbound.set(sourceId, (outbound.get(sourceId) ?? 0) + 1);
    inbound.set(targetId, (inbound.get(targetId) ?? 0) + 1);
  }

  const inDegrees = pipe(
    conceptIds,
    Arr.map((id) => inbound.get(id) ?? 0),
  );
  const outDegrees = pipe(
    conceptIds,
    Arr.map((id) => outbound.get(id) ?? 0),
  );
  const isolatedConceptIds = pipe(
    conceptIds,
    Arr.zip(Arr.zip(inDegrees, outDegrees)),
    Arr.filter(([, [incoming, outgoing]]) => incoming + outgoing === 0),
    Arr.map(([id]) => id),
  );

  return {
    inDegrees,
    outDegrees,
    isolatedConceptIds,
    isolatedCount: isolatedConceptIds.length,
    withOutboundCount: Arr.countBy(outDegrees, (degree) => degree > 0),
    withoutInboundCount: Arr.countBy(inDegrees, (degree) => degree === 0),
  };
};

export const analyzeResilience = (
  conceptIds: ReadonlyArray<string>,
  topology: ReadonlyArray<TopologyEdge>,
) => {
  const edges = uniqueUndirectedEndpoints(topology);
  const neighbors = new Map(
    Arr.map(
      conceptIds,
      (conceptId) => [conceptId, [] as Array<string>] as const,
    ),
  );
  for (const { sourceId, targetId } of edges) {
    neighbors.get(sourceId)?.push(targetId);
    neighbors.get(targetId)?.push(sourceId);
  }
  for (const adjacent of neighbors.values()) adjacent.sort(Order.String);

  const discovery = new Map<string, number>();
  const low = new Map<string, number>();
  const parent = new Map<string, string>();
  const articulationConcepts = new Set<string>();
  const bridgeRelationships: Array<TopologyEdge> = [];
  let time = 0;

  type Frame = { readonly id: string; next: number; children: number };
  for (const root of conceptIds) {
    if (discovery.has(root)) continue;
    discovery.set(root, time);
    low.set(root, time++);
    const stack: Array<Frame> = [{ id: root, next: 0, children: 0 }];

    while (stack.length > 0) {
      const frame = stack.at(-1);
      if (frame === undefined) break;
      const adjacent = neighbors.get(frame.id) ?? [];
      const neighbor = adjacent.at(frame.next);
      if (neighbor !== undefined) {
        frame.next += 1;
        if (!discovery.has(neighbor)) {
          frame.children += 1;
          parent.set(neighbor, frame.id);
          discovery.set(neighbor, time);
          low.set(neighbor, time++);
          stack.push({ id: neighbor, next: 0, children: 0 });
        } else if (parent.get(frame.id) !== neighbor) {
          low.set(
            frame.id,
            Math.min(low.get(frame.id) ?? 0, discovery.get(neighbor) ?? 0),
          );
        }
        continue;
      }

      stack.pop();
      const parentId = parent.get(frame.id);
      if (parentId === undefined) {
        if (frame.children > 1) articulationConcepts.add(frame.id);
        continue;
      }
      low.set(
        parentId,
        Math.min(low.get(parentId) ?? 0, low.get(frame.id) ?? 0),
      );
      if (
        parent.has(parentId) &&
        (low.get(frame.id) ?? 0) >= (discovery.get(parentId) ?? 0)
      ) {
        articulationConcepts.add(parentId);
      }
      if ((low.get(frame.id) ?? 0) > (discovery.get(parentId) ?? 0)) {
        bridgeRelationships.push(
          parentId < frame.id
            ? { sourceId: parentId, targetId: frame.id }
            : { sourceId: frame.id, targetId: parentId },
        );
      }
    }
  }

  return {
    articulationConcepts: Arr.sort([...articulationConcepts], Order.String),
    bridgeRelationships: Arr.sort(
      bridgeRelationships,
      Order.combine(
        Order.mapInput(Order.String, (edge: TopologyEdge) => edge.sourceId),
        Order.mapInput(Order.String, (edge: TopologyEdge) => edge.targetId),
      ),
    ),
    undirectedEdgeCount: edges.length,
  };
};
