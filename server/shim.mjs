// Minimal stand-ins so the original game actions run on plain Node.js
// with zero npm dependencies: a tiny zod-like validator, defineAction,
// and drizzle-style condition helpers (eq / gt / and / desc).

export function defineAction(def) { return def; }

class Schema {
  constructor(kind, opts = {}) {
    this.kind = kind; this.ops = []; this.inner = opts.inner;
    this.shape = opts.shape; this.values = opts.values;
    this.isOptional = false; this.hasDefault = false; this.defaultValue = undefined;
    this.isNullable = false;
  }
  trim() { this.ops.push(["trim"]); return this; }
  min(n) { this.ops.push(["min", n]); return this; }
  max(n) { this.ops.push(["max", n]); return this; }
  regex(re) { this.ops.push(["regex", re]); return this; }
  int() { this.ops.push(["int"]); return this; }
  finite() { this.ops.push(["finite"]); return this; }
  optional() { this.isOptional = true; return this; }
  nullable() { this.isNullable = true; return this; }
  default(v) { this.hasDefault = true; this.defaultValue = v; return this; }
  extend(extra) { return new Schema("object", { shape: { ...this.shape, ...extra } }); }
  parse(value, path = "value") {
    if (value === undefined) {
      if (this.hasDefault) value = typeof this.defaultValue === "function" ? this.defaultValue() : this.defaultValue;
      else if (this.isOptional) return undefined;
      else throw new Error(`${path} is required`);
    }
    if (value === null) {
      if (this.isNullable) return null;
      throw new Error(`${path} must not be null`);
    }
    if (this.kind === "object") {
      if (typeof value !== "object" || Array.isArray(value)) throw new Error(`${path} must be an object`);
      const out = {};
      for (const [k, s] of Object.entries(this.shape)) {
        const v = s.parse(value[k], `${path}.${k}`);
        if (v !== undefined) out[k] = v;
      }
      return out;
    }
    if (this.kind === "array") {
      if (!Array.isArray(value)) throw new Error(`${path} must be an array`);
      return value.map((v, i) => this.inner.parse(v, `${path}[${i}]`));
    }
    if (this.kind === "enum") {
      if (!this.values.includes(value)) throw new Error(`${path} is not a valid choice`);
      return value;
    }
    if (this.kind === "boolean") {
      if (typeof value !== "boolean") throw new Error(`${path} must be true/false`);
      return value;
    }
    if (this.kind === "string") {
      if (typeof value !== "string") throw new Error(`${path} must be text`);
      for (const [op, arg] of this.ops) {
        if (op === "trim") value = value.trim();
        else if (op === "min" && value.length < arg) throw new Error(`${path} is too short`);
        else if (op === "max" && value.length > arg) throw new Error(`${path} is too long`);
        else if (op === "regex" && !arg.test(value)) throw new Error(`${path} has invalid characters`);
      }
      return value;
    }
    if (this.kind === "number") {
      if (typeof value !== "number" || Number.isNaN(value)) throw new Error(`${path} must be a number`);
      for (const [op, arg] of this.ops) {
        if (op === "int" && !Number.isInteger(value)) throw new Error(`${path} must be a whole number`);
        else if (op === "finite" && !Number.isFinite(value)) throw new Error(`${path} must be finite`);
        else if (op === "min" && value < arg) throw new Error(`${path} is too small`);
        else if (op === "max" && value > arg) throw new Error(`${path} is too large`);
      }
      return value;
    }
    return value;
  }
}

export const z = {
  object: (shape) => new Schema("object", { shape }),
  string: () => new Schema("string"),
  number: () => new Schema("number"),
  boolean: () => new Schema("boolean"),
  enum: (values) => new Schema("enum", { values: [...values] }),
  array: (inner) => new Schema("array", { inner }),
};

// Drizzle-style helpers: a column is { table, field } (see schema.mjs).
export const eq = (col, val) => (row) => row[col.field] === val;
export const gt = (col, val) => (row) => row[col.field] > val;
export const and = (...conds) => (row) => conds.every((c) => c(row));
export const desc = (col) => ({ field: col.field, dir: -1 });
export const asc = (col) => ({ field: col.field, dir: 1 });
