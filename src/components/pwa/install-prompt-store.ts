export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let installPrompt: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

export function captureInstallPrompt(event: Event): void {
  installPrompt = event as InstallPromptEvent;
  for (const listener of listeners) listener();
}

export function clearInstallPrompt(event?: InstallPromptEvent): void {
  if (event && installPrompt !== event) return;
  installPrompt = null;
  for (const listener of listeners) listener();
}

export function getInstallPrompt(): InstallPromptEvent | null {
  return installPrompt;
}

export function subscribeToInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
