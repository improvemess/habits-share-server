export function parseFieldsParam(value: unknown): string[] | undefined {
  if (typeof value !== 'string' || value === '') return undefined;
  const fields = value
    .split(',')
    .map((field) => field.trim())
    .filter((field) => field !== '');
  return fields.length > 0 ? fields : undefined;
}

export function selectFields<T extends Record<string, unknown>>(
  item: T,
  fields: string[] | undefined,
  defaultFields: (keyof T)[],
): Partial<T> {
  const keys = fields ?? (defaultFields as string[]);
  const picked: Partial<T> = {};
  for (const key of keys) {
    if (key in item) picked[key as keyof T] = item[key as keyof T];
  }
  return picked;
}

export function selectFieldsList<T extends Record<string, unknown>>(
  items: T[],
  fields: string[] | undefined,
  defaultFields: (keyof T)[],
): Partial<T>[] {
  return items.map((item) => selectFields(item, fields, defaultFields));
}
