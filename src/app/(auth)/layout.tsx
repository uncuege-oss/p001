export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-full items-center justify-center bg-zinc-100">
      <div className="w-full max-w-md space-y-6 rounded-xl bg-white p-8 shadow-sm">
        {children}
      </div>
    </div>
  );
}
