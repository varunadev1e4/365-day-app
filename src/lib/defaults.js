const uid = () => crypto.randomUUID()

// name, muscle, equipment, sets, reps, how to do it, care
const LIB = [
  ['Chair squat','Legs, glutes','Chair',2,'8-10','Sit back to touch the chair, then stand up. Chest up.','Knees follow toes. Use your hands if needed.'],
  ['Glute bridge','Glutes, lower back','Mat',2,'10','Lie on your back, knees bent. Lift hips, hold 2 seconds, lower.','Do not over-arch your back.'],
  ['Wall push-up','Chest, arms','Wall',2,'8-12','Hands on the wall at shoulder height. Bend elbows, push back.','Keep your body in one straight line.'],
  ['Dumbbell row','Upper back','2 kg dumbbell',2,'10 each side','Lean forward with one hand on a chair. Pull the dumbbell to your hip.','Keep back flat. Do not twist.'],
  ['Shoulder press','Shoulders','Two 2 kg dumbbells',2,'8-10','Seated or standing, press both weights overhead.','Stop if the shoulder pinches.'],
  ['Biceps curl','Arms','Two 2 kg dumbbells',2,'10-12','Elbows by your sides, curl up and lower slowly.','Do not swing.'],
  ['Triceps extension','Arms','One 2 kg dumbbell',2,'10','Hold the weight overhead in both hands, bend and straighten elbows.','Keep elbows pointing forward.'],
  ['Standing calf raise','Calves','Wall for support',2,'12','Rise onto your toes, pause, lower.','Hold the wall for balance.'],
  ['Bird dog','Core, back','Mat',2,'6 each side','On hands and knees, stretch opposite arm and leg, then switch.','Move slowly. Hips stay level.'],
  ['Dead bug','Core','Mat',2,'6 each side','On your back, lower opposite arm and leg, return, switch.','Keep lower back touching the floor.'],
  ['Knee plank','Core','Mat',2,'15-20 sec','Rest on forearms and knees, body straight. Breathe.','Stop if your lower back hurts.'],
  ['March in place','Full body, warm-up','None',1,'2 min','March gently and swing your arms.','Go at an easy pace.'],
]
export const HABITS = [
  ['Pranayama','🌬️','pranayama_done',7],['Meditation','🧘','meditation_done',7],['Walking','🚶','walk_minutes',7],
  ['Strength training','💪','strength_done',3],['Journaling','📓','journal_done',7],['Reading','📚',null,7],
  ['Going outdoors','🌳','outdoor_minutes',7],['Social interaction','💬','social_done',3],['Consistent sleep routine','🌙',null,7],
]

export function seedPayload() {
  const exercises = LIB.map(([name, muscle, equipment, sets, reps, instructions, precautions]) =>
    ({ id: uid(), name, muscle, equipment, sets, reps, instructions, precautions, archived: false }))
  return {
    profiles: [{ id: uid(), baseline_date: '2027-01-01', weight: 92, waist_cm: null, sleep_hours: 9, energy: 1, mood: 2,
      walk_minutes: 20, fitness_level: 'Beginner', equipment: 'Two 2 kg dumbbells', waist_unit: 'cm' }],
    exercises,
    routines: [{ id: uid(), name: 'Beginner full body',
      exercise_ids: ['March in place','Chair squat','Wall push-up','Dumbbell row','Glute bridge','Bird dog']
        .map(n => exercises.find(e => e.name === n).id) }],
    habits: HABITS.map(([name, icon, source, per_week], position) =>
      ({ id: uid(), name, icon, source, per_week, position, status: 'active', start_date: '2027-01-01' })),
  }
}
