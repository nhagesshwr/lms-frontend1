# Notification API Over-Fetching Bugfix Design

## Overview

The notification API (`GET /notifications`) is called on every page load and every client-side
route change. The fix lifts notification state out of `Navbar.jsx` into a single app-level
`NotificationProvider` that lives in `_app.jsx`. This provider fetches notifications exactly
once on initial authenticated load, owns the single long-lived polling interval and WebSocket
connection, and exposes state via React context. `Navbar.jsx` becomes a pure consumer of that
context, removing all its own fetching logic.

## Glossary

- **Bug_Condition (C)**: The condition that triggers the bug — a notification API call is made
  on a navigation event after the initial authenticated load (i.e., notifications were already
  fetched in the current session).
- **Property (P)**: The desired behavior when the bug condition holds — no additional API call
  is made; the existing in-memory notification state is reused.
- **Preservation**: All existing notification behaviors (initial fetch, WebSocket push, polling,
  badge display, mark-all-read) that must remain unchanged by the fix.
- **NotificationProvider**: A new React context provider added to `_app.jsx` that owns the
  single fetch, polling interval, and WebSocket connection for the session lifetime.
- **notificationsAPI.getAll()**: The function in `src/lib/api.js` that issues
  `GET /notifications` to the backend.
- **router.asPath key**: The `key={router.asPath}` prop on `<Component>` in `_app.jsx` that
  forces a full unmount/remount of every page component (and any `Navbar` rendered inside it)
  on every route change.

## Bug Details

### Bug Condition

The bug manifests when the user navigates between client-side routes after the initial app
load. Because `_app.jsx` passes `key={router.asPath}` to `<Component>`, every page (and any
`Navbar` rendered within it) is fully unmounted and remounted on each navigation. Each fresh
mount of `Navbar.jsx` runs its `useEffect([], [])`, which calls `loadNotifs()` immediately and
starts a new 60-second `setInterval`. The result is redundant API calls and accumulating
concurrent timers.

**Formal Specification:**
```
FUNCTION isBugCondition(event)
  INPUT: event — a Next.js client-side route-change event
  OUTPUT: boolean

  sessionAlreadyFetched := notificationsWereFetchedSinceLogin()

  RETURN sessionAlreadyFetched = true
         AND event.type = 'routeChange'
         AND notificationsAPICallIsMade(event)
END FUNCTION
```

### Examples

- User logs in → dashboard loads → `GET /notifications` fires (correct, initial fetch).
  User clicks "Courses" → `GET /notifications` fires again (BUG — already fetched).
- User navigates through 5 pages → 5 separate polling intervals accumulate, each firing
  `GET /notifications` every 60 s (BUG — should be exactly one interval).
- User receives a WebSocket `refresh_notifications` push → `GET /notifications` fires once
  (correct, push-triggered refresh — must be preserved).
- User is on the login page → no notification fetch occurs (correct, unauthenticated — must
  be preserved).

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**
- On initial authenticated app load, `GET /notifications` is called exactly once to populate
  the notification list (requirement 3.1).
- When the WebSocket receives a `refresh_notifications` event, the API is re-fetched in
  response (requirement 3.2).
- When the WebSocket receives a new notification payload, it is appended to the list without
  a full API re-fetch (requirement 3.3).
- The notification bell and unread badge are visible and accurate on every page (requirement 3.4).
- "Mark all read" sets the unread count to zero (requirement 3.5).
- WebSocket reconnection back-off logic continues to operate (requirement 3.6).

**Scope:**
All inputs that do NOT involve a post-login route-change event should be completely unaffected
by this fix. This includes:
- The initial page load / login flow
- WebSocket push events
- User interactions with the notification dropdown (open, close, mark read)
- Mouse clicks and other UI interactions unrelated to notifications

## Hypothesized Root Cause

1. **`key={router.asPath}` in `_app.jsx`**: Passing the current path as the React key of
   `<Component>` tells React to treat each route as a completely new component tree. Every
   navigation destroys and recreates the subtree, including any `Navbar` rendered inside a
   page. This is the primary driver of the remount cycle.

