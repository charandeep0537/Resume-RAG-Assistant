import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "react-hot-toast";
import { QueryProvider } from "@/components/providers/QueryProvider";

export const metadata: Metadata = {
  title: {
    default: "AI Resume RAG Assistant",
    template: "%s | AI Resume RAG Assistant",
  },
  description:
    "Production-ready AI assistant for resume analysis, ATS scoring, interview preparation, and career guidance powered by RAG.",
  keywords: ["resume", "AI", "RAG", "ATS", "interview", "career", "job search"],
  authors: [{ name: "Resume RAG Team" }],
  openGraph: {
    title: "AI Resume RAG Assistant",
    description: "AI-powered resume analysis and interview preparation",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>
        <QueryProvider>
          {children}
        </QueryProvider>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: "hsl(240 14% 9%)",
              color: "hsl(220 20% 95%)",
              border: "1px solid hsl(240 8% 16%)",
              borderRadius: "12px",
              fontSize: "14px",
            },
            success: {
              iconTheme: { primary: "#10b981", secondary: "white" },
            },
            error: {
              iconTheme: { primary: "#ef4444", secondary: "white" },
            },
          }}
        />
      </body>
    </html>
  );
}
