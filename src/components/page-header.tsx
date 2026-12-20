/**
 * Top band of every public page: black, gold zellige dissolving downwards,
 * melting into the page background (same language as the homepage hero).
 */
export function PageHeader({
  title,
  kicker,
  subtitle,
  children,
}: {
  title: React.ReactNode;
  kicker?: React.ReactNode;
  subtitle?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-frmjj-greenink text-cream">
      <div className="zellige-bg zellige-fade absolute inset-0 opacity-[0.2]" aria-hidden />
      <div
        className="absolute inset-0 bg-[radial-gradient(ellipse_at_80%_20%,rgba(201,162,74,0.16),transparent_55%)]"
        aria-hidden
      />
      <div className="relative mx-auto max-w-5xl px-4 pb-32 pt-14">
        {kicker && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-frmjj-gold">{kicker}</p>
        )}
        <h1 className="mt-3 text-balance text-3xl leading-tight text-white sm:text-4xl">{title}</h1>
        <div className="my-5 h-px w-16 bg-frmjj-gold" aria-hidden />
        {subtitle && <div className="max-w-2xl text-[#b9b3a6]">{subtitle}</div>}
        {children}
      </div>
      <div className="fade-to-page absolute inset-x-0 bottom-0 h-36" aria-hidden />
    </section>
  );
}
