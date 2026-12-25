export function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-navy p-4">
      <div className="w-full max-w-sm rounded-lg bg-white p-8 shadow-lg">
        <p className="text-xl font-semibold text-navy">MediChainAI</p>
        <h1 className="mt-1 mb-6 text-slate-600">{title}</h1>
        {children}
      </div>
    </main>
  );
}
