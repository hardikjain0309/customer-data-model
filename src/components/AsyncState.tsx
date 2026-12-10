export function LoadingState({ label }: { label: string }) {
  return <p className="loading-line" role="status">{label}</p>
}

export function ErrorState({ message }: { message: string }) {
  return <p className="error-text" role="alert">{message}</p>
}
