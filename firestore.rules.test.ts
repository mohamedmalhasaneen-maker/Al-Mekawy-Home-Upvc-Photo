/**
 * Security Rules Verification Spec for Al-Mekawy Home UPVC Photo
 * Covers the Dirty Dozen adversarial scenarios against live/emulated Firestore rules.
 */
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
} from 'firebase/firestore';
import fs from 'node:fs';

const cfg = JSON.parse(fs.readFileSync('firebase-applet-config.json', 'utf8'));

export async function runUnauthenticatedAuditTests() {
  const app = initializeApp(cfg, `audit-${Date.now()}`);
  const db = getFirestore(app, cfg.firestoreDatabaseId);
  const results: Array<{ name: string; passed: boolean; detail: string }> = [];

  const expectDenied = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      results.push({ name, passed: false, detail: 'Expected PERMISSION_DENIED, but succeeded!' });
    } catch (err: any) {
      const msg = String(err?.code || err?.message || err);
      const isDenied = msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions');
      results.push({
        name,
        passed: isDenied,
        detail: isDenied ? 'Rejected as expected (PERMISSION_DENIED)' : `Unexpected error: ${msg}`,
      });
    }
  };

  const expectAllowed = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      results.push({ name, passed: true, detail: 'Allowed as expected' });
    } catch (err: any) {
      results.push({ name, passed: false, detail: `Unexpectedly failed: ${err?.message || err}` });
    }
  };

  // 1. Visitor reading published photos via secure query
  await expectAllowed('Visitor list published photos (where published == true)', () =>
    getDocs(query(collection(db, 'photos'), where('published', '==', true)))
  );

  // 2. Visitor reading public settings doc
  await expectAllowed('Visitor getDoc settings/publishing', () =>
    getDoc(doc(db, 'settings', 'publishing'))
  );

  // 3. Visitor unfiltered list on photos (should be denied to protect unpublished docs)
  await expectDenied('Visitor unfiltered list on photos', () =>
    getDocs(collection(db, 'photos'))
  );

  // 4. Unauthenticated photo create
  await expectDenied('Unauthenticated photo create', () =>
    setDoc(doc(db, 'photos', 'evil_photo_1'), {
      id: 'evil_photo_1',
      imageUrl: 'https://example.com/evil.jpg',
      storagePath: 'evil',
      category: 'windows',
      published: true,
    })
  );

  // 5. Unauthenticated photo update
  await expectDenied('Unauthenticated photo update', () =>
    updateDoc(doc(db, 'photos', 'photo_1785624516396_gua3f1'), { title: 'hacked' })
  );

  // 6. Unauthenticated photo delete
  await expectDenied('Unauthenticated photo delete', () =>
    deleteDoc(doc(db, 'photos', 'photo_1785624516396_gua3f1'))
  );

  // 7. Privilege escalation on admins collection
  await expectDenied('Unauthenticated privilege escalation on /admins', () =>
    setDoc(doc(db, 'admins', 'attacker_uid'), {
      uid: 'attacker_uid',
      email: 'attacker@evil.com',
      role: 'admin',
      active: true,
    })
  );

  // 8. Listing admins collection
  await expectDenied('Unauthenticated list /admins', () =>
    getDocs(collection(db, 'admins'))
  );

  // 9. Listing settings collection
  await expectDenied('Unauthenticated list /settings', () =>
    getDocs(collection(db, 'settings'))
  );

  // 10. Unauthenticated write to settings/publishing
  await expectDenied('Unauthenticated write to settings/publishing', () =>
    setDoc(doc(db, 'settings', 'publishing'), { isGalleryPublished: false })
  );

  // 11. Unauthenticated read of photos_data
  await expectDenied('Unauthenticated list /photos_data', () =>
    getDocs(collection(db, 'photos_data'))
  );

  // 12. Invalid path ID poisoning write
  await expectDenied('Path ID poisoning write', () =>
    setDoc(doc(db, 'photos', 'invalid$id'), {
      imageUrl: 'https://example.com/a.jpg',
      storagePath: 'a',
      category: 'windows',
    })
  );

  await deleteApp(app);
  return results;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runUnauthenticatedAuditTests().then((results) => {
    for (const r of results) {
      console.log(`${r.passed ? 'PASS' : 'FAIL'} - ${r.name}: ${r.detail}`);
    }
    const failed = results.filter((r) => !r.passed);
    process.exit(failed.length > 0 ? 1 : 0);
  });
}
