/** Buckets are implementation ownership only; students see the 27 subjects. */
export const premiereCast = {
  exact: ['math', 'informatics', 'physics', 'engineering', 'astronomy'],
  natural: ['chemistry', 'biology', 'medicine', 'geography', 'ecology'],
  econ: ['economics', 'society', 'law', 'history', 'psychology', 'pedagogy'],
  human: ['russian', 'languages', 'literature'],
  arts: ['art', 'design', 'media', 'music', 'theatre', 'sport', 'volunteering', 'projects'],
} as const
export type PremiereChunk = keyof typeof premiereCast
const chunks = new Map<string, PremiereChunk>(Object.entries(premiereCast).flatMap(
  ([group, ids]) => ids.map(id => [id, group as PremiereChunk] as const),
))
export const premiereChunk = (subject: string) => chunks.get(subject)