2. **`useEffect` with empty deps in `Navbar.jsx`**: The notification fetch and interval setup
   live in a `useEffect(fn, [])`. Because the component remounts on every navigation (due to
   cause 1), this effect re-runs on every navigation, issuing a fresh API call and creating a
   new `setInterval`.

3. **No session-level notification state**: Notification state is local to each `Navbar`
   instance. There is no shared context or cache, so each new instance starts from scratch
   rather than reusing already-fetched data.

4. **Interval not deduplicated**: Each mount creates a new `setInterval(loadNotifs, 60000)`
   without checking whether one already exists at the app level. After N navigations, N
   concurrent timers are running.

## Correctness Properties

Property 1: Bug Condition — No Redundant API Calls on Navigation

_For any_ route-change event that occurs after the initial authenticated notification fetch,
the fixed application SHALL NOT call `notificationsAPI.getAll()` as a result of that
navigation. The in-memory notification state from the `NotificationProvider` SHALL be reused
without issuing a new HTTP request.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation — Existing Notification Behaviors Unchanged

_For any_ input that is NOT a post-login route-change event (initial load, WebSocket push,
user interaction with the dropdown), the fixed code SHALL produce exactly the same observable
behavior as the original code: the same API calls are made at the same times, the same state
updates occur, and the UI reflects the same notification data.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**

## Fix Implementation

### Changes Required

**File**: `src/pages/_app.jsx`

**Changes**:
1. **Add `NotificationProvider`**: Create a React context and provider component inside
   `_app.jsx` (or a dedicated `src/contexts/NotificationContext.jsx`). The provider owns:
   - `notifs` state and `setNotifs`
   - A single `useEffect` that runs once on authenticated mount: calls `loadNotifs()` and
     starts one `setInterval(loadNotifs, 60000)`
   - The WebSocket connection and ping interval (moved from `Navbar.jsx`)
   - A `markAllRead` callback
2. **Remove `key={router.asPath}`**: Delete the `key` prop from `<Component>` in `_app.jsx`.
   This stops the forced remount on every navigation. (Sidebar collapsed state already lives
   in `App` and is unaffected.)
3. **Wrap layout with `NotificationProvider`**: Place `<NotificationProvider>` around the
   layout so both `Navbar` and any other consumer can access notification state.

**File**: `src/components/Navbar.jsx`

**Changes**:
4. **Remove all fetching logic**: Delete `loadNotifs`, the `useEffect` that calls it, the
   `setInterval`, and the WebSocket setup from `Navbar.jsx`.
5. **Consume context**: Replace local `notifs` / `setNotifs` state with values read from
   `useNotifications()` context hook (`notifs`, `unread`, `markAllRead`).

### Pseudocode for NotificationProvider

```
COMPONENT NotificationProvider({ children })
  STATE notifs = []

  FUNCTION loadNotifs()
    data = AWAIT notificationsAPI.getAll()
    IF Array.isArray(data) THEN setNotifs(data)
  END FUNCTION

  EFFECT (runs once on mount when user is authenticated)
    IF NOT getToken() THEN RETURN

    loadNotifs()
    pollInterval = setInterval(loadNotifs, 60_000)

    ws = new WebSocket(wsUrl)
    ws.onmessage = (event) =>
      payload = JSON.parse(event.data)
      IF payload.type = 'refresh_notifications' THEN loadNotifs()
      ELSE setNotifs(prev => deduplicate([payload, ...prev]))
    ws.onclose = () => scheduleReconnect()

    RETURN () =>
      clearInterval(pollInterval)
      ws.close()
  END EFFECT

  RETURN <NotificationContext.Provider value={{ notifs, setNotifs, loadNotifs }}>
           {children}
         </NotificationContext.Provider>
END COMPONENT
```

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that
demonstrate the bug on the unfixed code, then verify the fix works correctly and preserves
existing behavior.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix.
Confirm or refute the root cause analysis.

**Test Plan**: Mount the unfixed `Navbar` component, spy on `notificationsAPI.getAll`, and
simulate multiple mount/unmount cycles (mimicking route changes). Assert that the API is
called more than once and that multiple intervals are created.

