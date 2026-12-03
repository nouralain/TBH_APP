// Route group "(app)": every page except the landing page. Adds the narrow reading column;
// the group name is not part of the URL (/inbox stays /inbox).
export default function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">{children}</div>;
}
