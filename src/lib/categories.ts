export type SchemaApplicationCategory =
  | 'UtilitiesApplication'
  | 'MultimediaApplication'
  | 'DeveloperApplication'
  | 'DesignApplication'
  | 'FinanceApplication'
  | 'BusinessApplication'
  | 'SecurityApplication'
  | 'LifestyleApplication';

type RawCategory = {
  id: string;
  order: number;
  icon: string;
  schemaCategory: SchemaApplicationCategory;
};

/**
 * Scalable 12-category taxonomy built to organize 500+ web apps into clear
 * topical hubs (~40 apps per category) without thin tag pages or deep nesting.
 */
export const categoryList = [
  { id: 'pdf', order: 10, icon: 'file-type-pdf', schemaCategory: 'UtilitiesApplication' },
  { id: 'images', order: 20, icon: 'photo', schemaCategory: 'MultimediaApplication' },
  { id: 'audio-video', order: 30, icon: 'movie', schemaCategory: 'MultimediaApplication' },
  { id: 'files', order: 40, icon: 'folder', schemaCategory: 'UtilitiesApplication' },
  { id: 'text', order: 50, icon: 'file-text', schemaCategory: 'UtilitiesApplication' },
  { id: 'developer', order: 60, icon: 'code', schemaCategory: 'DeveloperApplication' },
  { id: 'design', order: 70, icon: 'palette', schemaCategory: 'DesignApplication' },
  { id: 'calculators', order: 80, icon: 'calculator', schemaCategory: 'FinanceApplication' },
  { id: 'converters', order: 90, icon: 'arrows-exchange', schemaCategory: 'UtilitiesApplication' },
  { id: 'productivity', order: 100, icon: 'briefcase', schemaCategory: 'BusinessApplication' },
  { id: 'security', order: 110, icon: 'shield-lock', schemaCategory: 'SecurityApplication' },
  { id: 'everyday', order: 120, icon: 'coffee', schemaCategory: 'LifestyleApplication' },
] as const satisfies readonly RawCategory[];

export type CategoryId = (typeof categoryList)[number]['id'];

export type CategoryDefinition = Omit<RawCategory, 'id'> & { id: CategoryId };

export const categoryIds = categoryList.map((c) => c.id) as readonly CategoryId[];

export const categoryMap: ReadonlyMap<string, CategoryDefinition> = new Map(
  categoryList.map((c) => [c.id, c]),
);

export function isCategoryId(value: string): value is CategoryId {
  return categoryMap.has(value);
}

export function getCategory(id: CategoryId): CategoryDefinition {
  const found = categoryMap.get(id);
  if (!found) throw new Error('Unknown category: ' + id);
  return found;
}
