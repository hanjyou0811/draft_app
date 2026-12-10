export function RoomLoading({ message }: { readonly message: string }) {
  return (
    <main className="loading" role="status">
      <span className="ball-loader" aria-hidden="true" />
      <span>{message}</span>
    </main>
  );
}
