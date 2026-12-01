export function RainbowBackdrop() {
  return (
    <div className="rainbow-stage" aria-hidden>
      <div className="rainbow-conic" />
      <div className="rainbow-stripe" />
      <div className="rainbow-blob rainbow-blob-a" />
      <div className="rainbow-blob rainbow-blob-b" />
      <div className="rainbow-blob rainbow-blob-c" />
      <div className="rainbow-spark" />
    </div>
  );
}
