/**
 * A primitive JSON value.
 */
export type JsonPrimitive = string | number | boolean | null;

/**
 * A value that can be serialized to JSON.
 */
export type JsonValue =
  | JsonPrimitive
  | readonly JsonValue[]
  | { readonly [key: string]: JsonValue };
