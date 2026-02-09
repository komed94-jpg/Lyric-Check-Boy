import "./globals.css";

export const metadata = {
  title: "Lyric Proofreader",
  description: "가사 검수를 위한 안전한 맞춤법 검사기"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="min-h-screen bg-paper font-body text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
