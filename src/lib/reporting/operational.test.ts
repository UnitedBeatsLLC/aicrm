import { describe, it, expect } from 'vitest';
import { computeOperationalReport, type TaskFact, type AgentDisplay } from './operational';

const AGENTS: AgentDisplay[] = [
  { agentId: 'a1', name: 'Ada', email: 'ada@example.com' },
  { agentId: 'a2', name: 'Bob', email: 'bob@example.com' },
];

const AS_OF = new Date('2026-12-10T12:00:00.000Z');
const SINCE = new Date('2026-11-10T12:00:00.000Z');

function task(partial: Partial<TaskFact> & { agentId: string }): TaskFact {
  return {
    status: 'pending',
    type: 'call',
    dueDate: null,
    updatedAt: AS_OF,
    ...partial,
  };
}

function report(tasks: TaskFact[], agents: AgentDisplay[] = AGENTS) {
  return computeOperationalReport({ tasks, agents, asOf: AS_OF, since: SINCE });
}

describe('computeOperationalReport — point-in-time counts', () => {
  it('returns zeroed rows and null rates when there is no work', () => {
    const r = report([]);
    expect(r.agents).toHaveLength(2);
    expect(r.totals.open).toBe(0);
    expect(r.totals.completionRate).toBeNull();
    expect(r.followUp.overdueRate).toBeNull();
    expect(r.followUp.onTimeRate).toBeNull();
  });

  it('counts pending and in_progress as open', () => {
    const r = report([
      task({ agentId: 'a1', status: 'pending' }),
      task({ agentId: 'a1', status: 'in_progress' }),
      task({ agentId: 'a1', status: 'completed' }),
    ]);
    expect(r.totals.pending).toBe(1);
    expect(r.totals.inProgress).toBe(1);
    expect(r.totals.open).toBe(2);
    expect(r.totals.completed).toBe(1);
  });

  it('marks actionable tasks past due as overdue, never completed/cancelled', () => {
    const r = report([
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-01T00:00:00.000Z') }),
      task({ agentId: 'a1', status: 'completed', dueDate: new Date('2026-12-01T00:00:00.000Z') }),
      task({ agentId: 'a1', status: 'cancelled', dueDate: new Date('2026-12-01T00:00:00.000Z') }),
    ]);
    expect(r.totals.overdue).toBe(1);
    expect(r.totals.cancelled).toBe(1);
  });

  it('never marks a task without a dueDate overdue', () => {
    const r = report([task({ agentId: 'a1', status: 'pending', dueDate: null })]);
    expect(r.totals.overdue).toBe(0);
    expect(r.followUp.withDueDate).toBe(0);
    expect(r.followUp.overdueRate).toBeNull();
  });

  it('treats dueDate on the same UTC day as dueToday, not overdue', () => {
    const r = report([
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-10T01:00:00.000Z') }),
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-10T23:00:00.000Z') }),
    ]);
    expect(r.totals.dueToday).toBe(2);
    expect(r.totals.overdue).toBe(0);
    expect(r.totals.dueThisWeek).toBe(0);
  });

  it('counts dueThisWeek only for dates after today and within 7 days of asOf', () => {
    const r = report([
      // tomorrow -> this week
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-11T12:00:00.000Z') }),
      // +8 days -> outside the week window
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-18T12:00:00.000Z') }),
    ]);
    expect(r.totals.dueThisWeek).toBe(1);
  });

  it('buckets overdue aging by days past due', () => {
    const r = report([
      // 1 day past
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-09T12:00:00.000Z') }),
      // 5 days past
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-12-05T12:00:00.000Z') }),
      // 10 days past
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-11-30T12:00:00.000Z') }),
      // 20 days past
      task({ agentId: 'a1', status: 'pending', dueDate: new Date('2026-11-20T12:00:00.000Z') }),
    ]);
    expect(r.followUp.aging).toEqual({ d0_2: 1, d3_7: 1, d8_14: 1, d15plus: 1 });
    expect(r.followUp.overdue).toBe(4);
    expect(r.followUp.overdueRate).toBe(1);
  });

  it('completionRate excludes cancelled from the denominator', () => {
    const r = report([
      task({ agentId: 'a1', status: 'completed' }),
      task({ agentId: 'a1', status: 'pending' }),
      task({ agentId: 'a1', status: 'cancelled' }),
    ]);
    expect(r.totals.completionRate).toBeCloseTo(0.5);
  });

  it('sorts agents by overdue desc, then open desc', () => {
    const r = report([
      task({ agentId: 'a1', status: 'pending' }),
      task({ agentId: 'a2', status: 'pending', dueDate: new Date('2026-12-01T00:00:00.000Z') }),
      task({ agentId: 'a2', status: 'pending', dueDate: new Date('2026-12-02T00:00:00.000Z') }),
    ]);
    expect(r.agents[0].agentId).toBe('a2');
    expect(r.agents[0].overdue).toBe(2);
    expect(r.agents[1].agentId).toBe('a1');
    expect(r.agents[1].open).toBe(1);
    expect(r.agents[1].overdue).toBe(0);
  });

  it('includes a task whose agent is missing from the display list rather than dropping it', () => {
    const r = report([task({ agentId: 'ghost', status: 'pending' })], AGENTS);
    const ghost = r.agents.find((a) => a.agentId === 'ghost');
    expect(ghost).toBeDefined();
    expect(ghost?.open).toBe(1);
    expect(ghost?.name).toBeNull();
    expect(r.totals.open).toBe(1);
  });
});

