import AsyncStorage from '@react-native-async-storage/async-storage';
import type { RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'expo-crypto';

import { verseIdsIn } from '@/bible/find-refs';

import type { DocumentRow, Highlight, HighlightColor, Note, ReadingState, RichContent, TableName } from './types';

type AnyRow = Note | Highlight | ReadingState | DocumentRow;
const TABLES = ['notes', 'highlights', 'reading_state', 'documents'] as const;

/**
 * One person's notes, highlights, documents and reading place, kept on the device.
 * With no server (db = null, as the app runs now) that is all: nothing leaves the device,
 * and backups move data between devices (exportBackup / importBackup).
 *
 * With a server it also syncs:
 *
 * - Every change is saved on the device first (works offline, feels instant),
 *   then queued in the "outbox" and sent to the server.
 * - Changes from other devices arrive live (realtime) and on every pull.
 * - If two devices edit the same thing, the newest edit wins.
 */
export type StoreState = {
  notes: Record<string, Note>;
  documents: Record<string, DocumentRow>;
  highlights: Record<number, Highlight>;
  reading: ReadingState | null;
  /** Server time of the newest row we have pulled. */
  lastPulled: string | null;
  /** Rows changed on this device and not yet confirmed by the server: "table:key". */
  outbox: string[];
  status: 'loading' | 'syncing' | 'synced' | 'offline';
};

const EMPTY: StoreState = {
  notes: {},
  documents: {},
  highlights: {},
  reading: null,
  lastPulled: null,
  outbox: [],
  status: 'loading',
};

/** Marks a file as an InterLinear Bible backup. */
const BACKUP_APP = 'InterLinear Bible backup';
type Backup = {
  app: string;
  version: number;
  exported_at: string;
  notes: Note[];
  highlights: Highlight[];
  documents: DocumentRow[];
};

const RETRY_MS = 15_000;
/** Re-read a few seconds before the last pull, in case of rows committed slightly out of order. */
const PULL_OVERLAP_MS = 5_000;

const now = () => new Date().toISOString();
const newer = (a: { updated_at: string } | undefined, b: { updated_at: string }) =>
  !a || Date.parse(b.updated_at) >= Date.parse(a.updated_at);

export class UserStore {
  private state: StoreState = EMPTY;
  private listeners = new Set<() => void>();
  private channel: RealtimeChannel | null = null;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private flushing = false;
  private closed = false;
  private runs = 0;

  constructor(
    private readonly db: SupabaseClient | null,
    readonly userId: string,
  ) {}

  // ---------------------------------------------------------------- React bindings
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getState = () => this.state;

  private set(update: Partial<StoreState>, persist = true) {
    this.state = { ...this.state, ...update };
    this.listeners.forEach((l) => l());
    if (persist) this.persistSoon();
  }

  // ---------------------------------------------------------------- lifecycle
  private get storageKey() {
    return `bible-app/v1/user/${this.userId}`;
  }

  /** Load saved data, connect for live updates and sync. Can be called again after stop(). */
  async start() {
    this.closed = false;
    const run = ++this.runs;
    try {
      const saved = await AsyncStorage.getItem(this.storageKey);
      if (saved && this.state.status === 'loading') this.set({ ...EMPTY, ...JSON.parse(saved), status: 'syncing' }, false);
      else this.set({ status: 'syncing' }, false);
    } catch {
      this.set({ status: 'syncing' }, false);
    }
    // Stopped (or restarted) while loading: let the newest start() carry on.
    if (this.closed || run !== this.runs) return;
    if (!this.db) {
      this.set({ status: 'synced' }, false);
      return;
    }
    this.listen();
    await this.sync();
  }

  stop() {
    this.closed = true;
    if (this.channel) void this.db?.removeChannel(this.channel);
    this.channel = null;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      void this.persist();
    }
  }

  /** Send pending changes, then fetch anything new. Safe to call any time. */
  async sync() {
    if (this.closed || !this.db) return;
    const sent = await this.flush();
    // Couldn't send: we're offline, so don't wait for a download to time out as well.
    const pulled = sent && (await this.pull());
    if (this.closed) return;
    const ok = sent && pulled;
    this.set({ status: ok && !this.state.outbox.length ? 'synced' : ok ? 'syncing' : 'offline' }, false);
    if (!ok || this.state.outbox.length) this.retrySoon();
  }

  private persistSoon() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => void this.persist(), 300);
  }

  private async persist() {
    this.saveTimer = null;
    const { status: _status, ...data } = this.state;
    try {
      await AsyncStorage.setItem(this.storageKey, JSON.stringify(data));
    } catch {
      // Storage full or unavailable: data is still in memory and on the server.
    }
  }

  private retrySoon() {
    if (this.retryTimer || this.closed) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.sync();
    }, RETRY_MS);
  }

  // ---------------------------------------------------------------- local changes
  private enqueue(entry: string) {
    if (!this.db) return; // device only: the change is already saved
    if (!this.state.outbox.includes(entry)) this.set({ outbox: [...this.state.outbox, entry] });
    void this.sync();
  }

  /** Create or update a note. Returns the saved note. */
  saveNote(input: { id?: string; title: string; body: string }): Note {
    const existing = input.id ? this.state.notes[input.id] : undefined;
    const time = now();
    const note: Note = {
      id: existing?.id ?? input.id ?? randomUUID(),
      user_id: this.userId,
      title: input.title,
      body: input.body,
      verse_ids: verseIdsIn(`${input.title}\n${input.body}`),
      created_at: existing?.created_at ?? time,
      updated_at: time,
      deleted_at: null,
    };
    this.set({ notes: { ...this.state.notes, [note.id]: note } });
    this.enqueue(`notes:${note.id}`);
    return note;
  }

  deleteNote(id: string) {
    const note = this.state.notes[id];
    if (!note) return;
    const time = now();
    this.set({ notes: { ...this.state.notes, [id]: { ...note, deleted_at: time, updated_at: time } } });
    this.enqueue(`notes:${id}`);
  }

  /** Create or update a rich-text document. Returns the saved document. */
  saveDocument(input: {
    id?: string;
    title: string;
    content: RichContent;
    plainText: string;
    verseIds: number[];
    noteIds: string[];
  }): DocumentRow {
    const existing = input.id ? this.state.documents[input.id] : undefined;
    const time = now();
    const doc: DocumentRow = {
      id: existing?.id ?? input.id ?? randomUUID(),
      user_id: this.userId,
      title: input.title,
      content: input.content,
      plain_text: input.plainText,
      verse_ids: input.verseIds,
      note_ids: input.noteIds,
      created_at: existing?.created_at ?? time,
      updated_at: time,
      deleted_at: null,
    };
    this.set({ documents: { ...this.state.documents, [doc.id]: doc } });
    this.enqueue(`documents:${doc.id}`);
    return doc;
  }

  deleteDocument(id: string) {
    const doc = this.state.documents[id];
    if (!doc) return;
    const time = now();
    this.set({ documents: { ...this.state.documents, [id]: { ...doc, deleted_at: time, updated_at: time } } });
    this.enqueue(`documents:${id}`);
  }

  setHighlight(verseId: number, color: HighlightColor | null) {
    const time = now();
    const existing = this.state.highlights[verseId];
    const row: Highlight = {
      user_id: this.userId,
      verse_id: verseId,
      color: color ?? existing?.color ?? 'yellow',
      updated_at: time,
      deleted_at: color ? null : time,
    };
    this.set({ highlights: { ...this.state.highlights, [verseId]: row } });
    this.enqueue(`highlights:${verseId}`);
  }

  setReading(reading: Pick<ReadingState, 'book' | 'chapter' | 'translation' | 'compare'>) {
    const r = this.state.reading;
    if (
      r &&
      r.book === reading.book &&
      r.chapter === reading.chapter &&
      r.translation === reading.translation &&
      r.compare.join() === reading.compare.join()
    ) {
      return;
    }
    this.set({ reading: { ...reading, user_id: this.userId, updated_at: now() } });
    this.enqueue('reading_state:me');
  }

  // ---------------------------------------------------------------- backup file

  /** Everything worth keeping, as the text of a backup file. Deleted items are kept so deletions carry over. */
  exportBackup(): string {
    const backup: Backup = {
      app: BACKUP_APP,
      version: 1,
      exported_at: now(),
      notes: Object.values(this.state.notes),
      highlights: Object.values(this.state.highlights),
      documents: Object.values(this.state.documents),
    };
    return JSON.stringify(backup);
  }

  /**
   * Merge a backup file into what is on this device: for each note, highlight and document the
   * newer version wins, so importing the same file twice changes nothing.
   * Returns how many items were added or updated, or null if the text is not a backup.
   */
  importBackup(text: string): number | null {
    let backup: Partial<Backup>;
    try {
      backup = JSON.parse(text);
    } catch {
      return null;
    }
    if (!backup || backup.app !== BACKUP_APP || typeof backup.version !== 'number') return null;
    const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
    const notes = { ...this.state.notes };
    const highlights = { ...this.state.highlights };
    const documents = { ...this.state.documents };
    let changed = 0;
    for (const n of list<Note>(backup.notes)) {
      if (typeof n?.id !== 'string' || typeof n.updated_at !== 'string') continue;
      if (notes[n.id]?.updated_at === n.updated_at || !newer(notes[n.id], n)) continue;
      notes[n.id] = { ...n, user_id: this.userId, verse_ids: verseIdsIn(`${n.title ?? ''}\n${n.body ?? ''}`) };
      changed++;
    }
    for (const h of list<Highlight>(backup.highlights)) {
      if (typeof h?.verse_id !== 'number' || typeof h.updated_at !== 'string') continue;
      if (highlights[h.verse_id]?.updated_at === h.updated_at || !newer(highlights[h.verse_id], h)) continue;
      highlights[h.verse_id] = { ...h, user_id: this.userId };
      changed++;
    }
    for (const d of list<DocumentRow>(backup.documents)) {
      if (typeof d?.id !== 'string' || typeof d.updated_at !== 'string') continue;
      if (documents[d.id]?.updated_at === d.updated_at || !newer(documents[d.id], d)) continue;
      documents[d.id] = { ...d, user_id: this.userId };
      changed++;
    }
    if (changed) this.set({ notes, highlights, documents });
    return changed;
  }

  // ---------------------------------------------------------------- server
  private rowFor(entry: string): { table: TableName; row: object; conflict: string } | null {
    const [table, key] = entry.split(':') as [TableName, string];
    const strip = <T extends { synced_at?: string }>(row: T) => {
      const { synced_at: _synced, ...rest } = row;
      return rest;
    };
    if (table === 'notes') {
      const row = this.state.notes[key];
      return row ? { table, row: strip(row), conflict: 'id' } : null;
    }
    if (table === 'documents') {
      const row = this.state.documents[key];
      return row ? { table, row: strip(row), conflict: 'id' } : null;
    }
    if (table === 'highlights') {
      const row = this.state.highlights[Number(key)];
      return row ? { table, row: strip(row), conflict: 'user_id,verse_id' } : null;
    }
    const row = this.state.reading;
    return row ? { table, row: strip(row), conflict: 'user_id' } : null;
  }

  /** Send the outbox. Returns false if the server could not be reached. */
  private async flush(): Promise<boolean> {
    const db = this.db;
    if (!db) return true;
    if (this.flushing) return true;
    this.flushing = true;
    try {
      for (const entry of [...this.state.outbox]) {
        const item = this.rowFor(entry);
        if (item) {
          const sentAt = this.snapshotOf(entry);
          const { data, error } = await db
            .from(item.table)
            .upsert(item.row, { onConflict: item.conflict })
            .select();
          if (error) return false;
          // If the row was edited again while sending, keep it queued.
          if (this.snapshotOf(entry) !== sentAt) continue;
          this.set({ outbox: this.state.outbox.filter((e) => e !== entry) });
          for (const row of data ?? []) this.merge(item.table, row, true);
        } else {
          this.set({ outbox: this.state.outbox.filter((e) => e !== entry) });
        }
      }
      return true;
    } catch {
      return false;
    } finally {
      this.flushing = false;
    }
  }

  private snapshotOf(entry: string) {
    const item = this.rowFor(entry);
    return item ? JSON.stringify(item.row) : '';
  }

  /** Fetch every row changed since the last pull. Returns false if offline. */
  private async pull(): Promise<boolean> {
    const db = this.db;
    if (!db) return true;
    const since = this.state.lastPulled
      ? new Date(Date.parse(this.state.lastPulled) - PULL_OVERLAP_MS).toISOString()
      : '1970-01-01T00:00:00Z';
    let newest = this.state.lastPulled;
    try {
      for (const table of TABLES) {
        const { data, error } = await db
          .from(table)
          .select('*')
          .gt('synced_at', since)
          .order('synced_at', { ascending: true });
        if (error) return false;
        for (const row of data ?? []) {
          this.merge(table, row);
          if (!newest || row.synced_at > newest) newest = row.synced_at;
        }
      }
      this.set({ lastPulled: newest });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Take in a row from the server. Rows with unsent local changes are left
   * alone (the local edit is newer and will be sent). `force` is used for the
   * server's answer to our own upsert, which is the final word.
   */
  private merge(table: TableName, row: AnyRow, force = false) {
    if (table === 'documents') {
      const doc = row as DocumentRow;
      if (!force && this.state.outbox.includes(`documents:${doc.id}`)) return;
      if (force || newer(this.state.documents[doc.id], doc)) {
        this.set({ documents: { ...this.state.documents, [doc.id]: doc } });
      }
    } else if (table === 'notes') {
      const note = row as Note;
      if (!force && this.state.outbox.includes(`notes:${note.id}`)) return;
      if (force || newer(this.state.notes[note.id], note)) {
        this.set({ notes: { ...this.state.notes, [note.id]: note } });
      }
    } else if (table === 'highlights') {
      const h = row as Highlight;
      if (!force && this.state.outbox.includes(`highlights:${h.verse_id}`)) return;
      if (force || newer(this.state.highlights[h.verse_id], h)) {
        this.set({ highlights: { ...this.state.highlights, [h.verse_id]: h } });
      }
    } else {
      const r = row as ReadingState;
      if (!force && this.state.outbox.includes('reading_state:me')) return;
      if (force || newer(this.state.reading ?? undefined, r)) this.set({ reading: r });
    }
  }

  /** Live updates from other devices. */
  private listen() {
    if (!this.db) return;
    const filter = `user_id=eq.${this.userId}`;
    const channel = this.db.channel(`user-${this.userId}`);
    for (const table of TABLES) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, (payload) => {
        if (payload.new && 'updated_at' in payload.new) {
          this.merge(table, payload.new as AnyRow);
        }
      });
    }
    channel.subscribe((status) => {
      // After a reconnect, catch up on anything missed while disconnected.
      if (status === 'SUBSCRIBED') void this.sync();
    });
    this.channel = channel;
  }
}
