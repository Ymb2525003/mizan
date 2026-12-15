import type { FormEvent } from 'react';
import Modal from './planner-dialog';
import { CategorySelect } from './plan-parts';
import { FieldMessage, fieldProps, type FieldError } from './use-field-error';
import { formatDay, repeatLabels, type ShownTask, type Task } from '../_lib/plan';
import { habitCategories, repeatOptions, type Editor, type RepeatChoice } from './plan-types';

/** The Plan dialogs: add or edit a task or event, edit a habit, confirm a delete, choose one day or all. */
export default function PlanEditor({
  editor,
  editorError,
  clearEditor,
  closeEditor,
  repeatChoice,
  setRepeatChoice,
  seriesOf,
  chooseScope,
  confirmDelete,
  saveEditor,
  saveHabitEdit,
}: {
  editor: Editor | null;
  editorError: FieldError;
  clearEditor: () => void;
  closeEditor: () => void;
  repeatChoice: RepeatChoice;
  setRepeatChoice: (choice: RepeatChoice) => void;
  seriesOf: (item: ShownTask) => Task | undefined;
  chooseScope: (choice: 'one' | 'all') => void;
  confirmDelete: () => void;
  saveEditor: (event: FormEvent<HTMLFormElement>) => void;
  saveHabitEdit: (event: FormEvent<HTMLFormElement>) => void;
}) {
  if (!editor) return null;
  if (editor.kind === 'repeat-scope') {
    const { action, item } = editor;
    const series = seriesOf(item);
    if (!series?.repeat) return null;
    const when = formatDay(item.date);
    return (
      <Modal
        title={action === 'edit' ? 'Edit repeating task' : 'Delete repeating task?'}
        close={closeEditor}
      >
        <p className="plan-dialog-message">
          “{item.title}” repeats {repeatLabels[series.repeat.every]}.{' '}
          {action === 'edit' ? 'Change' : 'Delete'} only {when}, or every day it repeats?
        </p>
        <footer>
          <button className="plan-button" onClick={closeEditor}>
            Cancel
          </button>
          <button
            className={'plan-button' + (action === 'edit' ? '' : ' danger')}
            onClick={() => chooseScope('one')}
          >
            Only {when}
          </button>
          <button
            className={'plan-button ' + (action === 'edit' ? 'primary' : 'danger')}
            onClick={() => chooseScope('all')}
          >
            {action === 'edit' ? 'All of them' : 'Delete all of them'}
          </button>
        </footer>
      </Modal>
    );
  }
  if (editor.kind === 'delete') {
    const { collection, name } = editor;
    const label =
      collection === 'avoidance' || collection === 'habits' ? 'habit' : collection.slice(0, -1);
    return (
      <Modal title={`Delete ${label}?`} close={closeEditor}>
        <p className="plan-dialog-message">“{name}” will be removed.</p>
        <footer>
          <button className="plan-button" onClick={closeEditor}>
            Cancel
          </button>
          <button className="plan-button danger" onClick={confirmDelete}>
            Delete {label}
          </button>
        </footer>
      </Modal>
    );
  }
  if (!('date' in editor)) {
    const { kind, item } = editor;
    return (
      <Modal
        title={kind === 'avoidance' ? 'Edit habit to avoid' : 'Edit habit'}
        close={closeEditor}
      >
        <form noValidate onInput={clearEditor} onSubmit={saveHabitEdit}>
          <div className="plan-form">
            <label>
              Habit
              <input
                name="name"
                maxLength={200}
                defaultValue={item.name}
                required
                pattern={String.raw`.*\S.*`}
                data-error="Enter a habit name"
                data-initial-focus
                {...fieldProps(editorError, 'name')}
              />
              <FieldMessage error={editorError} name="name" />
            </label>
            <label>
              Category
              <CategorySelect value={item.tag} options={habitCategories} />
            </label>
            <label>
              Habit type
              <select name="kind" defaultValue={kind}>
                <option value="habits">Positive habit</option>
                <option value="avoidance">Habit to avoid</option>
              </select>
            </label>
          </div>
          <footer>
            <button type="button" className="plan-button" onClick={closeEditor}>
              Cancel
            </button>
            <button className="plan-button primary">Save</button>
          </footer>
        </form>
      </Modal>
    );
  }

  const { kind, item } = editor;

  const scope = editor.kind === 'task' ? editor.scope : undefined;
  const repeating = editor.kind === 'task' && scope !== 'one' && repeatChoice !== 'never';
  return (
    <Modal
      title={
        scope === 'one'
          ? `Edit task on ${formatDay(editor.date, { day: 'numeric', month: 'short' })}`
          : scope === 'all'
            ? 'Edit repeating task'
            : (item ? 'Edit ' : 'Add ') + kind
      }
      close={closeEditor}
    >
      <form noValidate onSubmit={saveEditor} onInput={clearEditor}>
        <div className="plan-form">
          <label>
            Title *
            <input
              name="title"
              maxLength={200}
              aria-label={kind === 'task' ? 'Task title' : 'Event title'}
              defaultValue={item?.title}
              required
              pattern={String.raw`.*\S.*`}
              data-error={'Enter ' + (kind === 'task' ? 'a task' : 'an event') + ' title'}
              data-initial-focus
              {...fieldProps(editorError, 'title')}
            />
            <FieldMessage error={editorError} name="title" />
          </label>
          <div className="plan-form-pair">
            <label>
              {repeating ? 'Starts on' : 'Date'}
              <input
                name="date"
                aria-label={kind === 'task' ? 'Task date' : 'Event date'}
                type="date"
                defaultValue={editor.date}
                required
                data-error={'Choose the ' + kind + ' date'}
                {...fieldProps(editorError, 'date')}
              />
              <FieldMessage error={editorError} name="date" />
            </label>
            <label>
              Time (optional)
              <input
                name="time"
                aria-label={kind === 'task' ? 'Task time' : 'Event time'}
                type="time"
                defaultValue={item?.time}
              />
            </label>
          </div>
          {editor.kind === 'task' && (
            <label>
              Category
              <CategorySelect value={editor.item?.tag ?? 'Uncategorized'} label="Task category" />
            </label>
          )}
          {editor.kind === 'task' && scope !== 'one' && (
            <div className="plan-form-pair">
              <label>
                Repeat
                <select
                  name="repeat"
                  aria-label="Repeat"
                  value={repeatChoice}
                  onChange={event => setRepeatChoice(event.target.value as RepeatChoice)}
                >
                  {repeatOptions.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              {repeating && (
                <label>
                  Until (optional)
                  <input
                    name="until"
                    aria-label="Repeat until"
                    type="date"
                    defaultValue={editor.item?.repeat?.until}
                    {...fieldProps(editorError, 'until')}
                  />
                  <FieldMessage error={editorError} name="until" />
                </label>
              )}
            </div>
          )}
          <label>
            Description (optional)
            <textarea
              name="description"
              aria-label={kind === 'task' ? 'Task description' : 'Event description'}
              defaultValue={item?.description}
              rows={3}
            />
          </label>
          {editor.kind === 'task' && editor.showDetails && (
            <div className="plan-form-pair task-options">
              <label>
                Duration (minutes)
                <input
                  name="duration"
                  aria-label="Duration (minutes)"
                  type="number"
                  min={5}
                  max={600}
                  defaultValue={editor.item?.duration ?? 30}
                  required
                  data-error="Enter a duration from 5 to 600 minutes"
                  {...fieldProps(editorError, 'duration')}
                />
                <FieldMessage error={editorError} name="duration" />
              </label>
              <label>
                <input name="focus" type="checkbox" defaultChecked={editor.item?.focus} /> Deep
                focus
              </label>
            </div>
          )}
        </div>
        <footer>
          <button className="plan-button" type="button" onClick={closeEditor}>
            Cancel
          </button>
          <button className="plan-button primary" type="submit">
            Save
          </button>
        </footer>
      </form>
    </Modal>
  );
}
