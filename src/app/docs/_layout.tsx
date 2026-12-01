import { Stack } from 'expo-router';

/** Documents tab: the document and note lists (switched by a sub navbar), and each editor on top. */
export default function DocsLayout() {
  return <Stack screenOptions={{ headerShown: false, animation: 'none' }} />;
}
