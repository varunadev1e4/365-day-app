// The first plan (25 December 2026 to 31 January 2027), in the same JSON shape you import.
import { addDays, parse, range } from './util.js'

const ex = (name, sets, reps, rest, instructions, care) => ({ name, sets, reps, rest, instructions, care })
const MARCH = ex('March in place', 1, '3 min', '-', 'Warm-up. March gently, swing your arms, roll your shoulders.', 'Stay at a pace where you can talk.')
const moves = (sets, more) => ({
  squat: ex('Chair squat', sets, more ? '10' : '8', '60-90 sec', 'Sit back to touch a chair, then stand up. Chest up.', 'Use your hands if needed. Knees follow toes.'),
  push: ex('Wall push-up', sets, more ? '10' : '8', '60 sec', 'Hands on the wall at shoulder height. Bend elbows, push back.', 'Keep your body in one line.'),
  row: ex('Dumbbell row', sets, more ? '12 each side' : '10 each side', '60 sec', 'One hand on a chair, lean forward, pull the 2 kg dumbbell to your hip.', 'Back flat, no twisting.'),
  bridge: ex('Glute bridge', sets, more ? '12' : '10', '60 sec', 'Lie down, knees bent. Lift hips, hold 2 seconds, lower.', 'Do not over-arch your back.'),
  bird: ex('Bird dog', sets, more ? '8 each side' : '6 each side', '45 sec', 'On hands and knees, stretch opposite arm and leg, switch.', 'Move slowly, hips level.'),
  press: ex('Shoulder press', sets, more ? '10' : '8', '60-90 sec', 'Seated, press both 2 kg dumbbells overhead.', 'Stop if the shoulder pinches.'),
  curl: ex('Biceps curl', sets, more ? '12' : '10', '60 sec', 'Elbows by your sides, curl up, lower slowly.', 'Do not swing.'),
  calf: ex('Standing calf raise', sets, more ? '15' : '10', '45 sec', 'Hold a wall, rise on your toes, lower.', 'Keep your balance.'),
  dead: ex('Dead bug', sets, more ? '8 each side' : '6 each side', '45 sec', 'On your back, lower opposite arm and leg, return, switch.', 'Lower back stays on the floor.'),
})
const levels = [['Foundation', 1, false], ['Build', 2, false], ['Grow', 2, true]]
export const WORKOUTS = levels.flatMap(([name, sets, more]) => {
  const m = moves(sets, more)
  return [{ name: `${name} A`, exercises: [MARCH, m.squat, m.push, m.row, m.bridge, m.bird] },
          { name: `${name} B`, exercises: [MARCH, m.squat, m.press, m.curl, m.calf, m.dead] }]
})

// name, first day, last day, walk minutes, level, objectives
const WEEKS = [
  ['Foundation Week', '2026-12-25', '2026-12-31', [20,20,0,20,20,20,20], 'Foundation', ['Start small and finish the week', 'Learn each exercise slowly', 'Write down why you want to change']],
  ['Week 2: Find a rhythm', '2027-01-01', '2027-01-07', [20,20,0,22,22,22,22], 'Foundation', ['Same wake-up time most days', 'Two strength workouts', 'Notice what gives you energy']],
  ['Week 3: Steady steps', '2027-01-08', '2027-01-14', [25,25,0,25,25,25,25], 'Build', ['Walk 25 minutes if comfortable', 'Two sets in strength work', 'Contact two friends']],
  ['Week 4: Clear mind', '2027-01-15', '2027-01-21', [28,28,0,28,28,28,28], 'Build', ['Spot one repeating worry and write a next step', 'Spend more time outdoors']],
  ['Week 5: Grow', '2027-01-22', '2027-01-28', [30,30,0,30,30,30,30], 'Grow', ['Walk up to 30 minutes', 'A few more repetitions, only with good form', 'Visit a new place']],
  ['Final three days', '2027-01-29', '2027-01-31', [30,30,0], 'Grow', ['Finish January gently', 'Review the month and plan February']],
]
// by weekday, Sunday first
const MIND = [
  [['Spend 30 minutes outdoors', 'outdoors'], ['Read 10 pages or 10 minutes', 'reading']],
  [['Journal: 3 things on my mind today', 'journal'], ['Read for 10 minutes', 'reading']],
  [['Journal: what gave me energy, what took it', 'journal'], ['Overthinking check: write the worry, what I control, one small step', null]],
  [['Journal: 3 things I am grateful for', 'journal'], ['Call or message a friend', 'social']],
  [['Weekly reflection: what worked, what was hard, what next', 'journal'], ['Mindful pause: 5 slow breaths and notice 5 things', null]],
  [['Journal: one thing I want from this week', 'journal'], ['Have one meaningful conversation', 'social']],
  [['Visit a new place, even a new street or park', 'outdoors'], ['Journal: what I saw and felt', 'journal']],
]

export function januaryPlan() {
  const t = (title, area, link = null, minutes = null, details = null) => ({ title, type: area, link, minutes, details })
  return {
    month: '2027-01', title: 'January 2027: Foundation',
    objectives: ['Build a gentle daily routine', 'Walk more, step by step', 'Do two beginner strength workouts a week', 'Look after mind and friendships'],
    milestones: ['Complete the foundation week', 'Walk 25 minutes comfortably', 'Walk 30 minutes comfortably', 'Finish 8 strength workouts', 'Write 4 weekly reflections'],
    workouts: WORKOUTS,
    weeks: WEEKS.map(([name, start, end, walks, level, objectives]) => ({
      name, start, end, objectives,
      days: range(start, end).map((date, i) => {
        const wd = parse(date).getDay(), rest = wd === 0, walk = walks[i]
        const tasks = [t('Freshen up', 'morning'), t('5-minute pranayama / gentle breathing', 'morning', 'pranayama', 5),
          t('5-minute mindfulness meditation', 'morning', 'meditation', 5),
          rest ? t('Recovery day: rest, light stretching, easy stroll only if you like', 'recovery', 'rest')
               : t(`${walk}-minute walk (morning or evening)`, 'morning', 'walk', walk, 'Comfortable pace. Shorten it if you feel unwell.'),
          t('Eat breakfast', 'morning')]
        const workout = wd === 6 ? `${level} A` : wd === 2 && end !== '2027-01-31' ? `${level} B` : null
        if (workout) tasks.push({ ...t(`Strength: ${workout}`, 'strength', 'strength', 25, 'Morning or evening. If you walked in the morning, do this in the evening, or the other way round.'), workout })
        const mind = date === '2026-12-25' ? [['Write 10 sentences about why I want to change', 'journal']] : MIND[wd]
        mind.forEach(([title, link]) => tasks.push(t(title, 'mind', link)))
        tasks.push(t('Evening reflection', 'mind', 'reflection'))
        return { date, recovery: rest, tasks }
      }),
    })),
  }
}
