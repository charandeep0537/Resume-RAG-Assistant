"use client";
import { useEffect, useState } from "react";

export function MermaidDiagram({ chart }: { chart: string }) {
  const [svg, setSvg] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;
    const renderChart = async () => {
      try {
        setLoading(true);
        // Dynamic import of mermaid to avoid build breakage when package is missing
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          theme: "dark",
          securityLevel: "loose",
          fontFamily: "inherit",
        });
        const id = `mermaid-${Math.random().toString(36).substring(2, 9)}`;
        const { svg: renderedSvg } = await mermaid.render(id, chart.trim());
        if (isMounted) {
          setSvg(renderedSvg);
          setError(false);
          setLoading(false);
        }
      } catch (err) {
        if (isMounted) {
          setError(true);
          setLoading(false);
        }
      }
    };
    renderChart();
    return () => { isMounted = false; };
  }, [chart]);

  if (loading) {
    return (
      <div className="my-3 p-4 glass-card border border-border/40 rounded-xl text-xs text-muted-foreground animate-pulse">
        Loading architecture diagram...
      </div>
    );
  }

  if (error || !svg) {
    return (
      <div className="my-3 p-3 glass-card border border-primary/20 rounded-xl text-xs font-mono text-foreground bg-black/40">
        <div className="text-[10px] text-primary uppercase font-bold tracking-wider mb-2">Architecture Diagram</div>
        <pre className="whitespace-pre-wrap text-muted-foreground">{chart}</pre>
      </div>
    );
  }

  return (
    <div
      className="my-4 p-4 glass-card border border-border/60 rounded-xl flex justify-center overflow-x-auto"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
