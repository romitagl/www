import { exercises } from './catalog.mjs';
import { lessonPlans } from './lesson-plans.mjs';

/** Teaching content is independent of workout doses and playback state. */
const holdIds = new Set(['side-plank', 'suitcase-hold', 'forearm-plank', 'squat-hold', 'single-leg-balance', 'single-leg-squat-hold']);
const plans = { ...lessonPlans };
const squatHold = exercises.find(exercise => exercise.id === 'single-leg-squat-hold');
plans[squatHold.id] = squatHold.steps.map((stage, index) => ({
  ...stage,
  side: index === 0 ? 'Setup' : index < 4 ? 'Left leg' : index === 4 ? 'Reset' : 'Right leg',
  // Prescription belongs to the active station, not to the narration asset.
  text: stage.text.replaceAll('the prescribed 30 seconds', 'the time prescribed in your current workout'),
}));
const catalogLessons = Object.fromEntries(exercises.filter(exercise => plans[exercise.id]).map(exercise => {
  const stages = plans[exercise.id];
  const poseCount = new Set(stages.map(stage => stage.frame)).size;
  return [exercise.id, {
    title: `Learn: ${exercise.name}`,
    source: exercise.image,
    columns: exercise.columns || 2,
    rows: exercise.rows || 1,
    kind: holdIds.has(exercise.id) ? 'hold' : exercise.seconds ? 'timed movement' : 'repetitions',
    visualNote: `${stages.length} lesson stages use ${poseCount} key-position illustrations. Pictures repeat for explanations; transitions and alternatives labelled “described” are not pictured.`,
    completion: holdIds.has(exercise.id)
      ? 'Practise the hold using the time and side instructions in your current workout. Lesson playback is not a hold timer.'
      : 'Practise at your own pace using the target and counting instructions in your current workout.',
    stages: stages.map(stage => ({ ...stage, visualLabel: exercise.frames[stage.frame] })),
  }];
}));
export const lessons = {
  ...catalogLessons,
  'reverse-lunge': {
    title: 'Learn the reverse lunge',
    source: 'assets/images/fitness/reverse-lunge-lesson-v1.png',
    columns: 4,
    rows: 2,
    kind: 'repetitions · both sides demonstrated',
    visualNote: 'Eight illustrated positions. Orange marks the left ankle, blue the right. No bands needed.',
    completion: 'One return to standing counts as one repetition on that side. Follow your current workout target.',
    stages: [
      { title: 'Set your stance', side: 'Setup', text: 'Stand tall with your feet hip width apart. Orange marks your left ankle, and blue marks your right.' },
      { title: 'Step the right foot back', side: 'Left foot stays in front', text: 'Keep your orange-marked left foot planted. Step your blue-marked right foot backward, landing on the toes with the heel lifted.' },
      { title: 'Lower with control', side: 'Left foot stays in front', text: 'Bend both knees through a comfortable range. Keep your front heel down, your knee following your toes, and your back knee above the floor.' },
      { title: 'Rise through the front leg', side: 'Left foot stays in front', text: 'Push through your planted front foot to rise. Straighten your front leg with control before bringing the back foot forward.' },
      { title: 'Return to standing', side: 'First side complete', text: 'Bring your right foot beside your left and stand tall. That completes one repetition with the left leg in front.' },
      { title: 'Step the left foot back', side: 'Right foot stays in front', text: 'Now keep your blue-marked right foot planted. Step your orange-marked left foot backward onto the toes.' },
      { title: 'Lower on the other side', side: 'Right foot stays in front', text: 'Lower with control on the other side. Keep the right heel grounded and the front knee following the toes.' },
      { title: 'Return and count the repetition', side: 'Both sides demonstrated', text: 'Push through your right front foot and bring the left foot forward. Stand tall. Repeat for eight repetitions on each side.' },
    ],
  },
};
