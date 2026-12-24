/** True in the shared preview built by scripts/artifact.mjs, which runs in a locked-down frame. */
export const inArtifact = '__DAYBREAK_ARTIFACT__' in globalThis;
