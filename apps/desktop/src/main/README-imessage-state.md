# iMessage delivery state

The channel store publishes cursor, in-flight delivery, and reply-target changes
to memory only after the corresponding state-file replacement succeeds. Failed
writes or renames leave the last committed in-memory snapshot available for
retry and clean up the staging file when possible.

Clearing state and resetting the reply target follow the same rule: a failed
filesystem operation must not make the running bridge forget committed state.
