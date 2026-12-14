# Desktop update health gates

The health gate's deadline covers both polling delays and in-flight probes.
A pending probe cannot keep an update or application shutdown waiting past the
gate's deadline or cancellation signal. The result identifies probes that have
not succeeded in the current round, including probes still pending.

Late probe completions do not change a completed gate result. Probe transports
retain their own timeouts; the gate stops waiting without starting another poll.
Timers and cancellation listeners are removed when each round finishes.
