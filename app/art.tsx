export function Mail({
  color = "#ffefc5",
  wing = false,
}: {
  color?: string;
  wing?: boolean;
}) {
  return (
    <svg
      className={wing ? "wing" : "mail"}
      viewBox={wing ? "-16 -4 56 29" : "0 0 24 20"}
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      {wing &&
        [1, -1].map((s) => (
          <g key={s} transform={s === 1 ? "" : "translate(24) scale(-1 1)"}>
            <path
              fill="#4a3159"
              d="M-15 0H-6V2H-2V4H2V17H-5V15H-8V12H-11V9H-13V6H-15Z"
            />
            <path
              fill="#fff7df"
              d="M-13 2H-6V4H-2V6H0V15H-5V13H-7V10H-10V8H-5V7H-10V5H-13Z"
            />
            <path fill="#e1b6bb" d="M-8 10H-3V11H-8ZM-6 13H0V15H-5Z" />
          </g>
        ))}
      <path fill="#42284a" d="M0 3h2V1h20v2h2v14h-2v2H2v-2H0z" />
      <path fill={color} d="M2 3h20v14H2z" />
      <path
        fill="#fff"
        opacity=".52"
        d="M2 3h20v2H2zM5 5h14v2H5zM7 7h10v2H7z"
      />
      <path
        fill="#a94c4b"
        opacity=".53"
        d="M2 4h2v2h3v2h3v2h4V8h3V6h3V4h2v3h-3v2h-3v2H8V9H5V7H2zM2 15h20v2H2z"
      />
      <path fill="#b63248" d="M8 9h3v1h2V9h3v4h-2v2h-4v-2H8z" />
      <path fill="#fe5550" d="M8 8h3v1h2V8h3v4h-2v2h-4v-2H8z" />
      <path fill="#ffaf90" d="M9 9h2v1H9z" />
    </svg>
  );
}
export function Star() {
  return (
    <svg
      viewBox="0 0 13 15"
      className="star"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <path fill="#ffe583" d="M6 0h1v4h2v2h4v3H9v2H7v4H6v-4H4V9H0V6h4V4h2z" />
      <path fill="white" d="M6 4h1v7H6zM4 7h5v1H4z" />
    </svg>
  );
}
export function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: 70 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 37.25) % 100) + "%",
            animationDuration: 8 + (i % 13) + "s",
            animationDelay: -((i * 79.3) % 23) + "s",
            width: (i % 3) + 2,
            height: (i % 3) + 2,
            opacity: 0.5 + (i % 4) / 8,
          }}
        />
      ))}
    </div>
  );
}
