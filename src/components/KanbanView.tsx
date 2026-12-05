import { useMemo } from 'react';
import {
  DndContext,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { KANBAN_STAGES, type LifecycleStatus } from '../types/cadence';
import type { EvaluatedApplication } from '../lib/analytics/queries';
import { priorityBadgeClasses } from '../lib/ui-helpers';

interface KanbanViewProps {
  applications: EvaluatedApplication[];
  onMoveStage: (appId: string, nextStatus: LifecycleStatus) => void;
  onInspectApp: (appId: string) => void;
}

function KanbanCard({
  app,
  onInspect,
  onMoveStage,
}: {
  app: EvaluatedApplication;
  onInspect: (id: string) => void;
  onMoveStage: (id: string, nextStatus: LifecycleStatus) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: app.id,
    data: { currentStage: app.lifecycleStatus },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  const currentIdx = KANBAN_STAGES.indexOf(app.lifecycleStatus);
  const nextStage =
    currentIdx >= 0 && currentIdx < KANBAN_STAGES.length - 1
      ? KANBAN_STAGES[currentIdx + 1]
      : null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-xl bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border p-4 space-y-2.5 transition-all ${
        isDragging
          ? 'opacity-80 shadow-lg z-30 border-ed-forest'
          : 'hover:border-ed-forest dark:hover:border-ed-dark-forest'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onInspect(app.id)}
          className="text-left flex-1 min-w-0 cursor-pointer"
        >
          <div className="font-serif font-bold text-[15px] text-ed-ink dark:text-ed-dark-ink truncate">
            {app.companyName}
          </div>
          <div className="text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted line-clamp-2 mt-0.5">
            {app.positionTitle}
          </div>
        </button>
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Drag ${app.companyName}`}
          className="p-1 rounded-full text-ed-ink-muted hover:bg-ed-linen dark:hover:bg-ed-dark-linen cursor-grab active:cursor-grabbing"
          title="Drag to another stage"
        >
          <span className="material-symbols-outlined text-[16px]">drag_indicator</span>
        </button>
      </div>

      <div className="flex items-center gap-1.5 text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted">
        <span className="font-medium text-ed-ink/85 dark:text-ed-dark-ink/85 truncate">
          {app.primarySkillCluster}
        </span>
        <span aria-hidden="true">&middot;</span>
        <span className="font-mono shrink-0">{app.termPeriod}</span>
      </div>

      {app.clocks.operationalAlert !== 'ON TRACK' && (
        <div
          className={`px-2.5 py-0.5 rounded-full font-mono text-[10px] font-semibold inline-block ${priorityBadgeClasses(
            app.clocks.priorityLevel
          )}`}
        >
          {app.clocks.operationalAlert
            .replace(/^CRITICAL:\s*/, '')
            .replace(/^ACTION:\s*/, '')
            .replace(/^WARN:\s*/, '')}
        </div>
      )}

      <div className="pt-2.5 border-t border-ed-border/70 dark:border-ed-dark-border flex flex-col gap-2">
        <span className="font-mono text-[11px] text-ed-ink-muted dark:text-ed-dark-ink-muted tabular-nums leading-snug">
          {app.clocks.clockSummary}
        </span>
        {nextStage && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onMoveStage(app.id, nextStage)}
              className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-ed-forest dark:text-ed-dark-on-mint hover:underline cursor-pointer"
              title={`Advance to ${nextStage}`}
            >
              <span>Advance</span>
              <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function KanbanColumn({
  stage,
  items,
  onInspectApp,
  onMoveStage,
}: {
  stage: LifecycleStatus;
  items: EvaluatedApplication[];
  onInspectApp: (id: string) => void;
  onMoveStage: (id: string, nextStatus: LifecycleStatus) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });

  return (
    <div
      ref={setNodeRef}
      className={`w-[238px] shrink-0 rounded-xl border p-3 flex flex-col gap-2.5 transition-colors ${
        isOver
          ? 'bg-ed-linen-deep dark:bg-ed-dark-linen-deep border-ed-forest dark:border-ed-dark-forest'
          : 'bg-ed-linen/80 dark:bg-ed-dark-linen border-ed-border dark:border-ed-dark-border'
      }`}
    >
      <div className="flex items-center justify-between px-1">
        <h3 className="font-serif text-[15px] font-bold text-ed-ink dark:text-ed-dark-ink">
          {stage}
        </h3>
        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-full bg-ed-surface dark:bg-ed-dark-surface border border-ed-border dark:border-ed-dark-border text-ed-forest dark:text-ed-dark-on-mint tabular-nums">
          {items.length}
        </span>
      </div>

      <div className="space-y-3 min-h-[280px]">
        {items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ed-border dark:border-ed-dark-border p-5 text-center text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
            Drop record here
          </div>
        ) : (
          items.map((app) => (
            <KanbanCard
              key={app.id}
              app={app}
              onInspect={onInspectApp}
              onMoveStage={onMoveStage}
            />
          ))
        )}
      </div>
    </div>
  );
}

export function KanbanView({
  applications,
  onMoveStage,
  onInspectApp,
}: KanbanViewProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const grouped = useMemo(() => {
    const map = new Map<LifecycleStatus, EvaluatedApplication[]>();
    for (const stage of KANBAN_STAGES) {
      map.set(stage, []);
    }
    for (const app of applications) {
      const list = map.get(app.lifecycleStatus);
      if (list) list.push(app);
    }
    return map;
  }, [applications]);

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over) return;
    const appId = String(active.id);
    const targetStage = String(over.id) as LifecycleStatus;
    const currentStage = active.data.current?.currentStage as LifecycleStatus | undefined;
    if (KANBAN_STAGES.includes(targetStage) && targetStage !== currentStage) {
      onMoveStage(appId, targetStage);
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-ed-enter">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-wider text-ed-terracotta font-semibold">
            6 Active Lifecycle Stages
          </span>
          <h1 className="font-serif text-[30px] leading-tight font-bold text-ed-ink dark:text-ed-dark-ink mt-1">
            Stage Kanban Board
          </h1>
          <p className="text-[14px] text-ed-ink-muted dark:text-ed-dark-ink-muted mt-1">
            Drag cards across columns or click Advance to log stage transitions and unlock AI interview briefs.
          </p>
        </div>
        <span className="font-mono text-xs text-ed-ink-muted dark:text-ed-dark-ink-muted">
          Concluded roles archived in Applications
        </span>
      </div>

      <DndContext sensors={sensors} onDragEnd={handleDragEnd}>
        <div className="ed-scroll flex gap-3.5 overflow-x-auto pb-4 items-start">
          {KANBAN_STAGES.map((stage) => (
            <KanbanColumn
              key={stage}
              stage={stage}
              items={grouped.get(stage) ?? []}
              onInspectApp={onInspectApp}
              onMoveStage={onMoveStage}
            />
          ))}
        </div>
      </DndContext>
    </div>
  );
}
