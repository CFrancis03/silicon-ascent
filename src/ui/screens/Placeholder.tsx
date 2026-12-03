export function Placeholder({ title }: { title: string }) {
  return (
    <div className="panel placeholder">
      <h2>{title}</h2>
      <p className="muted">Coming soon.</p>
    </div>
  );
}
