/**
 * Estados de interface compartilhados (carregando / vazio / erro),
 * usados de verdade pelas páginas que buscam dados — auditoria
 * quíntupla 17/12/2026 (design-estados-ui).
 */

export function LoadingState({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label={label} className="space-y-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-blue-200 border-t-blue-700" />
        {label}
      </p>
      <div aria-hidden="true" className="h-6 w-2/3 animate-pulse rounded-lg bg-blue-100" />
      <div aria-hidden="true" className="h-24 animate-pulse rounded-3xl bg-white/70" />
    </div>
  );
}

export function EmptyState({ message, action }: { message: string; action?: React.ReactNode }) {
  return (
    <div className="mt-4 rounded-2xl bg-blue-50 px-4 py-3 text-sm text-slate-700">
      <p>{message}</p>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
      <p>{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-800"
        >
          Tentar de novo
        </button>
      )}
    </div>
  );
}
