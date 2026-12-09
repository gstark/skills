# XState v5 Machine Patterns

## File Structure

Co-locate machine files with the owning feature:
- `featureMachine.ts` — machine definition with placeholder actors
- `featureMachine.types.ts` — context, event, actor input/output types + `matchesState` helper
- `__tests__/featureMachine.test.ts` — pure machine tests with mock actors

## Actor Types

- **`fromPromise`** for one-shot async operations (API calls, creation, deletion)
- **`fromCallback`** for long-running operations that emit multiple events (file upload with progress, ActionCable subscriptions). Use `sendBack()` for intermediate events, return a cleanup function for teardown

## Injectable Actors

Define placeholder actors in `setup({ actors })` that throw/reject. Provide real implementations in the component via `.provide({ actors: { ... } })`. This keeps the machine testable.

## API Calls

Never put raw `axios` calls in machine actors or hooks. Import from `spa/src/queries/`.

## Defer Machine Creation for Modals

Don't mount `useMachine` when `isOpen=false`. Use a wrapper component that returns `null` when closed.

## Effect Bridges

When bridging external state into machine events via `useEffect`, call `matchesState()` directly instead of a wrapper function — avoids `react-hooks/exhaustive-deps` warnings.

## Migration Audit Checklist

When migrating from `useState` to XState, audit every handler for implicit behaviors:

- **Error clearing before retries** — machine must clear error fields in the event's transition action
- **Client-side validation before async work** — preserve validation; drag-and-drop bypasses `accept=` attributes
- **Busy/loading tag scope** — split states: one busy (actor running), one not busy (awaiting user action)
- **Caller integration contracts** — update the caller's success callback to match the new scope
