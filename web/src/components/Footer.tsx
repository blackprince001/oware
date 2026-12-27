const LINK = "rounded transition-colors hover:text-ink";

export function Footer() {
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 pb-6 pt-12 text-sm text-muted">
      <a href="https://github.com/blackprince001" target="_blank" rel="noreferrer" className={LINK}>
        Made by @blackprince001
      </a>
      <a href="https://blackprince001.github.io/" target="_blank" rel="noreferrer" className={LINK}>
        blackprince001.github.io
      </a>
      <span>Development build</span>
    </footer>
  );
}
