import mongoose from 'mongoose';

let pluginRegistered = false;

function registerIdPlugin(): void {
  if (pluginRegistered) return;
  pluginRegistered = true;
  mongoose.plugin((schema) => {
    schema.set('toJSON', {
      virtuals: false,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret['id'] = String(ret['_id']);
        delete ret['_id'];
        delete ret['__v'];
        return ret;
      },
    });
  });
}

/** Must run before models are compiled, so the global plugin applies to every schema. */
export async function connectDb(uri: string, dbName: string): Promise<void> {
  registerIdPlugin();
  await mongoose.connect(uri, { dbName });
}
