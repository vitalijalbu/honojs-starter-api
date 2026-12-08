export interface Pagination { page: number; per_page: number }
export interface PaginationMeta { current_page: number; per_page: number; total: number; last_page: number }
export interface Paginated<T> { data: T[]; meta: PaginationMeta }

export const offset = ({ page, per_page }: Pagination) => (page - 1) * per_page

export function paginated<T>(data: T[], total: number, { page, per_page }: Pagination): Paginated<T> {
  return { data, meta: { current_page: page, per_page, total, last_page: Math.max(1, Math.ceil(total / per_page)) } }
}
