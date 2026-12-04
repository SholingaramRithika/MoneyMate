import { getDB } from '../storage/idb';

export const notificationService = {
  async getAll() {
    const db = await getDB();
    const all = await db.getAll('notifications');
    return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async add(message: string, type: string = 'info') {
    const db = await getDB();
    const id = crypto.randomUUID();
    const record = { id, message, type, createdAt: new Date().toISOString(), read: false };
    await db.put('notifications', record);
    return record;
  },
  async markRead(id: string) {
    const db = await getDB();
    const note = await db.get('notifications', id);
    if (note) {
      await db.put('notifications', { ...note, read: true });
    }
  },
  async clearAll() {
    const db = await getDB();
    const all = await db.getAllKeys('notifications');
    await Promise.all(all.map((k) => db.delete('notifications', k)));
  },
};
