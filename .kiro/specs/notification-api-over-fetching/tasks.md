# Implementation Plan

- [ ] 1. Write bug condition exploration test
  - **Property 1: Bug Condition** - Redundant API Calls on Navigation
  - **CRITICAL**: This test MUST FAIL on unfixed code — failure confirms the bug exists
  - **DO NOT attempt to fix the test or the code when it fails**
  - **NOTE**: This test encodes the expected behavior — it will validate the fix when it passes after implementation
  - **GOAL**: Surface counterexamples that demonstrate `notificationsAPI.getAll` is called more than once across navigations
  - **Scoped PBT Approach**: Scope the property to the concrete failing case — mount `Navbar` N times (simulating N navigations) and assert the API call count equals 1, not N
  - Spy on `notificationsAPI.getAll` and mock it to resolve with `[]`
  - Mount `Navbar` three times in sequence (simulating 3 route changes via `key={router.asPath}` remount behavior)
  - Assert `notificationsAPI.getAll` was called exactly 1 time total (Bug Condition: `isBugCondition(event)` where `sessionAlreadyFetched = true AND event.type = 'routeChange'`)
  - Run test on UNFIXED code — **EXPECTED OUTCOME**: Test FAILS with call count = 3 (proves bug exists)
  - Also assert `setInterval` is called exactly once across all mounts (interval accumulation sub-case)
  - Document counterexamples found (e.g., "`notificationsAPI.getAll` called 3 times for 3 navigations instead of 1")
  - Mark task complete when test is written, run, and failure is documented
  - _Requirements: 1.1, 1.2, 1.3_

- [ ] 2. Write preservation property tests (BEFORE implementing fix)
  - **Property 2: Preservation** - Existing Notification Behaviors Unchanged
  - **IMPORTANT**: Follow observation-first methodology — run UNFIXED code with non-buggy inputs and record actual outputs before writing assertions
  - Observe on UNFIXED code:
    - `notificationsAPI.getAll` is called exactly once on the very first authenticated mount (requirement 3.1)
    - A `refresh_notifications` WS message triggers exactly one additional `notificationsAPI.getAll` call (requirement 3.2)
    - A new-notification WS payload is prepended to the list without any API call (requirement 3.3)
    - Unread badge count equals the number of notifications where `read === false` (requirement 3.4)
    - After `markAllRead`, all notifications have `read: true` and unread count is 0 (requirement 3.5)
    - After `socket.onclose`, a reconnect is scheduled via `setTimeout(connect, 5000)` (requirement 3.6)
  - Write property-based tests capturing these observed behaviors:
    - For all arrays of random notification objects: `unreadCount === notifs.filter(n => !n.read).length`
    - For all sequences of WS events: API call count equals 1 (initial) + number of `refresh_notifications` events
    - For all random notification payloads with a new `id`: list length increases by 1 without an API call
    - For all notification arrays: after `markAllRead`, every item has `read: true`
  - Verify all tests PASS on UNFIXED code (confirms baseline behavior to preserve)
  - Mark task complete when tests are written, run, and passing on unfixed code
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [ ] 3. Fix notification over-fetching

  - [ ] 3.1 Create `NotificationProvider` context in `src/contexts/NotificationContext.jsx`
    - Create `NotificationContext` with `React.createContext`
    - Implement `NotificationProvider` component that owns all notification state and side-effects:
      - `notifs` state initialized to `[]`
      - Single `useEffect` gated on `getToken()` — if no token, return early (preserves unauthenticated behavior, requirement 3.1)
      - Call `loadNotifs()` once on mount and start exactly one `setInterval(loadNotifs, 60_000)`
      - Open one WebSocket connection; `onmessage` handler: `refresh_notifications` → `loadNotifs()`, otherwise deduplicate-prepend payload (requirements 3.2, 3.3)
      - `onclose` → `setTimeout(connect, 5000)` back-off (requirement 3.6)
      - Cleanup: `clearInterval`, `ws.close()` on unmount
    - Export `useNotifications` hook: `() => useContext(NotificationContext)`
    - _Bug_Condition: `isBugCondition(event)` where `sessionAlreadyFetched = true AND event.type = 'routeChange'`_
    - _Expected_Behavior: `notificationsAPI.getAll()` is called exactly once per session regardless of navigation count_
    - _Preservation: All behaviors in requirements 3.1–3.6 remain unchanged_
    - _Requirements: 2.1, 2.2, 2.3, 3.1, 3.2, 3.3, 3.6_

  - [ ] 3.2 Update `src/pages/_app.jsx`
    - Import `NotificationProvider` from `../contexts/NotificationContext`
    - Wrap the layout subtree (both the `withLayout` and non-layout branches) with `<NotificationProvider>`
    - Remove `key={router.asPath}` from `<Component>` — this is the primary driver of the remount cycle (requirement 2.1, 2.2)
    - Sidebar `collapsed` state already lives in `App` and is unaffected by this change
    - _Bug_Condition: `key={router.asPath}` forces full unmount/remount of `<Component>` on every route change_
    - _Requirements: 1.3, 2.1, 2.2_

  - [ ] 3.3 Refactor `src/components/Navbar.jsx` to consume context
    - Remove `loadNotifs` callback and its `useCallback`
    - Remove the `useEffect` that calls `loadNotifs`, starts `setInterval`, and opens the WebSocket
    - Remove `wsRef` and `pingRef` refs
    - Remove `notifs` / `setNotifs` local state
    - Add `import { useNotifications } from '../contexts/NotificationContext'`
    - Destructure `{ notifs, markAllRead }` from `useNotifications()`
    - Replace `handleMarkAllRead` local handler with the `markAllRead` from context
    - Keep all rendering logic, `unread` derived value, dropdown UI, and user state unchanged
    - _Preservation: UI behavior (badge, dropdown, mark-all-read) is identical — only data source changes_
    - _Requirements: 2.1, 3.4, 3.5_

  - [ ] 3.4 Verify bug condition exploration test now passes
    - **Property 1: Expected Behavior** - No Redundant API Calls on Navigation
    - **IMPORTANT**: Re-run the SAME test from task 1 — do NOT write a new test
    - The test from task 1 encodes the expected behavior (API called exactly once across N navigations)
    - Run bug condition exploration test from step 1 against the fixed code
    - **EXPECTED OUTCOME**: Test PASSES (confirms bug is fixed — `notificationsAPI.getAll` called exactly 1 time)
    - _Requirements: 2.1, 2.2, 2.3_

  - [ ] 3.5 Verify preservation tests still pass
    - **Property 2: Preservation** - Existing Notification Behaviors Unchanged
    - **IMPORTANT**: Re-run the SAME tests from task 2 — do NOT write new tests
    - Run all preservation property tests from step 2 against the fixed code
    - **EXPECTED OUTCOME**: All tests PASS (confirms no regressions in requirements 3.1–3.6)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_

- [ ] 4. Checkpoint — Ensure all tests pass
  - Run the full test suite and confirm every test passes
  - Verify in browser DevTools Network tab: navigate through 5 pages and confirm `GET /notifications` appears exactly once
  - Confirm the notification bell, unread badge, dropdown, and mark-all-read all work correctly after navigation
  - Ask the user if any questions arise
