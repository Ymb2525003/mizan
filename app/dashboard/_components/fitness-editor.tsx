'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import FitnessDashboard from './fitness-dashboard';
import Modal from './planner-dialog';
import { FieldMessage, fieldProps, useFieldError } from './use-field-error';
import {
  FITNESS_KEY,
  FitnessData,
  FitnessExercise,
  FitnessRoutine,
  FitnessSet,
  fitnessDate,
  mondayOf,
  readFitness,
} from '../_lib/fitness';

const newSet = (): FitnessSet => ({ id: crypto.randomUUID(), weight: 20, reps: 10, done: false });
const newExercise = (name: string): FitnessExercise => ({
  id: crypto.randomUUID(),
  name: name.trim(),
  sets: [newSet()],
});

export default function FitnessEditor() {
  const [data, setData] = useState<FitnessData>({ weeklyGoal: 3, routines: [], sessions: [] });
  const [snapshot, setSnapshot] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [routineName, setRoutineName] = useState('');
  const [exerciseName, setExerciseName] = useState('');
  const [draftExercises, setDraftExercises] = useState<FitnessExercise[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [active, setActive] = useState<FitnessRoutine | null>(null);
  const [deleting, setDeleting] = useState<{ type: 'routine' | 'session'; id: string } | null>(
    null
  );
  const { error: routineError, check: checkRoutine, clear: clearRoutine } = useFieldError();
  const deleteTriggers = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setData(readFitness());
        setSnapshot(localStorage.getItem(FITNESS_KEY));
        setReady(true);
      } catch {
        setError('Fitness data could not be read. No changes will be saved.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);
  function persist(next: FitnessData, message = 'Fitness saved.') {
    try {
      if (localStorage.getItem(FITNESS_KEY) !== snapshot) {
        setError(
          'Fitness changed in another tab. Reload before saving; your changes were not saved.'
        );
        return false;
      }
      const serialized = JSON.stringify(next);
      localStorage.setItem(FITNESS_KEY, serialized);
      setSnapshot(serialized);
      setData(next);
      setError('');
      setStatus(message);
      return true;
    } catch {
      setError('Fitness changes could not be saved. Please check browser storage.');
      return false;
    }
  }
  function resetRoutine() {
    setRoutineName('');
    setExerciseName('');
    setDraftExercises([]);
    setEditing(null);
  }
  function stageExercise() {
    const name = exerciseName.trim();
    if (!name) {
      setError('Enter an exercise name before adding it.');
      return;
    }
    setDraftExercises([...draftExercises, newExercise(name)]);
    setExerciseName('');
  }
  function updateExercise(
    exerciseIndex: number,
    setIndex: number,
    field: 'weight' | 'reps',
    value: number
  ) {
    if (!Number.isInteger(value) || value < 1) return;
    setDraftExercises(
      draftExercises.map((exercise, index) =>
        index === exerciseIndex
          ? {
              ...exercise,
              sets: exercise.sets.map((set, itemIndex) =>
                itemIndex === setIndex ? { ...set, [field]: value } : set
              ),
            }
          : exercise
      )
    );
  }
  function saveRoutine(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    (event.currentTarget.elements.namedItem('exerciseName') as HTMLInputElement).setCustomValidity(
      draftExercises.length ? '' : 'Add at least one exercise before saving this routine'
    );
    if (!checkRoutine(event.currentTarget)) return;
    const routine = {
      id: editing ?? crypto.randomUUID(),
      name: routineName.trim(),
      exercises: draftExercises,
    };
    const next = editing
      ? { ...data, routines: data.routines.map(item => (item.id === editing ? routine : item)) }
      : { ...data, routines: [...data.routines, routine] };
    if (persist(next, `Routine ${editing ? 'updated' : 'created'}.`)) resetRoutine();
  }
  function beginEdit(routine: FitnessRoutine) {
    setEditing(routine.id);
    setRoutineName(routine.name);
    setDraftExercises(structuredClone(routine.exercises));
    setExerciseName('');
  }
  function updateActive(
    exerciseIndex: number,
    setIndex: number,
    field: keyof Pick<FitnessSet, 'weight' | 'reps' | 'done'>,
    value: number | boolean
  ) {
    if (!active || (typeof value === 'number' && (!Number.isInteger(value) || value < 1))) return;
    setActive({
      ...active,
      exercises: active.exercises.map((exercise, index) =>
        index === exerciseIndex
          ? {
              ...exercise,
              sets: exercise.sets.map((set, itemIndex) =>
                itemIndex === setIndex ? { ...set, [field]: value } : set
              ),
            }
          : exercise
      ),
    });
  }
  function finishSession() {
    if (!active) return;
    if (!active.exercises.every(exercise => exercise.sets.length)) {
      setError('Each exercise needs at least one set before saving.');
      return;
    }
    if (!active.exercises.some(exercise => exercise.sets.some(set => set.done))) {
      setError('Complete at least one set before saving this workout.');
      return;
    }
    const count = weeklyCount + 1;
    if (
      persist(
        {
          ...data,
          sessions: [
            {
              id: crypto.randomUUID(),
              routineName: active.name,
              date: fitnessDate(),
              exercises: active.exercises,
            },
            ...data.sessions,
          ],
        },
        `Workout saved. ${count} workouts logged this week.`
      )
    )
      setActive(null);
  }
  function deleteItem(type: 'routine' | 'session', id: string) {
    const next =
      type === 'routine'
        ? { ...data, routines: data.routines.filter(item => item.id !== id) }
        : { ...data, sessions: data.sessions.filter(item => item.id !== id) };
    if (persist(next, `${type === 'routine' ? 'Routine' : 'Workout'} deleted.`)) {
      setDeleting(null);
      window.setTimeout(() => deleteTriggers.current[`${type}:${id}`]?.focus(), 0);
    }
  }
  const weeklyCount = data.sessions.filter(
    session => session.date >= mondayOf(new Date()) && session.date <= fitnessDate()
  ).length;
  const modifyDraft = (
    exerciseIndex: number,
    updater: (exercise: FitnessExercise) => FitnessExercise
  ) =>
    setDraftExercises(
      draftExercises.map((exercise, index) =>
        index === exerciseIndex ? updater(exercise) : exercise
      )
    );
  const modifyActive = (
    exerciseIndex: number,
    updater: (exercise: FitnessExercise) => FitnessExercise
  ) =>
    active &&
    setActive({
      ...active,
      exercises: active.exercises.map((exercise, index) =>
        index === exerciseIndex ? updater(exercise) : exercise
      ),
    });

  return (
    <section
      className="plan-page life-page fitness-page"
      id="fitness"
      aria-labelledby="fitness-heading"
    >
      {!ready && (
        <header className="plan-header">
          <div>
            <p>Fitness &amp; Energy</p>
            <h1 id="fitness-heading">Body, fuel &amp; momentum</h1>
          </div>
        </header>
      )}
      {error && (
        <p className="life-feedback" role="alert">
          {error}
        </p>
      )}
      {ready && (
        <>
          <FitnessDashboard data={data} persist={persist} />
          <section
            className="planner-section fitness-workouts"
            aria-labelledby="fitness-workouts-heading"
          >
            <h2 id="fitness-workouts-heading">Workouts</h2>
            {status && <p role="status">{status}</p>}
            <div className="fitness-summary">
              <p>
                <strong>
                  {weeklyCount}/{data.weeklyGoal}
                </strong>{' '}
                workouts this week
              </p>
            </div>
            <form
              noValidate
              onInput={clearRoutine}
              onSubmit={saveRoutine}
              className="fitness-routine-form"
            >
              <h3>{editing ? 'Edit routine' : 'New routine'}</h3>
              <label htmlFor="fitness-routine-name">Routine name</label>
              <input
                id="fitness-routine-name"
                name="routineName"
                required
                maxLength={200}
                pattern={String.raw`.*\S.*`}
                data-error="Enter a routine name"
                value={routineName}
                onChange={event => setRoutineName(event.target.value)}
                placeholder="e.g. Full body"
                {...fieldProps(routineError, 'routineName')}
              />
              <FieldMessage error={routineError} name="routineName" />
              <label htmlFor="fitness-exercise-name">Exercise</label>
              <div className="inline-fields">
                <input
                  id="fitness-exercise-name"
                  name="exerciseName"
                  maxLength={200}
                  value={exerciseName}
                  onChange={event => setExerciseName(event.target.value)}
                  placeholder="e.g. Goblet squat"
                  {...fieldProps(routineError, 'exerciseName')}
                />
                <button type="button" className="plan-button" onClick={stageExercise}>
                  Add exercise
                </button>
              </div>
              <FieldMessage error={routineError} name="exerciseName" />
              {draftExercises.length > 0 && (
                <ul className="fitness-draft-list">
                  {draftExercises.map((exercise, exerciseIndex) => (
                    <li key={exercise.id}>
                      <strong>{exercise.name}</strong>
                      {exercise.sets.map((set, setIndex) => (
                        <span className="fitness-set-fields" key={set.id}>
                          <label>
                            Weight
                            <input
                              aria-label={`${exercise.name} set ${setIndex + 1} weight`}
                              type="number"
                              min="1"
                              value={set.weight}
                              onChange={event =>
                                updateExercise(
                                  exerciseIndex,
                                  setIndex,
                                  'weight',
                                  Number(event.target.value)
                                )
                              }
                            />
                          </label>
                          <label>
                            Reps
                            <input
                              aria-label={`${exercise.name} set ${setIndex + 1} reps`}
                              type="number"
                              min="1"
                              value={set.reps}
                              onChange={event =>
                                updateExercise(
                                  exerciseIndex,
                                  setIndex,
                                  'reps',
                                  Number(event.target.value)
                                )
                              }
                            />
                          </label>
                          {exercise.sets.length > 1 && (
                            <button
                              type="button"
                              className="plan-button compact"
                              onClick={() =>
                                modifyDraft(exerciseIndex, item => ({
                                  ...item,
                                  sets: item.sets.filter((_, index) => index !== setIndex),
                                }))
                              }
                            >
                              Remove set {setIndex + 1}
                            </button>
                          )}
                        </span>
                      ))}
                      <button
                        type="button"
                        className="plan-button compact"
                        onClick={() =>
                          modifyDraft(exerciseIndex, item => ({
                            ...item,
                            sets: [...item.sets, newSet()],
                          }))
                        }
                      >
                        Add set to {exercise.name}
                      </button>
                      <button
                        type="button"
                        className="plan-button compact danger"
                        onClick={() =>
                          setDraftExercises(
                            draftExercises.filter((_, index) => index !== exerciseIndex)
                          )
                        }
                      >
                        Remove {exercise.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <button type="submit" className="plan-button primary">
                {editing ? 'Save routine' : 'Create routine'}
              </button>
              {editing && (
                <button type="button" className="plan-button" onClick={resetRoutine}>
                  Cancel editing
                </button>
              )}
            </form>
            <div className="fitness-routines">
              <h3>Routines</h3>
              {data.routines.length === 0 ? (
                <p>No routines yet. Add a routine with at least one exercise.</p>
              ) : (
                <ul>
                  {data.routines.map(routine => (
                    <li key={routine.id}>
                      <strong>{routine.name}</strong>
                      <span>{routine.exercises.length} exercises</span>
                      <button
                        type="button"
                        className="plan-button compact primary"
                        onClick={() => setActive(structuredClone(routine))}
                      >
                        Start {routine.name}
                      </button>
                      <button
                        type="button"
                        className="plan-button compact"
                        onClick={() => beginEdit(routine)}
                      >
                        Edit {routine.name}
                      </button>
                      <button
                        ref={element => {
                          deleteTriggers.current[`routine:${routine.id}`] = element;
                        }}
                        type="button"
                        className="plan-button compact danger"
                        onClick={() => setDeleting({ type: 'routine', id: routine.id })}
                      >
                        Delete {routine.name}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {active && (
              <section className="active-workout" aria-labelledby="active-workout-heading">
                <h3 id="active-workout-heading">Workout: {active.name}</h3>
                <p>
                  Adjust the actual weight and reps, check off completed sets, then save the
                  workout.
                </p>
                {active.exercises.map((exercise, exerciseIndex) => (
                  <div className="active-exercise" key={exercise.id}>
                    <h4>{exercise.name}</h4>
                    <ul>
                      {exercise.sets.map((set, setIndex) => (
                        <li key={set.id}>
                          <label>
                            <input
                              type="checkbox"
                              checked={set.done}
                              onChange={() =>
                                updateActive(exerciseIndex, setIndex, 'done', !set.done)
                              }
                            />{' '}
                            Complete set {setIndex + 1}
                          </label>
                          <label>
                            Weight
                            <input
                              aria-label={`${exercise.name} completed set ${setIndex + 1} weight`}
                              type="number"
                              min="1"
                              value={set.weight}
                              onChange={event =>
                                updateActive(
                                  exerciseIndex,
                                  setIndex,
                                  'weight',
                                  Number(event.target.value)
                                )
                              }
                            />
                          </label>
                          <label>
                            Reps
                            <input
                              aria-label={`${exercise.name} completed set ${setIndex + 1} reps`}
                              type="number"
                              min="1"
                              value={set.reps}
                              onChange={event =>
                                updateActive(
                                  exerciseIndex,
                                  setIndex,
                                  'reps',
                                  Number(event.target.value)
                                )
                              }
                            />
                          </label>
                          {exercise.sets.length > 1 && (
                            <button
                              type="button"
                              className="plan-button compact"
                              onClick={() =>
                                modifyActive(exerciseIndex, item => ({
                                  ...item,
                                  sets: item.sets.filter((_, index) => index !== setIndex),
                                }))
                              }
                            >
                              Remove set {setIndex + 1}
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="plan-button compact"
                      onClick={() =>
                        modifyActive(exerciseIndex, item => ({
                          ...item,
                          sets: [...item.sets, newSet()],
                        }))
                      }
                    >
                      Add set to {exercise.name}
                    </button>
                  </div>
                ))}
                <button type="button" className="plan-button primary" onClick={finishSession}>
                  Finish and save workout
                </button>
                <button type="button" className="plan-button" onClick={() => setActive(null)}>
                  Discard workout
                </button>
              </section>
            )}
            <div className="fitness-sessions">
              <h3>Workout history</h3>
              {data.sessions.length === 0 ? (
                <p>No workouts logged yet.</p>
              ) : (
                <ul>
                  {data.sessions.map(session => {
                    const complete = session.exercises
                      .flatMap(exercise => exercise.sets)
                      .filter(set => set.done).length;
                    return (
                      <li key={session.id}>
                        <strong>{session.routineName}</strong>
                        <span>
                          {session.date} · {complete} completed sets
                        </span>
                        <button
                          ref={element => {
                            deleteTriggers.current[`session:${session.id}`] = element;
                          }}
                          type="button"
                          className="plan-button compact danger"
                          onClick={() => setDeleting({ type: 'session', id: session.id })}
                        >
                          Delete {session.routineName} workout
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
          {deleting && (
            <Modal
              title={deleting.type === 'routine' ? 'Delete routine?' : 'Delete workout?'}
              close={() => setDeleting(null)}
            >
              <p className="plan-dialog-message">
                {deleting.type === 'routine'
                  ? `Delete ${data.routines.find(item => item.id === deleting.id)?.name ?? 'this routine'}? Saved workouts will remain.`
                  : 'Delete this logged workout? This cannot be undone.'}
              </p>
              <footer>
                <button
                  className="plan-button"
                  type="button"
                  data-initial-focus
                  onClick={() => setDeleting(null)}
                >
                  Cancel deletion
                </button>
                <button
                  className="plan-button danger"
                  type="button"
                  onClick={() => deleteItem(deleting.type, deleting.id)}
                >
                  Confirm delete
                </button>
              </footer>
            </Modal>
          )}
        </>
      )}
    </section>
  );
}
