import { Link } from "@/i18n/navigation";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col items-start justify-center gap-4 px-6">
      <p className="text-sm font-semibold text-crimson-ink">404</p>
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link href="/" className="font-semibold text-ocean-ink underline">
        Timor Plaza
      </Link>
    </main>
  );
}
