// Minimal root layout — ye backend project hai, UI website wale project me hai.
export const metadata = { title: "First Owner CRM Backend (local)" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif" }}>{children}</body>
    </html>
  );
}
