import { Platform } from 'react-native';

/**
 * Which product this build is:
 * - 'website': the public site. Reading, research and notes; no Documents (word processor).
 * - 'app': the installed phone, tablet and computer apps, with Documents.
 * Native builds are always the app. The computer app wraps the web build, so that build sets
 * EXPO_PUBLIC_EDITION=app; a plain web build (the website, and `npm run web`) is the website.
 */
export type Edition = 'website' | 'app';

export const EDITION: Edition = Platform.OS !== 'web' || process.env.EXPO_PUBLIC_EDITION === 'app' ? 'app' : 'website';

/** Documents (the word processor) is only in the installed apps. */
export const HAS_DOCUMENTS = EDITION === 'app';
