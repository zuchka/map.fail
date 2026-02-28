export default function MapLoading() {
  return (
    <div className="h-[calc(100vh-3.5rem)] flex items-center justify-center map-bg">
      <div className="text-center">
        <div
          className="w-20 h-20 rounded-full border-4 animate-spin mx-auto mb-4"
          style={{ borderColor: "var(--gold)", borderTopColor: "transparent" }}
        />
        <p style={{ fontFamily: "var(--font-serif)", color: "var(--ink)", fontSize: "1.125rem" }}>
          Charting the territory…
        </p>
      </div>
    </div>
  );
}
