/**
 * Verification specification for Lume Firestore Security Rules.
 * Covers the Dirty Dozen payloads defined in security_spec.md.
 */
export interface RuleTestCase {
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  authUid: string | null;
  emailVerified: boolean;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'DENY';
}

export const dirtyDozenCases: RuleTestCase[] = [
  {
    name: '1. Cross-tenant contact read',
    operation: 'get',
    path: '/users/userA/contacts/c1',
    authUid: 'userB',
    emailVerified: true,
    expected: 'DENY',
  },
  {
    name: '2. Cross-tenant task list',
    operation: 'list',
    path: '/users/userA/tasks',
    authUid: 'userB',
    emailVerified: true,
    expected: 'DENY',
  },
  {
    name: '3. Owner spoofing on create',
    operation: 'create',
    path: '/users/userA/tasks/t1',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userB', title: 'Fake' },
    expected: 'DENY',
  },
  {
    name: '4. Shadow field injection',
    operation: 'create',
    path: '/users/userA/tasks/t1',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', title: 'Task', isAdmin: true },
    expected: 'DENY',
  },
  {
    name: '5. Unverified email write',
    operation: 'create',
    path: '/users/userA/notes/n1',
    authUid: 'userA',
    emailVerified: false,
    expected: 'DENY',
  },
  {
    name: '6. Invalid document ID poisoning',
    operation: 'create',
    path: '/users/userA/contacts/bad$id!',
    authUid: 'userA',
    emailVerified: true,
    expected: 'DENY',
  },
  {
    name: '7. Forged client timestamp on create',
    operation: 'create',
    path: '/users/userA/notes/n1',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userA', createdAt: '1999-01-01T00:00:00Z' },
    expected: 'DENY',
  },
  {
    name: '8. Immutable owner tampering on update',
    operation: 'update',
    path: '/users/userA/tasks/t1',
    authUid: 'userA',
    emailVerified: true,
    payload: { ownerId: 'userB' },
    expected: 'DENY',
  },
  {
    name: '9. Out-of-bounds masteredCount value poisoning',
    operation: 'update',
    path: '/users/userA/studyDecks/d1',
    authUid: 'userA',
    emailVerified: true,
    payload: { masteredCount: 999 },
    expected: 'DENY',
  },
  {
    name: '10. Oversized flashcards array (>20)',
    operation: 'create',
    path: '/users/userA/studyDecks/d1',
    authUid: 'userA',
    emailVerified: true,
    payload: { flashcards: new Array(25).fill({ front: 'Q', back: 'A' }) },
    expected: 'DENY',
  },
  {
    name: '11. Malformed phone pattern injection',
    operation: 'create',
    path: '/users/userA/contacts/c1',
    authUid: 'userA',
    emailVerified: true,
    payload: { phone: '<script>alert(1)</script>' },
    expected: 'DENY',
  },
  {
    name: '12. Chat message tampering on update',
    operation: 'update',
    path: '/users/userA/messages/m1',
    authUid: 'userA',
    emailVerified: true,
    payload: { text: 'edited' },
    expected: 'DENY',
  },
];
