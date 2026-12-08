// Group API records for presentation only; no data is modified.
export function groupServices(services = [], specializations = []) {
 const groups = new Map(specializations.map(s => [String(s.id), { id: String(s.id), name: s.name, description: s.description || '', services: [] }]))
 for (const service of services) {
  const key = String(service.specialization_id ?? service.specialization?.id ?? '')
  if (!groups.has(key) && service.specialization?.name) groups.set(key, { id: key, name: service.specialization.name, description: service.specialization.description || '', services: [] })
  const target = groups.has(key) ? key : 'uncategorized'
  if (!groups.has(target)) groups.set(target, { id: target, name: 'Dịch vụ khác', services: [] })
  groups.get(target).services.push(service)
 }
 return [...groups.values()]
}
export const categoryUrl = id => '/dich-vu?specialization=' + encodeURIComponent(id)
