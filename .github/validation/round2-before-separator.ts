export function pdfTextSeparator(previous: TextItem, current: TextItem): string {
  if (
    previous.hasEOL ||
    /\s$/u.test(previous.str) ||
    /^\s/u.test(current.str) ||
    previous.dir === "ttb" ||
    current.dir === "ttb"
  ) {
    return "";
  }

  const [a, b, , , x, y] = previous.transform;
  const scale = Math.hypot(a, b);
  if (!Number.isFinite(scale) || scale === 0) return "";
  const dx = current.transform[4] - x;
  const dy = current.transform[5] - y;
  const along = (dx * a + dy * b) / scale;
  const across = Math.abs((dy * a - dx * b) / scale);

  // PDF.js uses these tolerances for tracking spaces and backward movement.
  const endGap = along - previous.width;
  const startGap = -(along + current.width);
  const trackingSpace = 0.102 * scale;
  // Touching runs can change text rise or font, including in RTL text.
  // Their vertical displacement alone must not introduce a word or line break.
  if (Math.min(Math.abs(endGap), Math.abs(startGap)) <= trackingSpace) {
    return "";
  }
  const backwards = endGap < -0.2 * scale;
  if (
    across > Math.max(previous.height, current.height) ||
    (backwards && across > 0.5 * Math.min(previous.height, current.height))
  ) {
    return "\n";
  }
  return Math.max(endGap, startGap) > trackingSpace ? " " : "";
}
