import { RoutingSnapshot } from './RoutingSnapshot';
import { RouteVersion, RouteStep, RouteStepStatus, RouteStatus } from './RouteVersion';
import { Action } from '../graph/types';
import { normalizeOrderingEdges } from '../graph/edges';

/**
 * The Route Engine is the sole sequencing authority (ADR-002).
 * Identical Routing Snapshots must always produce identical Routes.
 *
 * Sequencing rules:
 * 1. Completed Actions are contracted out of the graph first, so ordering and
 *    Focus selection depend only on the remaining actionable work — never on
 *    the ids or titles of Actions that are already done.
 * 2. The remaining DAG is ordered with Kahn's algorithm using the canonical
 *    lexicographic ranking tuple, followed by stable title/id tie-breaks.
 * 3. The Focus Action is the first currently-available Action in that order.
 * 4. Completed Actions are appended last, in stable order, for Route History.
 */
export class RouteEngine {
  static generateRoute(snapshot: RoutingSnapshot): RouteVersion {
    const { graph } = snapshot;
    const actions = graph.nodes.filter(n => n.type === 'ACTION') as Action[];

    if (actions.length === 0) {
      return new RouteVersion(
        `rt_${snapshot.id}`,
        snapshot.id,
        [],
        undefined,
        RouteStatus.EMPTY
      );
    }

    const byId = new Map(actions.map(a => [a.id, a]));
    const actionIds = new Set(actions.map(a => a.id));
    const edges = normalizeOrderingEdges(actionIds, graph.dependencies);

    const isCompleted = (id: string) => byId.get(id)!.status === 'COMPLETED';
    const stableCompare = (a: string, b: string) => {
      const ta = byId.get(a)!.title;
      const tb = byId.get(b)!.title;
      return ta.localeCompare(tb) || a.localeCompare(b);
    };

    // Direct relations over ALL actions (used for unlocks/blockedBy display).
    const childrenOf = new Map<string, string[]>();
    const parentsOf = new Map<string, string[]>();
    for (const e of edges) {
      childrenOf.set(e.fromId, [...(childrenOf.get(e.fromId) || []), e.toId]);
      parentsOf.set(e.toId, [...(parentsOf.get(e.toId) || []), e.fromId]);
    }

    const transitiveUnlockCount = (id: string): number => {
      const seen = new Set<string>();
      const pending = [...(childrenOf.get(id) || [])];
      while (pending.length > 0) {
        const child = pending.pop()!;
        if (seen.has(child) || isCompleted(child)) continue;
        seen.add(child);
        pending.push(...(childrenOf.get(child) || []));
      }
      return seen.size;
    };

    const boolRank = (value: boolean | undefined) => (value ? 1 : 0);
    const numberRank = (value: number | undefined) =>
      Number.isFinite(value) ? Number(value) : 0;
    /** An effort nobody stated is not a low one, so it sorts after every stated effort. */
    const effortRank = (value: number | undefined) =>
      Number.isFinite(value) ? Number(value) : Number.MAX_SAFE_INTEGER;
    const deadlineRank = (value: string | undefined) => {
      if (!value) return Number.POSITIVE_INFINITY;
      const parsed = Date.parse(value);
      return Number.isFinite(parsed) ? parsed : Number.POSITIVE_INFINITY;
    };
    const createdAtRank = (value: Date | undefined) => value?.getTime() ?? 0;

    /** Higher-value factors sort first; deadline/effort/timestamps sort earlier first. */
    const compare = (a: string, b: string) => {
      const aa = byId.get(a)!;
      const bb = byId.get(b)!;
      const ar = aa.routing;
      const br = bb.routing;

      return (
        boolRank(br?.criticalDeadline) - boolRank(ar?.criticalDeadline) ||
        deadlineRank(ar?.deadline) - deadlineRank(br?.deadline) ||
        boolRank(br?.mandatoryObligation) - boolRank(ar?.mandatoryObligation) ||
        boolRank(br?.officeTimeLimit) - boolRank(ar?.officeTimeLimit) ||
        boolRank((childrenOf.get(b) || []).some(id => !isCompleted(id))) -
          boolRank((childrenOf.get(a) || []).some(id => !isCompleted(id))) ||
        transitiveUnlockCount(b) - transitiveUnlockCount(a) ||
        numberRank(br?.blockerReduction) - numberRank(ar?.blockerReduction) ||
        numberRank(br?.goalAlignment) - numberRank(ar?.goalAlignment) ||
        numberRank(br?.userPriority) - numberRank(ar?.userPriority) ||
        numberRank(br?.conflictAvoidance) - numberRank(ar?.conflictAvoidance) ||
        effortRank(ar?.effortCost) - effortRank(br?.effortCost) ||
        createdAtRank(aa.createdAt) - createdAtRank(bb.createdAt) ||
        stableCompare(a, b)
      );
    };

    // Contracted graph: incomplete actions only; edges from completed sources
    // are satisfied and edges into completed targets are irrelevant.
    const openIds = actions.filter(a => !isCompleted(a.id)).map(a => a.id);
    const inDegree = new Map<string, number>(openIds.map(id => [id, 0]));
    const openChildren = new Map<string, string[]>();
    for (const e of edges) {
      if (!isCompleted(e.fromId) && !isCompleted(e.toId)) {
        inDegree.set(e.toId, (inDegree.get(e.toId) || 0) + 1);
        openChildren.set(e.fromId, [...(openChildren.get(e.fromId) || []), e.toId]);
      }
    }

    const initiallyAvailable = new Set(
      openIds.filter(
        id => inDegree.get(id) === 0 && !(graph.actionBlockers.get(id)?.length)
      )
    );

    // Deterministic total order over incomplete actions (Kahn + stable tie-break).
    const queue = openIds.filter(id => inDegree.get(id) === 0);
    const order: string[] = [];
    const remaining = new Map(inDegree);
    while (queue.length > 0) {
      queue.sort(
        (a, b) =>
          Number(initiallyAvailable.has(b)) - Number(initiallyAvailable.has(a)) ||
          compare(a, b)
      );
      const current = queue.shift()!;
      order.push(current);
      for (const child of openChildren.get(current) || []) {
        const d = remaining.get(child)! - 1;
        remaining.set(child, d);
        if (d === 0) queue.push(child);
      }
    }

    const [focusActionId, runnerUpId] = order.filter(id => initiallyAvailable.has(id));

    /**
     * What put the Focus Action ahead of the next ready one, when neither has a
     * date, an appointment, an office time limit, or a waiting step. Follows `compare` from there on.
     */
    const reasonAhead = (id: string, other: string): string => {
      const first = byId.get(id)!;
      const second = byId.get(other)!;
      const ahead = (factor: 'blockerReduction' | 'goalAlignment' | 'userPriority' | 'conflictAvoidance') =>
        numberRank(first.routing?.[factor]) - numberRank(second.routing?.[factor]);
      if (ahead('blockerReduction')) return 'Several steps are ready. This one is best done first.';
      if (ahead('goalAlignment') || ahead('userPriority')) {
        return 'This comes next because of a goal you set.';
      }
      if (ahead('conflictAvoidance')) {
        return 'This comes next because it clears up a clash with an appointment.';
      }
      const [effort, otherEffort] = [first.routing?.effortCost, second.routing?.effortCost];
      if (effort !== undefined && otherEffort !== undefined && effort !== otherEffort) {
        return 'This comes next because it takes less effort than the other steps that are ready.';
      }
      return createdAtRank(first.createdAt) < createdAtRank(second.createdAt)
        ? 'Several steps are ready. This one was added first.'
        : 'Several steps are ready. You can do them in any order.';
    };

    const openUnlocks = (id: string) =>
      (childrenOf.get(id) || [])
        .filter(childId => !isCompleted(childId))
        .sort(stableCompare)
        .map(childId => byId.get(childId)!.title);

    /** The waiting step to name: the one due soonest, then the first in stable order. */
    const mostPressingUnlock = (id: string) => {
      const waiting = (childrenOf.get(id) || [])
        .filter(childId => !isCompleted(childId))
        .sort(stableCompare)
        .map(childId => byId.get(childId)!);
      return waiting.reduce((first, next) =>
        deadlineRank(next.routing?.deadline) < deadlineRank(first.routing?.deadline) ? next : first
      );
    };

    const openBlockers = (id: string) =>
      [
        ...(parentsOf.get(id) || [])
          .filter(parentId => !isCompleted(parentId))
          .sort(stableCompare)
          .map(parentId => byId.get(parentId)!.title),
        ...(graph.actionBlockers.get(id) ?? []).sort((a, b) => a.localeCompare(b)),
      ];

    const limitsOf = (id: string) => {
      const limits = graph.actionLimits.get(id);
      return limits ? { limits: [...limits].sort((a, b) => a.localeCompare(b)) } : {};
    };

    const steps: RouteStep[] = [];
    let rank = 1;

    for (const id of order) {
      const action = byId.get(id)!;
      const available = initiallyAvailable.has(id);
      const unlocks = openUnlocks(id);
      const blockedBy = openBlockers(id);

      let status: RouteStepStatus;
      const reasonCodes: string[] = [];
      let explanation: string;

      if (available) {
        status = id === focusActionId ? RouteStepStatus.FOCUS : RouteStepStatus.UPCOMING;
        if (action.routing?.criticalDeadline) reasonCodes.push('CRITICAL_DEADLINE');
        if (action.routing?.mandatoryObligation) reasonCodes.push('MANDATORY_OBLIGATION');
        if (action.routing?.officeTimeLimit) reasonCodes.push('OFFICE_TIME_LIMIT');
        if (unlocks.length >= 1) reasonCodes.push('HARD_PREREQUISITE');
        if (unlocks.length >= 2) reasonCodes.push('HIGH_UNLOCK_VALUE');
        if (numberRank(action.routing?.blockerReduction) > 0) {
          reasonCodes.push('BLOCKER_REMOVAL');
        }
        if (
          numberRank(action.routing?.goalAlignment) > 0 ||
          numberRank(action.routing?.userPriority) > 0
        ) {
          reasonCodes.push('USER_PRIORITY');
        }
        if (numberRank(action.routing?.conflictAvoidance) > 0) {
          reasonCodes.push('CONFLICT_AVOIDANCE');
        }
        if (action.routing?.effortCost !== undefined) reasonCodes.push('LOWER_EFFORT');
        if (initiallyAvailable.size === 1) {
          reasonCodes.push('ONLY_ELIGIBLE_ACTION');
        } else {
          reasonCodes.push('STABLE_TIE_BREAK');
        }

        const comesNext = id === focusActionId;
        if (action.routing?.deadline) {
          // The engine has no reader time zone, so it never names a date. The step
          // carries the exact deadline and the view renders it in local time.
          explanation = comesNext
            ? 'This comes next because of its due date.'
            : 'You can do this now. It has a due date.';
        } else if (action.routing?.mandatoryObligation) {
          explanation = comesNext
            ? 'This comes next because of an appointment you must keep.'
            : 'You can do this now. An appointment you must keep depends on it.';
        } else if (action.routing?.officeTimeLimit) {
          explanation = comesNext
            ? 'This comes next because the office can stop or refuse your help if it is late.'
            : 'You can do this now. The office can stop or refuse your help if it is late.';
        } else if (unlocks.length >= 1) {
          const required = `required before ${beforeStep(mostPressingUnlock(id))}`;
          explanation = comesNext
            ? `This comes next because it is ${required}`
            : `You can do this now. It is ${required}`;
        } else if (initiallyAvailable.size === 1) {
          explanation = 'This comes next because it is the only step you can do now.';
        } else if (comesNext) {
          explanation = reasonAhead(id, runnerUpId);
        } else {
          explanation = 'You can do this now. No other step is waiting for it.';
        }
      } else {
        status = RouteStepStatus.BLOCKED;
        reasonCodes.push(
          graph.actionBlockers.get(id)?.length
            ? 'BLOCKED_BY_CONSTRAINT'
            : 'BLOCKED_BY_DEPENDENCY'
        );
        explanation = graph.actionBlockers.get(id)?.length
          ? `This Action is currently blocked because ${formatList(graph.actionBlockers.get(id) ?? [])}.`
          : `You can do this after ${quoteTitles(blockedBy)}`;
      }

      steps.push({
        actionId: id,
        title: action.title,
        description: action.description ?? '',
        status,
        reasonCodes,
        explanation,
        rank: rank++,
        unlocks,
        blockedBy,
        provenance: action.provenance,
        deadline: action.routing?.deadline,
        mandatoryObligation: action.routing?.mandatoryObligation,
        constraintIds: [...(graph.actionConstraintIds.get(id) ?? [])].sort(),
        ...limitsOf(id),
        ...(action.guide ? { guide: action.guide } : {}),
      });
    }

    // Completed actions come last, in stable order, so history stays visible
    // without influencing the actionable sequence.
    const completedIds = actions
      .filter(a => isCompleted(a.id))
      .map(a => a.id)
      .sort(stableCompare);
    for (const id of completedIds) {
      const action = byId.get(id)!;
      steps.push({
        actionId: id,
        title: action.title,
        description: action.description ?? '',
        status: RouteStepStatus.COMPLETED,
        reasonCodes: ['ALREADY_COMPLETED'],
        explanation: 'You have completed this Action.',
        rank: rank++,
        unlocks: openUnlocks(id),
        blockedBy: [],
        provenance: action.provenance,
        deadline: action.routing?.deadline,
        mandatoryObligation: action.routing?.mandatoryObligation,
        constraintIds: [...(graph.actionConstraintIds.get(id) ?? [])].sort(),
        ...limitsOf(id),
        ...(action.guide ? { guide: action.guide } : {}),
      });
    }

    const status: RouteStatus =
      openIds.length === 0
        ? RouteStatus.COMPLETED
        : focusActionId
          ? RouteStatus.ACTIVE
          : RouteStatus.BLOCKED;

    return new RouteVersion(
      `rt_${snapshot.id}`,
      snapshot.id,
      steps,
      focusActionId,
      status
    );
  }
}

function formatList(items: string[]): string {
  if (items.length === 0) return 'its prerequisites';
  if (items.length === 1) return items[0];
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

/** Quotes each title and ends the sentence, as in: “Find your lease” and “Get your ID.” */
function quoteTitles(titles: string[]): string {
  if (titles.length === 0) return 'its prerequisites.';
  const quoted = titles.map(
    (title, index) =>
      index === titles.length - 1 && !/[.!?]$/.test(title) ? `“${title}.”` : `“${title}”`
  );
  return formatList(quoted);
}

/**
 * Titles are imperative, so a title placed after "before you can complete"
 * would run two verbs together. "Complete X" drops its verb, which is the
 * canonical copy. Any other title is quoted whole.
 */
function beforeStep({ title, routing }: { title: string; routing?: { deadline?: string } }): string {
  const match = title.match(/^complete\s+(.*)$/i);
  if (!routing?.deadline) {
    return match ? `you can complete ${match[1].replace(/\.$/, '')}.` : quoteTitles([title]);
  }
  const named = title.replace(/\.$/, '');
  return match
    ? `you can complete ${match[1].replace(/\.$/, '')}, which has a due date.`
    : `“${named}${/[!?]$/.test(named) ? '' : ','}” which has a due date.`;
}
