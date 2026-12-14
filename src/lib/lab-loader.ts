const LOADERS: Record<string, () => Promise<{ mount(form: HTMLFormElement): void }>> = {
  kvBudget: () => import('./labs/kvBudget'),
  kvWhatIf: () => import('./labs/kvWhatIf'),
  costPerToken: () => import('./labs/costPerToken'),
  videoTokens: () => import('./labs/videoTokens'),
  contextBudget: () => import('./labs/contextBudget'),
  retryBudget: () => import('./labs/retryBudget'),
  traceCheck: () => import('./labs/traceCheck'),
  costPerSuccess: () => import('./labs/costPerSuccess'),
  moeBalance: () => import('./labs/moeBalance'),
  ragEval: () => import('./labs/ragEval'),
  aiSystemBudget: () => import('./labs/aiSystemBudget'),
  tokenSampling: () => import('./labs/sampling'),
}

/** Loads and mounts the active lesson calculator module. */
export async function mountLabLoader(form?: HTMLFormElement | null): Promise<void> {
  const target = form ?? document.querySelector<HTMLFormElement>('form[data-lab]')
  if (!target) return
  const key = (target.dataset.lab ?? '').replace(/-([a-z])/gu, (_, letter: string) => letter.toUpperCase())
  const load = LOADERS[key]
  if (!load) return
  const mod = await load()
  mod.mount(target)
}
