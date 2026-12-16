// Labels and values in two columns. items: [[label, value]]
export function Facts({ items }) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-3.5 py-4">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="mb-0.5 text-xs text-muted-foreground">{label}</dt>
          <dd className="text-[13px] font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
