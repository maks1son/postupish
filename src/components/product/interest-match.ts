const relatedSubjects = [
  ['Информатика', 'Программирование', 'Анализ данных', 'Искусственный интеллект'],
  ['Техническое творчество', 'Робототехника', 'Инженерные системы'],
  ['Биология', 'Экология', 'Медицина'],
  ['Экономика', 'Предпринимательство'],
  ['Литература', 'Творческое письмо'],
]

const normalize = (value: string) => value.trim().toLocaleLowerCase('ru').replaceAll('ё', 'е')

export function interestScore(tags: string[], interests: string[]) {
  const labels = tags.map(normalize)
  return [...new Set(interests.map(normalize))].reduce((score, interest) => {
    if (labels.includes(interest)) return score + 3
    const related = relatedSubjects.some(group => {
      const subjects = group.map(normalize)
      return subjects.includes(interest) && labels.some(label => subjects.includes(label))
    })
    return score + Number(related)
  }, 0)
}
