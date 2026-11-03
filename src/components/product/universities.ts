import { sitePath } from '@/lib/site-path'
export const universities = [
  { id: 'msu', name: 'МГУ', fullName: 'МГУ имени М. В. Ломоносова', city: 'Москва', photo: 'msu-aerial.jpg', opportunityIds: ['lomonosov'] },
  { id: 'hse', name: 'НИУ ВШЭ', fullName: 'Высшая школа экономики', city: 'Москва · кампусы в других городах', photo: 'hse-atrium-wide.jpg', opportunityIds: ['hse', 'hse-code'] },
  { id: 'spbu', name: 'СПбГУ', fullName: 'Санкт-Петербургский университет', city: 'Санкт-Петербург', photo: 'spbu.jpg', opportunityIds: ['spbu', 'physics'] },
  { id: 'innopolis', name: 'Иннополис', fullName: 'Университет Иннополис', city: 'Иннополис', photo: 'innopolis-modern.jpg', opportunityIds: [] },
] as const
export const universityImages = universities.map(u => ({ src: sitePath(`images/campus/${u.photo}`), alt: u.name }))
export function readUniversityIds(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((id): id is string => typeof id === 'string' && universities.some(u => u.id === id)))] : []
}
