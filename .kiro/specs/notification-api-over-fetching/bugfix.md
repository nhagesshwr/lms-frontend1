# Bugfix Requirements Document

## Introduction

The notification API (`GET /notifications`) is called on every page load and every client-side route change. This was observed in the browser DevTools Network tab. The root cause is that `Navbar.jsx` fetches notifications inside a `useEffect` that runs on every component mount, and `_app.jsx` forces a full remount of every page (including its `Navbar`) on every navigation via `key={router.asPath}`. Additionally, a 60-second polling interval is created fresh on each mount, compounding the over-fetching. Notifications should be fetched once on initial app load and updated only via the existing WebSocket push mechanism or a single long-lived polling interval — not re-triggered on every navigation.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the user navigates to any page THEN the system calls the notification API (`GET /notifications`) immediately on mount, regardless of whether notifications were already fetched

1.2 WHEN the user navigates between routes THEN the system creates a new 60-second polling interval for notifications on every navigation, causing multiple concurrent polling timers to accumulate

1.3 WHEN `_app.jsx` renders a page component with `key={router.asPath}` THEN the system forces a full unmount and remount of the page and any `Navbar` rendered within it, triggering a fresh notification fetch on every route change

### Expected Behavior (Correct)

2.1 WHEN the user navigates to any page after the initial app load THEN the system SHALL NOT call the notification API again if notifications have already been fetched in the current session

2.2 WHEN the user navigates between routes THEN the system SHALL maintain a single notification polling interval for the lifetime of the authenticated session, not create a new one per navigation

2.3 WHEN the app initializes for an authenticated user THEN the system SHALL fetch notifications exactly once and subsequently rely on the WebSocket push channel and the single long-lived polling interval for updates

### Unchanged Behavior (Regression Prevention)

3.1 WHEN the app first loads for an authenticated user THEN the system SHALL CONTINUE TO fetch the initial list of notifications from the API

3.2 WHEN the WebSocket receives a `refresh_notifications` event THEN the system SHALL CONTINUE TO re-fetch notifications from the API in response to that push event

3.3 WHEN the WebSocket receives a new notification payload THEN the system SHALL CONTINUE TO append it to the notification list without a full API re-fetch

3.4 WHEN the user is on any page THEN the system SHALL CONTINUE TO display the notification bell with the correct unread count

3.5 WHEN the user marks all notifications as read THEN the system SHALL CONTINUE TO update the unread badge to zero

3.6 WHEN the WebSocket connection drops THEN the system SHALL CONTINUE TO attempt reconnection with the existing back-off logic
