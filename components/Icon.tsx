const PATHS = {
  gear: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM19.4 13a7.6 7.6 0 0 0 0-2l2-1.5-2-3.5-2.4 1a7.6 7.6 0 0 0-1.7-1L15 3.5h-4L10.600 6a7.600 7.600 0 0 0-1.700 1l-2.400-1-2 3.500 2 1.500a7.600 7.600 0 0 0 0 2l-2 1.500 2 3.500 2.400-1a7.600 7.600 0 0 0 1.700 1l.4 2.500h4l.4-2.500a7.600 7.600 0 0 0 1.700-1l2.400 1 2-3.500-2.100-1.500Z",
  send: "M4 12 20 4l-5 16-3.500-6.500L4 12ZM11.500 13.500 20 4",
  photo: "M4 7h3l1.500-2h7L17 7h3v12H4V7ZM12 16a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7Z",
  smile: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.500 14.500c1.800 2.300 5.200 2.300 7 0M9 9.500v.01M15 9.500v.01",
  ball: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 8l4 3-1.500 4.600h-5L8 11l4-3ZM12 8V3M16 11l4.600-1.500M14.500 15.600l2.800 3.800M9.500 15.600l-2.800 3.800M8 11 3.400 9.500",
  chart: "M5 20v-6M12 20V9M19 20V4",
  ticket: "M4 6h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4V6ZM14 6v2M14 11v2M14 16v2",
  cup: "M7 4h10v6a5 5 0 0 1-10 0V4ZM7 6H4c0 3 1 5 3.500 5M17 6h3c0 3-1 5-3.500 5M12 15v4M8 20h8",
  chat: "M4 5h16v11H10l-4 4v-4H4V5Z",
  down: "M12 5v14M6 13l6 6 6-6",
};
export default function Icon({ name, size = 24 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block" }}>
      <path d={PATHS[name]} />
    </svg>
  );
}
