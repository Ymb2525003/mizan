import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ordered, parseQuick, streak } from '../../app/dashboard/_lib/quick-add';

const day = '2026-12-15';

test('quick add reads time, duration, area, tomorrow and focus, and keeps the rest as title', () => {
  const task = parseQuick('Gym @6pm 1h #gym tomorrow !', day);
  assert.equal(task.title, 'Gym');
  assert.equal(task.time, '18:00');
  assert.equal(task.duration, 60);
  assert.equal(task.tag, 'Health');
  assert.equal(task.date, '2026-12-16');
  assert.equal(task.focus, true);
});

test('quick add times: 12am is midnight, 12pm is noon, a bare 1–5 means afternoon', () => {
  assert.equal(parseQuick('A @12am', day).time, '00:00');
  assert.equal(parseQuick('A @12pm', day).time, '12:00');
  assert.equal(parseQuick('A @3', day).time, '15:00');
  assert.equal(parseQuick('A @9:30', day).time, '09:30');
});

test('quick add leaves text it cannot read in the title', () => {
  const task = parseQuick('Pay @25 #unknown', day);
  assert.equal(task.title, 'Pay @25 #unknown');
  assert.equal(task.time, '');
  assert.equal(task.tag, 'Uncategorized');
  assert.equal(parseQuick('A @7:75', day).time, '');
});

test('quick add duration defaults to 30 minutes and stays between 5 and 600', () => {
  assert.equal(parseQuick('Read', day).duration, 30);
  assert.equal(parseQuick('Read 1.5h', day).duration, 90);
  assert.equal(parseQuick('Read 2m', day).duration, 5);
  assert.equal(parseQuick('Read 20h', day).duration, 600);
});

test('a streak counts ticked days in a row, from today or from yesterday', () => {
  const habit = (days: string[]) => ({
    id: 'h',
    name: 'Walk',
    tag: 'Health',
    days: Object.fromEntries(days.map(d => [d, true as const])),
  });
  assert.equal(streak(habit(['2026-12-13', '2026-12-14', '2026-12-15']), day), 3);
  assert.equal(streak(habit(['2026-12-13', '2026-12-14']), day), 2);
  assert.equal(streak(habit(['2026-12-12', '2026-12-14']), day), 1);
  assert.equal(streak(habit([]), day), 0);
});

test('ordered puts untimed items after timed ones on the same day', () => {
  const items = [
    { date: day, time: '', title: 'b' },
    { date: day, time: '09:00', title: 'z' },
    { date: '2026-12-14', time: '', title: 'a' },
  ];
  assert.deepEqual(
    ordered(items).map(item => item.title),
    ['a', 'z', 'b']
  );
});
