# Notion database snapshots

Database imports render each row as a list of named property values, ordered
by property name. Status properties retain their option name. Multi-select
properties retain all nonempty option names in the provider's order.

Date properties retain their original date or timestamp. Ranges include both
endpoints; an explicit `time_zone` is appended in brackets. Importing a date
does not convert it through the server's local time zone. Null dates, null
statuses, and empty selections add no value to the row.

The response shapes follow Notion's
[page property value reference](https://developers.notion.com/reference/page-property-values).
