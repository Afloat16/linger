# Desktop document downloads

`ArtifactFiles` opens, saves, and reveals completed document downloads.
An HTTP `202` response means that the server is still preparing the file.
Its response body is discarded on every attempt, including the final retry;
it is never saved as document content or marked as a complete cache entry.

If the initial request and all five retries remain pending, the action returns
`DOWNLOAD_FAILED` with `Download pending`. A later action starts a fresh request.
A completed response on the final retry still succeeds normally.