**Test Cases**:
1. **Multiple mount test**: Mount `Navbar` three times in sequence (simulating 3 navigations)
   and assert `notificationsAPI.getAll` is called 3 times (will demonstrate bug on unfixed code).
2. **Interval accumulation test**: Mount `Navbar` twice, advance fake timers by 60 s, and
   assert `notificationsAPI.getAll` is called more than once from polling (will demonstrate
   bug on unfixed code).
3. **Route-change test**: Render `_app.jsx` with `key={router.asPath}`, simulate a route
   change, and assert the API is called again (will demonstrate bug on unfixed code).
4. **Single-mount baseline**: Mount `Navbar` once and assert the API is called exactly once
   (should pass even on unfixed code — establishes baseline).

**Expected Counterexamples**:
- `notificationsAPI.getAll` call count equals the number of navigations, not 1.
- `setInterval` is called N times for N navigations instead of once.

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed application
does not call the notification API.

**Pseudocode:**
```
FOR ALL routeChangeEvent WHERE isBugCondition(routeChangeEvent) DO
  apiCallCountBefore := getApiCallCount()
  simulateRouteChange(routeChangeEvent)
  apiCallCountAfter := getApiCallCount()
  ASSERT apiCallCountAfter = apiCallCountBefore
END FOR
```

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed
application produces the same observable behavior as the original.

**Pseudocode:**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT behavior_original(input) = behavior_fixed(input)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:
- It generates many varied inputs (random notification payloads, random WS event sequences)
  automatically.
- It catches edge cases (empty notification list, duplicate IDs, rapid push events) that
  manual tests might miss.
- It provides strong guarantees that behavior is unchanged across the full input domain.

**Test Plan**: Observe behavior on unfixed code for initial load, WS push, and dropdown
interactions, then write property-based tests capturing that behavior.

**Test Cases**:
1. **Initial fetch preservation**: Verify `GET /notifications` is called exactly once when
   the app first loads for an authenticated user.
2. **WebSocket push preservation**: Verify that a `refresh_notifications` WS event still
   triggers exactly one API re-fetch after the fix.
3. **New notification append preservation**: Verify that a new-notification WS payload is
   appended to the list without an API call.
4. **Badge display preservation**: Verify the unread count badge reflects the correct count
   after fix across many random notification arrays.
5. **Mark-all-read preservation**: Verify that calling `markAllRead` sets all `read` flags
   to `true` and the badge drops to zero.
6. **WS reconnect preservation**: Verify that the back-off reconnect logic fires after a
   socket close event.

### Unit Tests

- Test `NotificationProvider` initial fetch fires once on mount with a valid token.
- Test `NotificationProvider` does NOT fetch when no token is present (unauthenticated).
- Test that a single `setInterval` is created and cleared on unmount.
- Test WebSocket `onmessage` handler: `refresh_notifications` triggers `loadNotifs`;
  other payloads are appended without an API call.
- Test `markAllRead` sets all notification `read` fields to `true`.
- Test `Navbar` renders the correct unread badge count from context.
- Test that removing `key={router.asPath}` from `<Component>` does not reset sidebar state.

### Property-Based Tests

- Generate arrays of random notification objects and verify the unread count equals the
  number of items where `read === false`.
- Generate random sequences of WS events and verify the API call count equals the number
  of `refresh_notifications` events plus the initial load (exactly 1 + N).
- Generate random route-change sequences and verify the API call count remains 1 regardless
  of navigation count.
- Generate random notification payloads and verify deduplication: appending a payload with
  an already-seen `id` does not increase the list length.

### Integration Tests

- Full navigation flow: log in, navigate through 5 pages, assert `GET /notifications` was
  called exactly once in the Network log.
- WebSocket integration: simulate a `refresh_notifications` push mid-session and assert the
  notification list updates and the API is called once more.
- Dropdown interaction: open the notification panel, mark all read, navigate away and back,
  assert the badge remains zero (state is preserved in context, not reset).
- Unauthenticated flow: visit a public page, assert no notification API call is made.
