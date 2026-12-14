/** Pane and backend versions after an update.
 *
 *  The two halves update at different moments: the desktop pane is new as soon as the app reloads it, the
 *  backend only once the gateway restarts (it keeps the module it imported). Until then the pane may call
 *  doors the backend does not have and read fields it does not send. This says which half is behind, so
 *  the pane can tell the person the one thing that fixes it instead of failing in a way that looks broken.
 */
export type VersionSkew = null | { pane: string; backend: string; behind: 'backend' | 'pane' }

function parts(version: string): number[] | null {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(version.trim())
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null
}

/** `null` when both halves agree or the backend version is not known yet (no claim without a reading). */
export function versionSkew(pane: string, backend: string | null | undefined): VersionSkew {
  if (!backend || backend === pane) return null
  const a = parts(pane)
  const b = parts(backend)
  if (a === null || b === null) return { pane, backend, behind: 'backend' }
  for (let i = 0; i < 3; i += 1) {
    const x = a[i] ?? 0
    const y = b[i] ?? 0
    if (x !== y) return { pane, backend, behind: x > y ? 'backend' : 'pane' }
  }
  return null
}
