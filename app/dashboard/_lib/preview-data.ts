export type PlannerTask = { area: string; time: string; title: string };
export type PlannerPreview = { habits: readonly string[]; tasks: readonly PlannerTask[]; weekLabel: string };

export const previewPlanner: PlannerPreview = {
  weekLabel: 'This week',
  tasks: [
    { time: '09:00', title: 'Focus block: outline the next project step', area: 'Work' },
    { time: '13:30', title: 'Walk and reset', area: 'Health' },
    { time: '19:30', title: 'Call family', area: 'Personal' },
  ],
  habits: ['Morning prayer', 'Move for 30 minutes', 'Read before bed'],
};
