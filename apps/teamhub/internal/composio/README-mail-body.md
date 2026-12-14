# Mail listener body text

Gmail, Outlook, and directly connected mailboxes clean their listener body text
through `PollMailBody` and `pollMailBody`. HTML is flattened before the cleaned
text is limited to 8,000 runes, including a truncation notice when needed.

Zero-width joiners and non-joiners between visible characters are retained so
that words and joined emoji keep their meaning. Combining marks count as part
of those sequences. Isolated joiners, zero-width spaces, soft hyphens, and
other mail-preview padding are removed before applying the body limit.
