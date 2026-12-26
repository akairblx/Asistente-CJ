interface MonogramProps {
  size?: 'sm' | 'md' | 'lg';
  inverted?: boolean;
}

export function Monogram({ size = 'md', inverted = false }: MonogramProps) {
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-[13px]'
      : size === 'lg'
        ? 'h-11 w-11 text-[17px]'
        : 'h-9 w-9 text-[15px]';

  const colorClass = inverted
    ? 'bg-white text-[#132030] border border-white/20'
    : 'bg-[#1b3a5c] text-white border border-[#1b3a5c]';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[5px] font-serif font-semibold tracking-tight select-none ${sizeClass} ${colorClass}`}
      aria-hidden="true"
    >
      CJ
    </span>
  );
}