describe('computeOperationalReport — follow-up compliance', () => {
  it('splits onTime vs late using updatedAt against dueDate, windowed by since', () => {
    const r = report([
      // completed on time (updatedAt <= dueDate), inside window
      task({
        agentId: 'a1',
        status: 'completed',
        dueDate: new Date('2026-12-05T00:00:00.000Z'),
        updatedAt: new Date('2026-12-04T00:00:00.000Z'),
      }),
      // completed late
      task({
        agentId: 'a1',
        status: 'completed',
        dueDate: new Date('2026-12-05T00:00:00.000Z'),
        updatedAt: new Date('2026-12-07T00:00:00.000Z'),
      }),
      // completed on time but BEFORE the since window — excluded
      task({
        agentId: 'a1',
        status: 'completed',
        dueDate: new Date('2026-11-01T00:00:00.000Z'),
        updatedAt: new Date('2026-11-01T00:00:00.000Z'),
      }),
    ]);
    expect(r.followUp.completedWithDue).toBe(2);
    expect(r.followUp.onTime).toBe(1);
    expect(r.followUp.late).toBe(1);
    expect(r.followUp.onTimeRate).toBeCloseTo(0.5);
  });

  it('ignores completed tasks that never had a dueDate in the timeliness split', () => {
    const r = report([
      task({ agentId: 'a1', status: 'completed', dueDate: null }),
    ]);
    expect(r.followUp.completedWithDue).toBe(0);
    expect(r.followUp.onTimeRate).toBeNull();
  });

  it('breaks actionable work down by type', () => {
    const r = report([
      task({ agentId: 'a1', type: 'follow_up', status: 'pending', dueDate: new Date('2026-12-01T00:00:00.000Z') }),
      task({ agentId: 'a1', type: 'follow_up', status: 'pending' }),
      task({ agentId: 'a1', type: 'call', status: 'in_progress', dueDate: new Date('2026-12-09T00:00:00.000Z') }),
      task({ agentId: 'a1', type: 'email', status: 'completed' }),
    ]);
    const byType = Object.fromEntries(r.followUp.byType.map((t) => [t.type, t]));
    expect(byType.follow_up.actionable).toBe(2);
    expect(byType.follow_up.overdue).toBe(1);
    expect(byType.call.overdue).toBe(1);
    expect(byType.email.actionable).toBe(0);
    expect(byType.email.completed).toBe(1);
  });

  it('rate is null (not 0) when nothing can be late', () => {
    const r = report([task({ agentId: 'a1', status: 'pending', dueDate: null })]);
    expect(r.followUp.withDueDate).toBe(0);
    expect(r.followUp.overdueRate).toBeNull();
    expect(r.followUp.onTimeRate).toBeNull();
  });
});
