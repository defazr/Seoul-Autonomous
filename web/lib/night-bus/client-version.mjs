import { createHash } from 'node:crypto';

// Bump the model revision for search semantics that can change independently of the document.
export function clientDataVersion(content, modelRevision = '5') {
  return createHash('sha256').update(modelRevision).update('\n').update(JSON.stringify(content)).digest('hex').slice(0, 24);
}
