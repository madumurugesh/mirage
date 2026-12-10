import type { FilterCriteria, ProductView } from '../shared/types';
import { normalizeKeyPart } from './stock';

export const UNGROUPED_FILTER_VALUE = '__UNGROUPED__';

export function filterAndSortProducts(
  products: readonly ProductView[],
  criteria: FilterCriteria
): ProductView[] {
  const searchQuery = normalizeKeyPart(criteria.search);

  const filtered = products.filter((item) => {
    if (criteria.status !== 'ALL' && item.status !== criteria.status) {
      return false;
    }
    if (criteria.category !== 'ALL' && item.category !== criteria.category) {
      return false;
    }
    if (criteria.productGroup !== 'ALL') {
      if (criteria.productGroup === UNGROUPED_FILTER_VALUE) {
        if (item.productGroup !== '') return false;
      } else if (item.productGroup !== criteria.productGroup) {
        return false;
      }
    }
    if (searchQuery) {
      const haystack = `${item.id} ${item.name} ${item.category} ${item.productGroup}`.toLowerCase();
      if (!haystack.includes(searchQuery)) {
        return false;
      }
    }
    return true;
  });

  const dir = criteria.sortDir === 'asc' ? 1 : -1;

  return [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (criteria.sortBy) {
      case 'qty':
        cmp = a.qty - b.qty;
        break;
      case 'id':
        cmp = a.id.localeCompare(b.id);
        break;
      case 'name':
        cmp = a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
        break;
      case 'category':
        cmp = a.category.localeCompare(b.category, undefined, { sensitivity: 'base' });
        break;
      case 'productGroup':
        cmp = a.productGroup.localeCompare(b.productGroup, undefined, { sensitivity: 'base' });
        break;
      case 'updatedAt':
      default:
        cmp = a.updatedAt.localeCompare(b.updatedAt);
        break;
    }
    if (cmp !== 0) return cmp * dir;
    return a.id.localeCompare(b.id);
  });
}
