/** The health details that change answers the most. */
const HELPFUL = ['sex', 'allergies', 'medications', 'conditions', 'family_history', 'habits']
export const profileProgress = (profile) => ({ done: HELPFUL.filter((key) => profile?.[key]).length, total: HELPFUL.length })

/** The profile as a doctor reads it: allergies and medicines before the rest. */
const LABELS = { sex: 'Sex', height_cm: 'Height (cm)', weight_kg: 'Weight (kg)', blood_group: 'Blood group', allergies: 'Allergies', medications: 'Medicines', conditions: 'Conditions', family_history: 'Family history', habits: 'Habits' }
const PLAIN = { undisclosed: 'Prefers not to say', unknown: 'Not known', female: 'Female', male: 'Male', other: 'Other' }

export const profileLines = (profile) => Object.entries(LABELS).filter(([key]) => profile?.[key])
  .map(([key, label]) => [label, ['sex', 'blood_group'].includes(key) ? PLAIN[profile[key]] || profile[key] : profile[key]])
