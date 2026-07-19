import AsyncStorage from '@react-native-async-storage/async-storage';

import { DEFAULT_SETTINGS, Script } from '../types';

const STORAGE_KEY = '@telepromptor/scripts';

function createScriptId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  const timePart = Date.now().toString(36);
  return `${timePart}-${randomPart}`;
}

export async function getScripts(): Promise<Script[]> {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const parsed = JSON.parse(raw) as Script[];
    return parsed
      .map((script) => ({
        ...script,
        settings: { ...DEFAULT_SETTINGS, ...script.settings },
      }))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

export async function getScript(id: string): Promise<Script | null> {
  const scripts = await getScripts();
  return scripts.find((script) => script.id === id) ?? null;
}

export async function saveScript(input: {
  id?: string;
  title: string;
  content: string;
  settings?: Script['settings'];
}): Promise<Script> {
  const scripts = await getScripts();
  const now = Date.now();

  if (input.id) {
    const index = scripts.findIndex((script) => script.id === input.id);
    if (index >= 0) {
      const updated: Script = {
        ...scripts[index],
        title: input.title.trim() || 'Untitled Script',
        content: input.content,
        settings: input.settings ?? scripts[index].settings,
        updatedAt: now,
      };
      scripts[index] = updated;
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(scripts));
      return updated;
    }
  }

  const created: Script = {
    id: createScriptId(),
    title: input.title.trim() || 'Untitled Script',
    content: input.content,
    createdAt: now,
    updatedAt: now,
    settings: input.settings ?? DEFAULT_SETTINGS,
  };

  scripts.unshift(created);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(scripts));
  return created;
}

export async function deleteScript(id: string): Promise<void> {
  const scripts = await getScripts();
  const filtered = scripts.filter((script) => script.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
}

export async function duplicateScript(id: string): Promise<Script | null> {
  const original = await getScript(id);
  if (!original) {
    return null;
  }

  return saveScript({
    title: `${original.title} (Copy)`,
    content: original.content,
    settings: original.settings,
  });
}
