/** Logonun ilk harfine konan noel şapkası. Ölçüler em: logo hangi boydaysa ona uyar. */
export function SantaHat() {
  return (
    <svg className="ny-hat" viewBox="0 0 64 50" aria-hidden="true">
      <g className="ny-hat-tip">
        <path d="M11 39C13 20 24 5 38 4c11-.6 18 6 20 17-6-5-11-6-15-4 5 6 8 14 9 22Z" fill="#a3122a" />
        <path d="M43 17c5 6 8 14 9 22H40c1-8 0-16-3-22 2-1 4-1 6 0Z" fill="#7d0c1f" />
        <circle cx="58" cy="23" r="5.6" fill="#fff" stroke="#d5dbe4" strokeWidth="1" />
      </g>
      <path
        d="M9 35c3-2 6 0 8-1s5-1 7 0 5-1 8 0 5-1 8 0 5-1 7 0 6-1 8 2c3 3 2 9-2 11-3 1-5 0-8 1s-5-1-8 0-5 0-8 0-5 1-8 0-5 0-8-1-5 1-7-1c-3-3-3-9 1-11Z"
        fill="#fff" stroke="#d5dbe4" strokeWidth="1"
      />
    </svg>
  );
}
