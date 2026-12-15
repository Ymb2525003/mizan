import type { Dispatch, SetStateAction } from 'react';
import { Check, Diamond, Repeat as RepeatIcon } from 'lucide-react';
import { CategoryChip, Trash } from './plan-parts';
import { repeatLabels, type Event, type ShownTask, type Task } from '../_lib/plan';
import type { Editor } from './plan-types';

export type RowActions = {
  seriesOf: (item: ShownTask) => Task | undefined;
  taskEditor: (item: ShownTask, showDetails: boolean) => void;
  toggleDone: (item: ShownTask) => void;
  setEditor: Dispatch<SetStateAction<Editor | null>>;
  shortDate: (day: string) => string;
};

/** One task or event row, used by every Plan view and the Work panel. */
export default function PlanRow({
  item,
  task,
  detailed,
  actions: { seriesOf, taskEditor, toggleDone, setEditor, shortDate },
}: {
  item: ShownTask | Event;
  task: boolean;
  detailed: boolean;
  actions: RowActions;
}) {
  const taskItem = task ? (item as ShownTask) : null;
  const rule = taskItem?.series ? seriesOf(taskItem)?.repeat : undefined;
  const edit = () =>
    taskItem ? taskEditor(taskItem, detailed) : setEditor({ kind: 'event', date: item.date, item });
  const parsedTime = new Date('2000-01-01T' + item.time + 'Z');
  const time =
    detailed && !Number.isNaN(parsedTime.getTime())
      ? new Intl.DateTimeFormat('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          timeZone: 'UTC',
        }).format(parsedTime)
      : item.time;
  const meta =
    detailed &&
    taskItem &&
    [shortDate(item.date), time, (taskItem.duration ?? 30) + 'm', taskItem.focus && 'Deep focus']
      .filter(Boolean)
      .join(' · ');
  return (
    <div className={'plan-row' + (task ? '' : ' event')}>
      {taskItem ? (
        <button
          className={'plan-check' + (taskItem.done ? ' checked' : '')}
          aria-pressed={taskItem.done}
          aria-label={`Mark ${item.title} ${taskItem.done ? 'incomplete' : 'complete'}`}
          onClick={() => toggleDone(taskItem)}
        >
          {taskItem.done ? <Check size={12} aria-hidden="true" /> : null}
        </button>
      ) : (
        <span className="event-dot" aria-hidden="true">
          <Diamond size={12} aria-hidden="true" />
        </span>
      )}
      <button className={'plan-row-main' + (taskItem?.done ? ' done' : '')} onClick={edit}>
        <span>
          {!detailed && time && <b>{time} </b>}
          {item.title}
          {rule && (
            <span className="repeat-mark" title={'Repeats ' + repeatLabels[rule.every]}>
              <RepeatIcon size={12} aria-hidden="true" />
              <span className="plan-visually-hidden">, repeats {repeatLabels[rule.every]}</span>
            </span>
          )}
        </span>
        {meta && <small className="task-meta">{meta}</small>}
        {item.description && <small>{item.description}</small>}
      </button>
      {detailed && taskItem && <CategoryChip category={taskItem.tag} />}
      {detailed && (
        <button
          className="plan-button compact row-edit"
          aria-label={`Edit ${item.title}`}
          onClick={edit}
        >
          Edit
        </button>
      )}
      <button
        className="plan-icon-button"
        aria-label={`Delete ${item.title}`}
        onClick={() =>
          taskItem?.series
            ? setEditor({
                kind: 'repeat-scope',
                action: 'delete',
                item: taskItem,
                showDetails: detailed,
              })
            : setEditor({
                kind: 'delete',
                collection: task ? 'tasks' : 'events',
                id: item.id,
                name: item.title,
              })
        }
      >
        <Trash />
      </button>
    </div>
  );
}
