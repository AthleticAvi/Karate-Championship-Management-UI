# Live updates

Applies when: server-sent events, EventSource, a change stream, a live view of server state, a reconnect, Last-Event-ID, a missed event, a gap in versions, a stream that never reopens, a stream that reads connecting long after a reconnect, a heartbeat, an animation played twice or never, a stopped backend the page does not notice, a command sent over a slow network, a double press, a toggle that does the opposite, a button pressed twice, an answer that never came, was it recorded
Status: enforced

## Index

- [follow] Load, then follow
- [stream] What the browser's stream does and does not do
- [events] Play each event once
- [commands] Commands beside a live view
- [verify] Verify
- [sources] Sources

## [follow] Load, then follow

- **Each event carries the whole state and its version,** never a difference. A missed event then
  costs an animation, not a wrong screen.
- Load over the ordinary read, then open the stream. **The highest version wins** for
  the state. An event lower than the state only because a load overtook it is still news: see
  `[events]`. Drop an event whole only when it is lower than an earlier event. At the same version take the later server time: a value derived on read, or a name
  composed in from another record, can differ with no new version.
- **A gap in the versions:** apply the event at once, then load again. Nothing waits for the load.
- **A change between the load and the stream's first opening is missed,** with no gap to show it, unless
  the server sends the current state as a stream opens. Where it does not, load again after the first
  opening too.
- **Load again after every reopening,** and whenever a derived state is due that the server does not
  push, such as a countdown at zero: see `[no-tick]` in `design/timers.md`.
- **Load with the browser's cache off** (`cache: "no-store"`) when the body holds a clock and
  nothing revalidates it: a kept body holds an old clock with its old server time. A read that is
  polled with an entity tag follows `[display]` in `design/timers.md` instead.
- **A write's own change can arrive on the stream before the write is answered,** or after. Code that
  counts "what waits" on top of "what is shown" counts it twice: match by the entry's id.
- Closing while the first load is still running must also keep the stream from opening. Give one load
  and one stream a single abort signal, and ignore whatever answers after it.

## [stream] What the browser's stream does and does not do

- `EventSource` reopens by itself when the connection ends or the network fails. **It gives up for
  good on an answer that is not a 200 with `text/event-stream`,** such as a proxy's error page while the
  server restarts. In the `error` listener, `readyState` tells: `CONNECTING` is reopening, `CLOSED` has
  given up, and the page must open a new stream after a delay.
- **`open` can come late.** It fires once the response headers arrive, and a server may hold those back
  until the first byte of the body: with nothing missed, that is the first heartbeat. The likely fix is
  a comment line sent as soon as a stream opens. Until then, wait longer than a heartbeat before
  telling the user the connection is lost.
- **A development proxy can hide a stopped backend:** the page's stream stays open and silent. Check a
  reconnect with the page served as it is in production.

## [events] Play each event once

- Key an animation or a sound by the event's own id, never by a value that changed: a correction
  changes the value too.
- What was on record at the first load is not news. A reload marks nothing as seen, so an event that
  arrives after the reload that already holds it still plays.
- A stream that opens with the current state names its last event again. The id makes that harmless.
- After a gap, only the newest event plays. The state is right without the ones missed.

## [commands] Commands beside a live view

Builds on `[idempotency]` in `design/concurrency-consistency.md`: one id per press, however often it is
sent, and one at a time in the order pressed.

- **Decide what a press means when it is made, never "toggle" when it is sent.** Over a slow network a
  second press on a toggle undoes the first. Send the start or the stop itself. The button's label and
  the press ask the same function.
- **When in doubt, choose the action that is safe to repeat,** such as a stop: a stop on what already
  stands still changes nothing. A start needs the state to have been seen, and seen for longer than a
  person takes to react.
- **Give a command that can do harm late an age limit,** counted from the press: a start that lands late
  acts when nobody expects it. Past it, do not send it, and say so. A stop is exempt: count its time
  from its turn. When a command gets no answer, drop what waits behind it, but still send a waiting
  stop: the unanswered command may have been a start that landed.
- **No answer is not a failure.** The write can still land, up to the server's own time limit. Say "not
  recorded" only from a read made after that limit; before it, a second entry counts twice.
- **Creating with an id the server assigns cannot be retried blindly.** Read the list first.
- Say on screen what became of every press, including one dropped on purpose.

## [verify] Verify

- A test shows each of these: an event with a gap, one lower than an earlier event, one that arrives
  after the reload that already holds it, and a close during the first load.
- Stop and restart the real server with the page open, served as in production: the page recovers with
  no reload.
- Run the commands with every answer delayed by a second or more, and with the stream and the answer in
  either order: nothing counts twice, and a stop always stops. Seeded random sequences find orders
  nobody thinks of.

## [sources] Sources

- WHATWG HTML, "Server-sent events", processing model: a connection that ends or fails is
  reestablished, a status other than 200 or another content type fails it, `Last-Event-ID`.
- developer.mozilla.org: `EventSource` and its `readyState`; `Request.cache`.
- Learned in practice: the late `open`, seen on one server with a 20 s heartbeat, where the fix was not
  tried; the proxy that kept a stream open; a toggle and an unseen press that restarted what a person
  had stopped, brought back by delaying the answers.
