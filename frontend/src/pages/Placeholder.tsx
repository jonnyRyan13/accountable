/** A page that isn't built yet shows its title only. */
export function Placeholder({ title }: { title: string }) {
  return (
    <div className="page-head">
      <h1>{title}</h1>
    </div>
  )
}
