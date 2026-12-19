import { Share } from 'react-native';

/**
 * Phones, tablets and computers (native builds). For now the backup goes out through the
 * share sheet (save to Files, email, Drive…). Picking a file to import comes with the app
 * builds, when a document-picker module is added.
 */
export async function saveBackupFile(_name: string, text: string): Promise<void> {
  await Share.share({ message: text });
}

export async function pickBackupFile(): Promise<string | null> {
  return null;
}

export const canImportBackup = false;
