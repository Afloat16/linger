# Changelog freshness

The changelog client compares remote feeds against the newest available disk
cache or bundled release notes. A remote feed older than either local source
allows the fallback URL to be checked. If both remote feeds lag, the newer local
notes remain visible and the cache is preserved.

A remote feed for the same release may refresh corrected notes. A newer remote
release replaces the cache through the existing atomic write.
