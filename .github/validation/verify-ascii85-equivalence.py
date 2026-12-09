from pathlib import Path
from pypdf import PdfReader
from pypdf.generic import IndirectObject, StreamObject
import hashlib
import json

root = Path(__file__).resolve().parent.parent / "probe"
original = PdfReader(root / "text-boundaries-original.pdf")
encoded = PdfReader(root / "text-boundaries.pdf")
assert len(original.pages) == len(encoded.pages) == 11
assert original.xref.keys() == encoded.xref.keys()


def canonical(value):
    if isinstance(value, IndirectObject):
        return {"reference": value.idnum, "generation": value.generation}
    if isinstance(value, dict):
        return {str(key): canonical(item) for key, item in value.items()}
    if isinstance(value, list):
        return [canonical(item) for item in value]
    if isinstance(value, bytes):
        return {"bytes": value.hex()}
    return value


streams = []
other_objects = 0
for generation, ids in original.xref.items():
    if generation == 65535:
        continue
    assert ids.keys() == encoded.xref[generation].keys()
    for object_id in ids:
        before = original.get_object(IndirectObject(object_id, generation, original))
        after = encoded.get_object(IndirectObject(object_id, generation, encoded))
        if isinstance(before, StreamObject):
            assert isinstance(after, StreamObject)
            decoded = before.get_data()
            assert decoded == after.get_data(), object_id
            original_dictionary = canonical(before)
            encoded_dictionary = canonical(after)
            for dictionary in [original_dictionary, encoded_dictionary]:
                dictionary.pop("/Length", None)
                dictionary.pop("/Filter", None)
            assert original_dictionary == encoded_dictionary, object_id
            assert after["/Filter"] == ["/ASCII85Decode"], object_id
            streams.append({
                "id": object_id,
                "decoded_bytes": len(decoded),
                "sha256": hashlib.sha256(decoded).hexdigest(),
            })
        else:
            assert canonical(before) == canonical(after), object_id
            other_objects += 1
assert streams
raw = (root / "text-boundaries.pdf").read_bytes()
# The standard PDF binary header marker is the only non-ASCII data.
assert raw.split(b"\n", 2)[2].isascii()
receipt = {
    "pages": 11,
    "decoded_streams_equal": len(streams),
    "unchanged_non_stream_objects": other_objects,
    "streams": streams,
    "bytes": len(raw),
    "sha256": hashlib.sha256(raw).hexdigest(),
}
Path(__file__).with_name("ascii85-equivalence.json").write_text(
    json.dumps(receipt, indent=2) + "\n"
)
print(json.dumps(receipt, indent=2))
