import mongoose from 'mongoose';
import type { Schema } from 'mongoose';

type Transform = (doc: unknown, ret: Record<string, unknown>, options: unknown) => unknown;

/**
 * Global plugins are applied when a model is compiled, so this module must be imported
 * (directly or via app.ts / connect.ts) before any model file. It has no dependency on a connection.
 */
function idTransformPlugin(schema: Schema): void {
  const existing = (schema.get('toJSON') ?? {}) as { transform?: Transform };
  const own = existing.transform;
  schema.set('toJSON', {
    ...existing,
    transform: (doc: unknown, ret: Record<string, unknown>, options: unknown) => {
      // Sub-schemas declared with `_id: false` (agenda items, speakers, ...) have no id to emit.
      if (ret['_id'] !== undefined) ret['id'] = String(ret['_id']);
      delete ret['_id'];
      delete ret['__v'];
      // Chain a schema-defined transform (e.g. stripping passwordHash) after ours.
      return own ? (own(doc, ret, options) ?? ret) : ret;
    },
  });
}

mongoose.plugin(idTransformPlugin);
