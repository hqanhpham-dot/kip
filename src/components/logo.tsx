/**
 * Logo Kịp: nét đứng chữ K là ba mốc hồ sơ (hai mốc xong, một mốc đang chờ), đầu chữ K là con mắt đang theo dõi.
 * Bản gốc: src/app/icon.svg.
 */
export function LogoMark({ size = 28, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <rect width="64" height="64" rx="18" fill="#5CC8C8" />
      <path d="M21 13v38" stroke="#090909" strokeWidth="2" strokeLinecap="round" />
      <circle cx="21" cy="14" r="4.5" fill="#93F828" stroke="#090909" strokeWidth="2.2" />
      <circle cx="21" cy="32" r="4.5" fill="#93F828" stroke="#090909" strokeWidth="2.2" />
      <circle cx="21" cy="50" r="4.5" fill="#fff" stroke="#090909" strokeWidth="2.2" />
      <path d="M25 31 44 13" stroke="#090909" strokeWidth="5" strokeLinecap="round" />
      <path d="M31 27l14 24" stroke="#090909" strokeWidth="5" strokeLinecap="round" />
      <circle cx="44.5" cy="12.5" r="5.5" fill="#fff" stroke="#090909" strokeWidth="2.2" />
      <circle cx="45.6" cy="12.5" r="2" fill="#090909" />
    </svg>
  );
}
