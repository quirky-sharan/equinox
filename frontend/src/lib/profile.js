/** The health details that change answers the most. */
const HELPFUL = ['sex', 'allergies', 'medications', 'conditions', 'family_history', 'habits']
export const profileProgress = (profile) => ({ done: HELPFUL.filter((key) => profile?.[key]).length, total: HELPFUL.length })
