# Soniox archive transcription resources

Each archive block uploads one temporary audio file and creates one async
transcription. After polling confirms `completed` or `error`, the adapter
deletes the transcription and uploaded file. This also runs if fetching the
completed transcript fails.

Cleanup has a separate five-second deadline and does not replace the original
transcription result or error. When polling stops before a terminal status is
known, the adapter leaves the resources intact because the provider may still
be using the file. Provider cleanup failures remain subject to Soniox's
retention policy.

This lifecycle avoids consuming retained-file and transcription quotas for
completed archive blocks. See Soniox's
[async limits](https://docs.soniox.com/stt/async/limits-and-quotas),
[transcription deletion](https://docs.soniox.com/api-reference/stt/transcriptions/delete_transcription),
and [file deletion](https://docs.soniox.com/api-reference/stt/files/delete_file).
