export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="a1">
      <b>A1</b>
      {!compact && "A1Ops"}
    </span>
  );
}
