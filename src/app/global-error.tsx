"use client";

export default function GlobalError({ retry }: { retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          maxWidth: "28rem",
          margin: "6rem auto",
          padding: "0 1.5rem",
          textAlign: "center",
        }}
      >
        <h1>Something went wrong</h1>
        <p>DocShare hit an unexpected problem. Try again in a moment.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ minHeight: "2.75rem", padding: "0 1rem", fontSize: "1rem" }}
        >
          Try again
        </button>
      </body>
    </html>
  );
}
